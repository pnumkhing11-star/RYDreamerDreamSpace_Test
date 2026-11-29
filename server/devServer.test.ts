import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { createServer as createViteServer } from 'vite';

const MARKER = 'private-fixture-must-not-be-served';

test('the dev server never serves the database or the data folder', async () => {
  const root = process.cwd();
  const dataDir = path.join(root, 'data');
  const createdDataDir = !fs.existsSync(dataDir);
  fs.mkdirSync(dataDir, { recursive: true });
  const fixtures = ['data/zz-test-fixture.txt', 'data/zz-test-fixture.db', 'data/zz-test-fixture.db-wal', 'zz-test-fixture.db'];
  for (const file of fixtures) fs.writeFileSync(path.join(root, file), MARKER);

  const vite = await createViteServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: 'spa', logLevel: 'silent' });
  const app = express();
  app.use(vite.middlewares);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  try {
    for (const file of fixtures) {
      const absolute = path.join(root, file);
      for (const url of [`/${file}`, `/@fs${absolute}`, `/${file}?raw`, `/${file}?url`, `/${file}?inline`, `/${file}?import&raw`]) {
        const body = await (await fetch(base + url)).text();
        assert.ok(!body.includes(MARKER), `served private file via ${url}`);
        assert.ok(!body.includes(Buffer.from(MARKER).toString('base64')), `served private file as base64 via ${url}`);
      }
    }
    // The app's own source folder named "data" must still load.
    assert.equal((await fetch(`${base}/src/data/worldSeed.ts`)).status, 200);
  } finally {
    server.close();
    await vite.close();
    for (const file of fixtures) fs.rmSync(path.join(root, file), { force: true });
    if (createdDataDir) fs.rmSync(dataDir, { recursive: true, force: true });
  }
});
