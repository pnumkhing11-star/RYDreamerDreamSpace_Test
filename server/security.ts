import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { getDb, writeAuditLog } from './db';
import type { MasterControlState } from '../src/logic/agencyRules';

interface SessionRecord {
  token: string;
  createdAt: number;
  expiresAt: number;
}

const activeSessions = new Map<string, SessionRecord>();
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

function hashPasscode(passcode: string, saltHex: string): Buffer {
  return crypto.scryptSync(passcode, Buffer.from(saltHex, 'hex'), 64);
}

export function getAuthStatus() {
  const envPasscode = (process.env.AGENCY_ADMIN_PASSCODE || '').trim();
  const db = getDb();
  const row = db.prepare('SELECT value FROM system_meta WHERE key = ?').get('admin_passcode_hash') as
    | { value: string }
    | undefined;
  return {
    configuredViaEnv: envPasscode.length > 0,
    claimed: envPasscode.length > 0 || Boolean(row),
  };
}

export function claimInitialPasscode(passcode: string): { ok: boolean; token?: string; error?: string } {
  const status = getAuthStatus();
  if (status.claimed) {
    return { ok: false, error: 'รหัสผ่านผู้ดูแลถูกตั้งค่าแล้ว กรุณาเข้าสู่ระบบด้วยรหัสผ่านเดิม' };
  }
  if (!passcode || passcode.trim().length < 4) {
    return { ok: false, error: 'กรุณาตั้งรหัสผ่านอย่างน้อย 4 ตัวอักษร' };
  }
  const saltHex = crypto.randomBytes(16).toString('hex');
  const hashHex = hashPasscode(passcode.trim(), saltHex).toString('hex');
  const db = getDb();
  db.prepare('INSERT INTO system_meta (key, value, updated_at) VALUES (?, ?, ?)').run(
    'admin_passcode_hash',
    JSON.stringify({ saltHex, hashHex }),
    new Date().toISOString()
  );
  writeAuditLog(db, 'user', 'claim_admin_passcode', 'Restricted', 'ok', 'ตั้งรหัสผ่านผู้ดูแลครั้งแรกสำเร็จ');
  const token = issueSessionToken();
  return { ok: true, token };
}

export function verifyPasscodeAndLogin(passcode: string): { ok: boolean; token?: string; error?: string } {
  const clean = (passcode || '').trim();
  if (!clean) {
    return { ok: false, error: 'กรุณากรอกรหัสผ่าน' };
  }

  const envPasscode = (process.env.AGENCY_ADMIN_PASSCODE || '').trim();
  const db = getDb();
  if (envPasscode.length > 0) {
    const a = Buffer.from(clean);
    const b = Buffer.from(envPasscode);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      writeAuditLog(db, 'user', 'login_success', 'Private', 'ok', 'เข้าสู่ระบบด้วยรหัสผ่านสภาพแวดล้อม');
      return { ok: true, token: issueSessionToken() };
    }
    writeAuditLog(db, 'user', 'login_failed', 'Private', 'denied', 'รหัสผ่านไม่ถูกต้อง');
    return { ok: false, error: 'รหัสผ่านไม่ถูกต้อง' };
  }

  const row = db.prepare('SELECT value FROM system_meta WHERE key = ?').get('admin_passcode_hash') as
    | { value: string }
    | undefined;
  if (!row) {
    return { ok: false, error: 'ยังไม่ได้ตั้งรหัสผ่านเริ่มต้น' };
  }
  const parsed = JSON.parse(row.value) as { saltHex: string; hashHex: string };
  const candidate = hashPasscode(clean, parsed.saltHex);
  const stored = Buffer.from(parsed.hashHex, 'hex');
  if (candidate.length === stored.length && crypto.timingSafeEqual(candidate, stored)) {
    writeAuditLog(db, 'user', 'login_success', 'Private', 'ok', 'เข้าสู่ระบบด้วยรหัสผ่านที่บันทึกไว้');
    return { ok: true, token: issueSessionToken() };
  }
  writeAuditLog(db, 'user', 'login_failed', 'Private', 'denied', 'รหัสผ่านไม่ถูกต้อง');
  return { ok: false, error: 'รหัสผ่านไม่ถูกต้อง' };
}

function issueSessionToken(): string {
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  activeSessions.set(token, { token, createdAt: now, expiresAt: now + SESSION_TTL_MS });
  return token;
}

export function isTokenValid(token: string | undefined): boolean {
  if (!token) return false;
  const rec = activeSessions.get(token);
  if (!rec) return false;
  if (Date.now() > rec.expiresAt) {
    activeSessions.delete(token);
    return false;
  }
  return true;
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!isTokenValid(token)) {
    res.status(401).json({
      error: 'กรุณายืนยันตัวตนด้วยรหัสผ่านก่อนดำเนินการแก้ไขข้อมูลสำคัญของระบบ',
      authRequired: true,
    });
    return;
  }
  next();
}

export function getMasterControl(): MasterControlState {
  const db = getDb();
  const row = db.prepare('SELECT value FROM system_meta WHERE key = ?').get('master_control') as
    | { value: string }
    | undefined;
  if (!row) {
    return {
      agencyHalted: false,
      haltedDepartments: [],
      haltedAgents: [],
      externalAiDisabled: false,
      exportsHalted: false,
      dbMutationsHalted: false,
      recoveryMode: false,
    };
  }
  return JSON.parse(row.value) as MasterControlState;
}

export function enforceNotDbHalted(req: Request, res: Response, next: NextFunction) {
  const mc = getMasterControl();
  if (mc.dbMutationsHalted) {
    res.status(423).json({
      error: 'ศูนย์ควบคุมหลักระงับการแก้ไขฐานข้อมูลชั่วคราว (Database Mutations Halted)',
    });
    return;
  }
  next();
}
