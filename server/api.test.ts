import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

// Must be set before the server modules load: they resolve the data folder on import.
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ryd-api-test-'));
process.env.DATA_DIR = dataDir;
delete process.env.AGENCY_ADMIN_PASSCODE;
delete process.env.GEMINI_API_KEY;

const PASSCODE = 'correct-horse-42';
const PUBLIC_ROUTES = new Set(['GET /auth/status', 'POST /auth/claim', 'POST /auth/login']);

let server: Server;
let base = '';
let token = '';
let routes: Array<{ method: string; path: string }> = [];

async function call(method: string, url: string, body?: unknown, bearer?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (bearer) headers.Authorization = `Bearer ${bearer}`;
  const res = await fetch(`${base}/api${url}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let json: Record<string, any> = {};
  try {
    json = JSON.parse(text);
  } catch {
    /* non-JSON response */
  }
  return { status: res.status, json };
}

before(async () => {
  const { createApiApp } = await import('./app');
  const { apiRouter } = await import('./routes');
  routes = (apiRouter as unknown as { stack: Array<{ route?: { path: string; methods: Record<string, boolean> } }> }).stack
    .filter((layer) => layer.route)
    .map((layer) => ({ method: Object.keys(layer.route!.methods)[0].toUpperCase(), path: layer.route!.path }));
  server = createApiApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => {
  server.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

test('every private route rejects requests without a token or with a bad token', async () => {
  const privateRoutes = routes.filter((r) => !PUBLIC_ROUTES.has(`${r.method} ${r.path}`));
  assert.ok(privateRoutes.length >= 20, `only found ${privateRoutes.length} private routes`);
  for (const route of privateRoutes) {
    const url = route.path.replace(/:id/g, 'x');
    const body = route.method === 'GET' ? undefined : {};
    assert.equal((await call(route.method, url, body)).status, 401, `no token: ${route.method} ${route.path}`);
    assert.equal((await call(route.method, url, body, 'forged')).status, 401, `bad token: ${route.method} ${route.path}`);
  }
});

test('first-run claim requires a strong enough passcode and works only once', async () => {
  assert.equal((await call('POST', '/auth/claim', { passcode: '1234' })).status, 400);
  const claimed = await call('POST', '/auth/claim', { passcode: PASSCODE });
  assert.equal(claimed.status, 200);
  token = claimed.json.token;
  assert.equal((await call('POST', '/auth/claim', { passcode: 'another-passcode' })).status, 400);
});

test('a valid session can load private data, and external AI starts disabled', async () => {
  const boot = await call('GET', '/bootstrap', undefined, token);
  assert.equal(boot.status, 200);
  assert.equal(boot.json.masterControl.externalAiDisabled, true);
  assert.ok(boot.json.characters.length > 0);
  assert.equal(boot.json.departments.length, 14);
});

test('executing a task never calls external AI while it is disabled', async () => {
  const created = await call('POST', '/agency/tasks', { title: 'เขียนบทความทดสอบระบบ' }, token);
  assert.equal(created.status, 201);
  const run = await call('POST', `/agency/tasks/${created.json.id}/execute`, { externalTransmissionApproved: true }, token);
  assert.equal(run.json.executionMode, 'manual_handoff');
});

test('with a key and external AI enabled, nothing is sent without per-request consent', async () => {
  process.env.GEMINI_API_KEY = 'test-key-not-real';
  try {
    await call('PUT', '/security/master-control', { externalAiDisabled: false }, token);
    const created = await call('POST', '/agency/tasks', { title: 'วิเคราะห์ข้อมูลทดสอบ' }, token);
    const run = await call('POST', `/agency/tasks/${created.json.id}/execute`, {}, token);
    assert.equal(run.json.executionMode, 'manual_handoff');
    assert.match(run.json.message, /ยืนยันการส่งข้อมูล/);
  } finally {
    delete process.env.GEMINI_API_KEY;
    await call('PUT', '/security/master-control', { externalAiDisabled: true }, token);
  }
});

test('restore needs confirmation and creates a checkpoint before overwriting the save', async () => {
  await call('PUT', '/world/state', { weather: 'rain' }, token);
  const backup = await call('POST', '/backups/create', { label: 'ก่อนทดสอบ' }, token);
  assert.equal(backup.json.verified, true);
  await call('PUT', '/world/state', { weather: 'snow' }, token);

  assert.equal((await call('POST', '/backups/restore', { backupId: backup.json.id }, token)).status, 400);
  const restored = await call('POST', '/backups/restore', { backupId: backup.json.id, confirmed: true }, token);
  assert.equal(restored.status, 200);
  assert.ok(restored.json.preRestoreBackupId);

  const boot = await call('GET', '/bootstrap', undefined, token);
  assert.equal(boot.json.worldState.weather, 'rain');
  assert.ok(boot.json.backups.some((b: { id: string }) => b.id === restored.json.preRestoreBackupId));
});

test('logout revokes the session', async () => {
  const login = await call('POST', '/auth/login', { passcode: PASSCODE });
  await call('POST', '/auth/logout', {}, login.json.token);
  assert.equal((await call('GET', '/bootstrap', undefined, login.json.token)).status, 401);
});

test('repeated wrong passcodes lock login temporarily', async () => {
  for (let i = 0; i < 5; i++) {
    assert.equal((await call('POST', '/auth/login', { passcode: 'wrong-passcode' })).status, 401);
  }
  const locked = await call('POST', '/auth/login', { passcode: PASSCODE });
  assert.equal(locked.status, 401);
  assert.match(locked.json.error, /หลายครั้ง/);
});
