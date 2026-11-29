import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { SQLInputValue } from 'node:sqlite';
import { Router, type Request, type Response } from 'express';
import { getDataDirs, getDb, writeAuditLog } from './db';
import {
  claimInitialPasscode,
  enforceNotDbHalted,
  getAuthStatus,
  getMasterControl,
  isTokenValid,
  requireAuth,
  revokeSession,
  verifyPasscodeAndLogin,
} from './security';
import { executeTaskViaGateway, getAiGatewayStatus } from './aiGateway';
import {
  advanceQaStage,
  classifyAndRouteCommand,
  type DataClassification,
  type MasterControlState,
  type QaStage,
} from '../src/logic/agencyRules';
import {
  canStartRomance,
  proposeMemoryChange,
  type CharacterRelationshipRecord,
  type MemoryCategory,
} from '../src/logic/characterMemory';
import {
  evaluatePersonalTodoReward,
  scoreRecoveryResponse,
  simulateMarketingCampaign,
  validateLedgerTransfer,
  type PersonalTaskType,
} from '../src/logic/economyAndSim';

export const apiRouter = Router();

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function getBearerToken(req: Request): string {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7).trim() : '';
}

// --- Auth & Observatory ---
apiRouter.get('/auth/status', (req: Request, res: Response) => {
  const status = getAuthStatus();
  const authenticated = isTokenValid(getBearerToken(req));
  res.json({ ...status, authenticated });
});

apiRouter.post('/auth/claim', (req: Request, res: Response) => {
  const { passcode } = req.body as { passcode?: string };
  const result = claimInitialPasscode(passcode || '');
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ token: result.token });
});

apiRouter.post('/auth/login', (req: Request, res: Response) => {
  const { passcode } = req.body as { passcode?: string };
  const result = verifyPasscodeAndLogin(passcode || '');
  if (!result.ok) {
    res.status(401).json({ error: result.error });
    return;
  }
  res.json({ token: result.token });
});

// Everything registered below this line holds private data and requires a valid session.
// New routes must go below it; server/api.test.ts checks every route.
apiRouter.use(requireAuth);

apiRouter.post('/auth/logout', (req: Request, res: Response) => {
  revokeSession(getBearerToken(req));
  res.json({ ok: true });
});

apiRouter.get('/health', (_req: Request, res: Response) => {
  const db = getDb();
  const integrity = db.prepare('PRAGMA integrity_check').get() as { integrity_check: string };
  const backupsCount = (db.prepare('SELECT COUNT(*) as c FROM backups WHERE verified = 1').get() as { c: number }).c;
  const masterControl = getMasterControl();
  const aiGateway = getAiGatewayStatus();
  res.json({
    ok: integrity.integrity_check === 'ok',
    dbIntegrity: integrity.integrity_check,
    dbExplanationTh:
      integrity.integrity_check === 'ok'
        ? 'ฐานข้อมูล SQLite ทำงานปกติและผ่านการตรวจความสมบูรณ์แล้ว'
        : 'พบความผิดปกติในฐานข้อมูล กรุณาเข้าสู่โหมดกู้คืน',
    verifiedBackups: backupsCount,
    masterControl,
    aiGateway,
    serverMode: 'Local Node + Express + SQLite',
    timestampBangkok: new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' }),
  });
});

// --- Bootstrap Full Active Save ---
apiRouter.get('/bootstrap', (_req: Request, res: Response) => {
  const db = getDb();
  const ws = db.prepare('SELECT * FROM world_state WHERE id = ?').get('active_save') as Record<string, unknown>;
  const departments = db.prepare('SELECT * FROM agency_departments').all();
  const tasks = db.prepare('SELECT * FROM agency_tasks ORDER BY created_at DESC').all();
  const archiveFiles = db.prepare('SELECT * FROM archive_files ORDER BY created_at DESC').all();
  const characters = db.prepare('SELECT * FROM characters').all();
  const memories = db.prepare('SELECT * FROM character_memories ORDER BY created_at DESC').all();
  const todos = db.prepare('SELECT * FROM personal_todos ORDER BY created_at DESC').all();
  const ledgers = db.prepare('SELECT * FROM ledgers').all();
  const ledgerTransactions = db
    .prepare('SELECT * FROM ledger_transactions ORDER BY created_at DESC LIMIT 50')
    .all();
  const businessCases = db.prepare('SELECT * FROM business_cases').all();
  const backups = db.prepare('SELECT * FROM backups ORDER BY created_at DESC LIMIT 20').all();
  const auditLogs = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 40').all();

  res.json({
    worldState: {
      simMinutes: ws.sim_minutes,
      dayCount: ws.day_count,
      timeScale: ws.time_scale,
      paused: Boolean(ws.paused),
      weather: ws.weather,
      season: ws.season,
      activeIslandId: ws.active_island_id,
      avatar: safeJsonParse(ws.avatar_json as string, {}),
      companion: safeJsonParse(ws.companion_json as string, {}),
      pets: safeJsonParse(ws.pets_json as string, []),
      homeBlueprint: safeJsonParse(ws.home_blueprint_json as string, {}),
      photos: safeJsonParse(ws.photos_json as string, []),
      settings: safeJsonParse(ws.settings_json as string, {}),
      updatedAt: ws.updated_at,
    },
    departments,
    tasks: tasks.map((t: Record<string, unknown>) => ({
      ...t,
      userAccepted: Boolean(t.user_accepted),
      plan: safeJsonParse(t.plan_json as string, {}),
    })),
    archiveFiles,
    characters: characters.map((c: Record<string, unknown>) => ({
      ...c,
      romanceable: Boolean(c.romanceable),
      married: Boolean(c.married),
      children: safeJsonParse(c.children_json as string, []),
    })),
    memories: memories.map((m: Record<string, unknown>) => ({
      ...m,
      approved: Boolean(m.approved),
    })),
    todos,
    ledgers,
    ledgerTransactions,
    businessCases: businessCases.map((b: Record<string, unknown>) => ({
      ...b,
      locked: Boolean(b.locked),
      scenario: safeJsonParse(b.scenario_json as string, {}),
      userDecision: safeJsonParse(b.user_decision_json as string | null, null),
      mentorFeedback: safeJsonParse(b.mentor_feedback_json as string | null, null),
      financialResult: safeJsonParse(b.financial_result_json as string | null, null),
    })),
    backups,
    auditLogs,
    masterControl: getMasterControl(),
    aiGateway: getAiGatewayStatus(),
  });
});

// --- World State Persistence ---
apiRouter.put('/world/state', enforceNotDbHalted, (req: Request, res: Response) => {
  const db = getDb();
  const body = req.body as Record<string, unknown>;
  const existing = db.prepare('SELECT * FROM world_state WHERE id = ?').get('active_save') as Record<string, unknown>;

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE world_state SET
      sim_minutes = ?, day_count = ?, time_scale = ?, paused = ?, weather = ?, season = ?,
      active_island_id = ?, avatar_json = ?, companion_json = ?, pets_json = ?,
      home_blueprint_json = ?, photos_json = ?, settings_json = ?, updated_at = ?
    WHERE id = 'active_save'
  `).run(
    (typeof body.simMinutes === 'number' ? body.simMinutes : existing.sim_minutes) as SQLInputValue,
    (typeof body.dayCount === 'number' ? body.dayCount : existing.day_count) as SQLInputValue,
    (typeof body.timeScale === 'number' ? body.timeScale : existing.time_scale) as SQLInputValue,
    (typeof body.paused === 'boolean' ? (body.paused ? 1 : 0) : existing.paused) as SQLInputValue,
    (typeof body.weather === 'string' ? body.weather : existing.weather) as SQLInputValue,
    (typeof body.season === 'string' ? body.season : existing.season) as SQLInputValue,
    (typeof body.activeIslandId === 'string' ? body.activeIslandId : existing.active_island_id) as SQLInputValue,
    (body.avatar ? JSON.stringify(body.avatar) : existing.avatar_json) as SQLInputValue,
    (body.companion ? JSON.stringify(body.companion) : existing.companion_json) as SQLInputValue,
    (body.pets ? JSON.stringify(body.pets) : existing.pets_json) as SQLInputValue,
    (body.homeBlueprint ? JSON.stringify(body.homeBlueprint) : existing.home_blueprint_json) as SQLInputValue,
    (body.photos ? JSON.stringify(body.photos) : existing.photos_json) as SQLInputValue,
    (body.settings ? JSON.stringify(body.settings) : existing.settings_json) as SQLInputValue,
    now
  );

  res.json({ ok: true, updatedAt: now });
});

// --- Agency Operational Routes ---
apiRouter.post('/agency/tasks', enforceNotDbHalted, (req: Request, res: Response) => {
  const mc = getMasterControl();
  if (mc.agencyHalted) {
    res.status(423).json({ error: 'เอเจนซีถูกหยุดการทำงานชั่วคราวโดยศูนย์ควบคุมหลัก' });
    return;
  }

  const { title, description, explicitDepartmentId, classification, realDeadline } = req.body as {
    title?: string;
    description?: string;
    explicitDepartmentId?: string;
    classification?: DataClassification;
    realDeadline?: string;
  };

  if (!title || !title.trim()) {
    res.status(400).json({ error: 'กรุณาระบุชื่อคำสั่งงาน' });
    return;
  }

  const cls: DataClassification = classification || 'Private';
  const routing = classifyAndRouteCommand(title.trim(), (description || '').trim(), explicitDepartmentId, cls);
  const deptId = routing.targetDepartmentIds[0] || 'personal_assistant';
  const id = `task_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const now = new Date().toISOString();
  const deadline = realDeadline && realDeadline.trim() ? realDeadline.trim() : new Date(Date.now() + 86400000 * 3).toISOString();

  const promptBundle = [
    `[RYDreamer AI Agency — Free-First Prompt Bundle]`,
    `งาน: ${title.trim()}`,
    `รายละเอียด: ${(description || '').trim() || 'ไม่มีรายละเอียดเพิ่มเติม'}`,
    `แผนกที่รับผิดชอบ: ${deptId}`,
    `ระดับชั้นข้อมูล: ${cls}`,
    `คำแนะนำ: ช่วยวิเคราะห์ วางขั้นตอนปฏิบัติ และสรุปผลลัพธ์เป็นภาษาไทยที่ชัดเจน`,
  ].join('\n');

  const initialStatus = routing.requiresUserApproval ? 'Awaiting Approval' : 'Planned';
  const db = getDb();
  db.prepare(`
    INSERT INTO agency_tasks (
      id, title, description, classification, department_id, status, execution_mode,
      qa_stage, user_accepted, plan_json, prompt_bundle, result_text, real_deadline, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, '', ?, ?, ?)
  `).run(
    id,
    title.trim(),
    (description || '').trim(),
    cls,
    deptId,
    initialStatus,
    'manual_handoff',
    'worker_self',
    JSON.stringify(routing),
    promptBundle,
    deadline,
    now,
    now
  );

  writeAuditLog(db, 'user', 'create_agency_task', cls, 'ok', `สร้างคำสั่งงาน ${title.trim()} (${deptId})`);
  res.status(201).json({ id, status: initialStatus, routing, promptBundle });
});

apiRouter.post('/agency/tasks/:id/execute', enforceNotDbHalted, async (req: Request, res: Response) => {
  const { id } = req.params;
  const { externalTransmissionApproved } = req.body as { externalTransmissionApproved?: boolean };
  const db = getDb();
  const task = db.prepare('SELECT * FROM agency_tasks WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!task) {
    res.status(404).json({ error: 'ไม่พบคำสั่งงานที่ระบุ' });
    return;
  }

  const execRes = await executeTaskViaGateway({
    taskId: String(task.id),
    departmentId: String(task.department_id),
    promptBundle: String(task.prompt_bundle),
    classification: task.classification as DataClassification,
    externalTransmissionApproved: Boolean(externalTransmissionApproved),
  });

  const now = new Date().toISOString();
  const nextQa = execRes.executionMode === 'connected' && execRes.output ? 'expert_review' : String(task.qa_stage);
  db.prepare(`
    UPDATE agency_tasks SET
      execution_mode = ?, status = ?, result_text = ?, qa_stage = ?, updated_at = ?
    WHERE id = ?
  `).run(execRes.executionMode, execRes.status, execRes.output || String(task.result_text || ''), nextQa, now, id);

  res.json(execRes);
});

apiRouter.post('/agency/tasks/:id/import-result', enforceNotDbHalted, (req: Request, res: Response) => {
  const { id } = req.params;
  const { resultText } = req.body as { resultText?: string };
  if (!resultText || !resultText.trim()) {
    res.status(400).json({ error: 'กรุณาวางผลลัพธ์ที่ได้จาก AI ภายนอกก่อนนำเข้า' });
    return;
  }
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE agency_tasks SET
      result_text = ?, execution_mode = 'manual_handoff', status = 'QA Review', qa_stage = 'expert_review', updated_at = ?
    WHERE id = ?
  `).run(resultText.trim(), now, id);
  writeAuditLog(db, 'user', 'import_manual_handoff', 'Private', 'ok', `นำเข้าผลลัพธ์ Manual Handoff สำหรับงาน ${id}`);
  res.json({ ok: true });
});

apiRouter.post('/agency/tasks/:id/qa', enforceNotDbHalted, (req: Request, res: Response) => {
  const { id } = req.params;
  const { action } = req.body as {
    action?: 'pass_worker' | 'pass_expert' | 'pass_tech' | 'user_accept' | 'request_revision';
  };
  const db = getDb();
  const task = db.prepare('SELECT * FROM agency_tasks WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!task) {
    res.status(404).json({ error: 'ไม่พบคำสั่งงาน' });
    return;
  }
  const resQa = advanceQaStage(task.qa_stage as QaStage, action || 'pass_worker');
  const now = new Date().toISOString();
  db.prepare('UPDATE agency_tasks SET qa_stage = ?, user_accepted = ?, status = ?, updated_at = ? WHERE id = ?').run(
    resQa.nextStage,
    resQa.userAccepted ? 1 : 0,
    resQa.status,
    now,
    id
  );
  writeAuditLog(db, 'user', `qa_${action}`, String(task.classification), 'ok', `อัปเดต QA งาน ${id} -> ${resQa.nextStage}`);
  res.json(resQa);
});

apiRouter.post('/agency/archive', enforceNotDbHalted, (req: Request, res: Response) => {
  const { name, category, classification, contentText, taskId } = req.body as {
    name?: string;
    category?: string;
    classification?: DataClassification;
    contentText?: string;
    taskId?: string;
  };
  if (!name || !contentText) {
    res.status(400).json({ error: 'กรุณาระบุชื่อไฟล์และเนื้อหา' });
    return;
  }
  const db = getDb();
  // Never overwrite original file: increment version number automatically
  const prev = db
    .prepare('SELECT MAX(version) as maxVer FROM archive_files WHERE name = ?')
    .get(name.trim()) as { maxVer: number | null };
  const nextVersion = (prev?.maxVer ?? 0) + 1;
  const id = `file_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO archive_files (
      id, name, category, classification, version, is_original, content_text, mime_type, size_bytes, task_id, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'text/plain', ?, ?, ?)
  `).run(
    id,
    name.trim(),
    category || 'Deliverable',
    classification || 'Private',
    nextVersion,
    nextVersion === 1 ? 1 : 0,
    contentText,
    Buffer.byteLength(contentText, 'utf8'),
    taskId || null,
    now
  );
  writeAuditLog(db, 'user', 'archive_file_saved', classification || 'Private', 'ok', `บันทึก ${name.trim()} v${nextVersion}`);
  res.status(201).json({ id, version: nextVersion });
});

apiRouter.get('/agency/archive/:id/download', (req: Request, res: Response) => {
  const mc = getMasterControl();
  if (mc.exportsHalted) {
    res.status(423).json({ error: 'การส่งออกไฟล์ถูกระงับโดยศูนย์ควบคุมหลัก' });
    return;
  }
  const db = getDb();
  const file = db.prepare('SELECT * FROM archive_files WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
  if (!file) {
    res.status(404).json({ error: 'ไม่พบไฟล์' });
    return;
  }
  res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(String(file.name))}"`);
  res.type('text/plain').send(String(file.content_text));
});

// --- Master Control & Backups ---
apiRouter.put('/security/master-control', (req: Request, res: Response) => {
  const next = req.body as Partial<MasterControlState>;
  const current = getMasterControl();
  const merged: MasterControlState = {
    agencyHalted: next.agencyHalted ?? current.agencyHalted,
    haltedDepartments: Array.isArray(next.haltedDepartments) ? next.haltedDepartments : current.haltedDepartments,
    haltedAgents: Array.isArray(next.haltedAgents) ? next.haltedAgents : current.haltedAgents,
    externalAiDisabled: next.externalAiDisabled ?? current.externalAiDisabled,
    exportsHalted: next.exportsHalted ?? current.exportsHalted,
    dbMutationsHalted: next.dbMutationsHalted ?? current.dbMutationsHalted,
    recoveryMode: next.recoveryMode ?? current.recoveryMode,
  };
  const db = getDb();
  db.prepare('INSERT OR REPLACE INTO system_meta (key, value, updated_at) VALUES (?, ?, ?)').run(
    'master_control',
    JSON.stringify(merged),
    new Date().toISOString()
  );
  writeAuditLog(db, 'user', 'update_master_control', 'Restricted', 'ok', JSON.stringify(merged));
  res.json(merged);
});

function writeVerifiedBackup(label: string): { id: string; verified: boolean; sizeBytes: number } {
  const db = getDb();
  const { BACKUP_DIR } = getDataDirs();
  const id = `bak_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const safeFile = `${id}.json`;
  const targetPath = path.join(BACKUP_DIR, safeFile);

  const snapshot = {
    createdAt: new Date().toISOString(),
    worldState: db.prepare('SELECT * FROM world_state WHERE id = ?').get('active_save'),
    tasks: db.prepare('SELECT * FROM agency_tasks').all(),
    archiveFiles: db.prepare('SELECT * FROM archive_files').all(),
    characters: db.prepare('SELECT * FROM characters').all(),
    memories: db.prepare('SELECT * FROM character_memories').all(),
    todos: db.prepare('SELECT * FROM personal_todos').all(),
    ledgers: db.prepare('SELECT * FROM ledgers').all(),
    businessCases: db.prepare('SELECT * FROM business_cases').all(),
  };

  const payload = JSON.stringify(snapshot, null, 2);
  fs.writeFileSync(targetPath, payload, 'utf8');
  // Verify backup is readable & valid JSON before recording verified = 1
  const verifiedParsed = JSON.parse(fs.readFileSync(targetPath, 'utf8')) as { worldState?: unknown };
  const isVerified = Boolean(verifiedParsed && verifiedParsed.worldState);

  db.prepare('INSERT INTO backups (id, label, file_path, size_bytes, verified, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
    id,
    label,
    safeFile,
    Buffer.byteLength(payload, 'utf8'),
    isVerified ? 1 : 0,
    snapshot.createdAt
  );
  writeAuditLog(db, 'user', 'create_backup', 'Restricted', isVerified ? 'ok' : 'failed', `สร้างจุดกู้คืน ${id}`);
  return { id, verified: isVerified, sizeBytes: Buffer.byteLength(payload, 'utf8') };
}

apiRouter.post('/backups/create', (req: Request, res: Response) => {
  const { label } = req.body as { label?: string };
  res.status(201).json(writeVerifiedBackup((label || 'สำรองข้อมูลด้วยตนเอง').trim()));
});

apiRouter.post('/backups/restore', (req: Request, res: Response) => {
  const { backupId, confirmed } = req.body as { backupId?: string; confirmed?: boolean };
  if (!confirmed) {
    res.status(400).json({ error: 'การกู้คืนฐานข้อมูลต้องได้รับการยืนยันอย่างชัดเจนจากผู้ใช้' });
    return;
  }
  const db = getDb();
  const row = db.prepare('SELECT * FROM backups WHERE id = ? AND verified = 1').get(backupId || '') as
    | { file_path: string }
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'ไม่พบไฟล์สำรองข้อมูลที่ผ่านการตรวจสอบ' });
    return;
  }
  const { BACKUP_DIR } = getDataDirs();
  const targetPath = path.resolve(BACKUP_DIR, row.file_path);
  if (!targetPath.startsWith(BACKUP_DIR + path.sep) || !fs.existsSync(targetPath)) {
    res.status(404).json({ error: 'ไฟล์สำรองข้อมูลไม่อยู่ในตำแหน่งที่ปลอดภัย' });
    return;
  }
  const snapshot = JSON.parse(fs.readFileSync(targetPath, 'utf8')) as {
    worldState: Record<string, unknown>;
  };
  const checkpoint = writeVerifiedBackup(`จุดกู้คืนอัตโนมัติก่อนกู้ ${backupId}`);
  if (!checkpoint.verified) {
    res.status(500).json({ error: 'สร้างจุดกู้คืนก่อนกู้ข้อมูลไม่สำเร็จ จึงยกเลิกการกู้คืนเพื่อความปลอดภัย' });
    return;
  }
  if (snapshot.worldState) {
    const ws = snapshot.worldState;
    db.prepare(`
      UPDATE world_state SET
        sim_minutes = ?, day_count = ?, time_scale = ?, paused = ?, weather = ?, season = ?,
        active_island_id = ?, avatar_json = ?, companion_json = ?, pets_json = ?,
        home_blueprint_json = ?, photos_json = ?, settings_json = ?, updated_at = ?
      WHERE id = 'active_save'
    `).run(
      ws.sim_minutes as SQLInputValue,
      ws.day_count as SQLInputValue,
      ws.time_scale as SQLInputValue,
      ws.paused as SQLInputValue,
      ws.weather as SQLInputValue,
      ws.season as SQLInputValue,
      ws.active_island_id as SQLInputValue,
      ws.avatar_json as SQLInputValue,
      ws.companion_json as SQLInputValue,
      ws.pets_json as SQLInputValue,
      ws.home_blueprint_json as SQLInputValue,
      ws.photos_json as SQLInputValue,
      ws.settings_json as SQLInputValue,
      new Date().toISOString()
    );
  }
  writeAuditLog(db, 'user', 'restore_backup', 'Restricted', 'ok', `กู้คืนจาก ${backupId}`);
  res.json({ ok: true, preRestoreBackupId: checkpoint.id });
});

apiRouter.get('/backups/export', (_req: Request, res: Response) => {
  const mc = getMasterControl();
  if (mc.exportsHalted) {
    res.status(423).json({ error: 'การส่งออกถูกระงับโดยศูนย์ควบคุมหลัก' });
    return;
  }
  const db = getDb();
  const exportData = {
    exportedAt: new Date().toISOString(),
    worldState: db.prepare('SELECT * FROM world_state WHERE id = ?').get('active_save'),
    characters: db.prepare('SELECT * FROM characters').all(),
    memories: db.prepare('SELECT * FROM character_memories').all(),
    todos: db.prepare('SELECT * FROM personal_todos').all(),
  };
  res.setHeader('Content-Disposition', 'attachment; filename="rydreamer-save-export.json"');
  res.json(exportData);
});

// --- Characters, Fandom Studio & Memories ---
apiRouter.post('/characters/import-fandom', enforceNotDbHalted, (req: Request, res: Response) => {
  const body = req.body as {
    name?: string;
    sourceUniverse?: string;
    islandId?: string;
    species?: string;
    titleTh?: string;
    personalityTh?: string;
    canonSummary?: string;
    canonUncertainties?: string;
    adaptationSummary?: string;
    loveLanguage?: string;
    romanceable?: boolean;
    relationshipStructure?: 'exclusive' | 'consensual_non_monogamous';
    greetingTh?: string;
    userApproved?: boolean;
  };
  if (!body.userApproved) {
    res.status(400).json({ error: 'ต้องกดยืนยันอนุมัติการนำเข้าตัวละคร Fandom ก่อนบันทึกถาวร' });
    return;
  }
  if (!body.name || !body.canonSummary || !body.adaptationSummary) {
    res.status(400).json({ error: 'กรุณาระบุชื่อ ข้อมูลต้นฉบับ (Canon) และการปรับเข้าสู่โลกสหพันธ์ (Adaptation)' });
    return;
  }
  const db = getDb();
  const id = `fandom_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO characters (
      id, name, name_th, role_type, island_id, department_id, species, title_th,
      portrait_url, sprite_color, hair_color, personality_th, speech_style_th,
      love_language, romanceable, relationship_structure, affection, trust, stage,
      married, children_json, canon_summary, canon_uncertainties, adaptation_summary,
      greeting_th, greeting_en, x, y
    ) VALUES (?, ?, ?, 'fandom_npc', ?, NULL, ?, ?, '', '#7c6599', '#2b2438', ?, 'สุภาพและคงเอกลักษณ์ต้นฉบับ', ?, ?, ?, 30, 35, 'acquaintance', 0, '[]', ?, ?, ?, ?, ?, 25, -330)
  `).run(
    id,
    body.name.trim(),
    body.name.trim(),
    body.islandId || 'nocturne_conservatory',
    body.species || 'Adapted Fandom Resident',
    body.titleTh || `ผู้มาเยือนจาก ${body.sourceUniverse || 'ต่างมิติ'}`,
    body.personalityTh || 'คงบุคลิกตามต้นฉบับอย่างซื่อสัตย์',
    body.loveLanguage || 'Shared Activities',
    body.romanceable ? 1 : 0,
    body.relationshipStructure || 'exclusive',
    body.canonSummary,
    body.canonUncertainties || 'สงวนรายละเอียดที่ไม่ได้ระบุชัดในต้นฉบับ',
    body.adaptationSummary,
    body.greetingTh || `สวัสดีครับ ผมเพิ่งย้ายมาอยู่ที่เกาะนี้ ยินดีที่ได้รู้จักนะ`,
    `Hello, I just arrived at this island. Nice to meet you.`
  );

  db.prepare(
    'INSERT INTO character_memories (id, character_id, category, content, source, provenance, approved, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)'
  ).run(`mem_c_${id}`, id, 'canon', body.canonSummary, body.sourceUniverse || 'User Import', 'Fandom Studio Canon', now);
  db.prepare(
    'INSERT INTO character_memories (id, character_id, category, content, source, provenance, approved, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)'
  ).run(`mem_a_${id}`, id, 'adaptation', body.adaptationSummary, 'Federation Charter', 'Fandom Studio Adaptation', now);

  writeAuditLog(db, 'user', 'import_fandom_character', 'Private', 'ok', `นำเข้าตัวละคร ${body.name.trim()}`);
  res.status(201).json({ id });
});

apiRouter.post('/characters/:id/interact', enforceNotDbHalted, (req: Request, res: Response) => {
  const { id } = req.params;
  const { action, memoryNote, relationshipStructure, existingPartnersConsent, childName } = req.body as {
    action: 'talk' | 'gift' | 'date' | 'propose' | 'set_structure' | 'adopt_or_welcome_child';
    memoryNote?: string;
    relationshipStructure?: 'exclusive' | 'consensual_non_monogamous';
    existingPartnersConsent?: boolean;
    childName?: string;
  };
  const db = getDb();
  const char = db.prepare('SELECT * FROM characters WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!char) {
    res.status(404).json({ error: 'ไม่พบตัวละคร' });
    return;
  }

  let affection = Number(char.affection || 0);
  let trust = Number(char.trust || 0);
  let stage = String(char.stage || 'acquaintance');
  let married = Boolean(char.married);
  const children = safeJsonParse<Array<{ id: string; name: string; ageStage: string; trait: string }>>(
    String(char.children_json || '[]'),
    []
  );

  if (action === 'talk') {
    affection = Math.min(100, affection + 4);
    trust = Math.min(100, trust + 3);
  } else if (action === 'gift') {
    affection = Math.min(100, affection + 8);
    trust = Math.min(100, trust + 5);
  } else if (action === 'date' || action === 'propose') {
    const committedCount = (
      db
        .prepare("SELECT COUNT(*) as c FROM characters WHERE id != ? AND (stage IN ('dating', 'committed', 'married') OR married = 1)")
        .get(id) as { c: number }
    ).c;

    const record: CharacterRelationshipRecord = {
      id: String(char.id),
      roleType: char.role_type as CharacterRelationshipRecord['roleType'],
      romanceable: Boolean(char.romanceable),
      relationshipStructure: (relationshipStructure || char.relationship_structure) as CharacterRelationshipRecord['relationshipStructure'],
      affection,
      trust,
      stage: stage as CharacterRelationshipRecord['stage'],
      consentWithAvatar: true,
      existingPartnersConsent: Boolean(existingPartnersConsent),
    };
    const check = canStartRomance(record, 'avatar', committedCount);
    if (!check.allowed) {
      res.status(400).json({ error: check.reason });
      return;
    }
    if (action === 'date') {
      affection = Math.min(100, affection + 12);
      trust = Math.min(100, trust + 10);
      if (stage === 'acquaintance' || stage === 'friend') stage = 'dating';
    } else if (action === 'propose') {
      if (affection < 75 || trust < 70) {
        res.status(200).json({
          accepted: false,
          message: `${char.name_th} ยิ้มอย่างอ่อนโยนและขอเวลาทำความรู้จักกันให้ลึกซึ้งกว่านี้อีกนิด (ต้องการความผูกพัน 75 และความไว้ใจ 70 โดยไม่ทำลายความสัมพันธ์ที่มีอยู่)`,
          affection,
          trust,
          stage,
          married,
        });
        return;
      }
      stage = 'married';
      married = true;
      affection = 100;
      trust = 100;
    }
  } else if (action === 'set_structure' && relationshipStructure) {
    db.prepare('UPDATE characters SET relationship_structure = ? WHERE id = ?').run(relationshipStructure, id);
  } else if (action === 'adopt_or_welcome_child' && childName && childName.trim()) {
    children.push({
      id: `child_${Date.now()}`,
      name: childName.trim(),
      ageStage: 'วัยเด็ก (เติบโตตามการเลี้ยงดู)',
      trait: 'อ่อนโยนและอยากรู้อยากเห็น',
    });
  }

  if (stage === 'acquaintance' && affection >= 35) stage = 'friend';

  db.prepare('UPDATE characters SET affection = ?, trust = ?, stage = ?, married = ?, children_json = ? WHERE id = ?').run(
    affection,
    trust,
    stage,
    married ? 1 : 0,
    JSON.stringify(children),
    id
  );

  if (memoryNote && memoryNote.trim()) {
    const mem = proposeMemoryChange(id, 'personal', memoryNote.trim(), 'In-World Interaction', `${action} with Avatar`);
    db.prepare(
      'INSERT INTO character_memories (id, character_id, category, content, source, provenance, approved, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(mem.id, mem.characterId, mem.category, mem.content, mem.source, mem.provenance, mem.approved ? 1 : 0, mem.createdAt);
  }

  res.json({ ok: true, accepted: true, affection, trust, stage, married, children });
});

apiRouter.post('/memories/propose', enforceNotDbHalted, (req: Request, res: Response) => {
  const { characterId, category, content, source } = req.body as {
    characterId: string;
    category: MemoryCategory;
    content: string;
    source?: string;
  };
  if (!characterId || !content || !content.trim()) {
    res.status(400).json({ error: 'กรุณาระบุข้อมูลความทรงจำ' });
    return;
  }
  const mem = proposeMemoryChange(characterId, category || 'relationship', content, source || 'User Proposal', 'Memory Governance');
  const db = getDb();
  db.prepare(
    'INSERT INTO character_memories (id, character_id, category, content, source, provenance, approved, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(mem.id, mem.characterId, mem.category, mem.content, mem.source, mem.provenance, mem.approved ? 1 : 0, mem.createdAt);
  res.status(201).json(mem);
});

apiRouter.post('/memories/:id/approve', enforceNotDbHalted, (req: Request, res: Response) => {
  const { approve } = req.body as { approve: boolean };
  const db = getDb();
  if (approve) {
    db.prepare('UPDATE character_memories SET approved = 1 WHERE id = ?').run(req.params.id);
  } else {
    db.prepare('DELETE FROM character_memories WHERE id = ?').run(req.params.id);
  }
  res.json({ ok: true });
});

// --- Personal To-Do & Fictional Economy ---
apiRouter.post('/todos', enforceNotDbHalted, (req: Request, res: Response) => {
  const { title, taskType, estimatedMinutes, baselineWords } = req.body as {
    title?: string;
    taskType?: PersonalTaskType;
    estimatedMinutes?: number;
    baselineWords?: number;
  };
  if (!title || !title.trim()) {
    res.status(400).json({ error: 'กรุณาระบุชื่อภารกิจส่วนตัว' });
    return;
  }
  const evalRes = evaluatePersonalTodoReward({
    title: title.trim(),
    taskType: taskType || 'ordinary',
    estimatedMinutes: estimatedMinutes || 20,
    baselineWords: baselineWords || 0,
    currentWords: baselineWords || 0,
  });
  const id = `todo_${Date.now()}`;
  const now = new Date().toISOString();
  const db = getDb();
  db.prepare(`
    INSERT INTO personal_todos (
      id, title, task_type, estimated_minutes, exp_reward, coin_reward,
      baseline_words, current_words, evidence_note, status, created_at, completed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, NULL)
  `).run(
    id,
    title.trim(),
    taskType || 'ordinary',
    estimatedMinutes || 20,
    evalRes.expReward,
    evalRes.coinReward,
    baselineWords || 0,
    baselineWords || 0,
    evalRes.note,
    now
  );
  res.status(201).json({ id, evalRes });
});

apiRouter.post('/todos/:id/complete', enforceNotDbHalted, (req: Request, res: Response) => {
  const { hasImageEvidence, currentWords } = req.body as {
    hasImageEvidence?: boolean;
    currentWords?: number;
  };
  const db = getDb();
  const todo = db.prepare('SELECT * FROM personal_todos WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
  if (!todo) {
    res.status(404).json({ error: 'ไม่พบภารกิจ' });
    return;
  }
  if (todo.status === 'completed') {
    res.status(400).json({ error: 'ภารกิจนี้รับรางวัลไปแล้ว' });
    return;
  }

  const check = evaluatePersonalTodoReward({
    title: String(todo.title),
    taskType: todo.task_type as PersonalTaskType,
    estimatedMinutes: Number(todo.estimated_minutes),
    hasImageEvidence,
    baselineWords: Number(todo.baseline_words),
    currentWords: currentWords ?? Number(todo.current_words),
  });

  if (!check.canClaimNow) {
    res.status(400).json({ error: check.note });
    return;
  }

  const now = new Date().toISOString();
  db.prepare('UPDATE personal_todos SET status = ?, current_words = ?, evidence_note = ?, completed_at = ? WHERE id = ?').run(
    'completed',
    currentWords ?? Number(todo.current_words),
    check.note,
    now,
    req.params.id
  );

  // Credit personal simulated coin ledger ONLY
  db.prepare('UPDATE ledgers SET balance = balance + ?, updated_at = ? WHERE id = ?').run(
    check.coinReward,
    now,
    'personal_coin'
  );
  db.prepare('INSERT INTO ledger_transactions (id, ledger_id, delta, reason, created_at) VALUES (?, ?, ?, ?, ?)').run(
    `tx_${Date.now()}`,
    'personal_coin',
    check.coinReward,
    `ภารกิจส่วนตัว: ${String(todo.title)}`,
    now
  );

  // Update avatar EXP & Level
  const ws = db.prepare('SELECT avatar_json FROM world_state WHERE id = ?').get('active_save') as { avatar_json: string };
  const avatar = safeJsonParse<{ exp: number; level: number; streakDays: number }>(ws.avatar_json, {
    exp: 0,
    level: 1,
    streakDays: 1,
  });
  avatar.exp += check.expReward;
  avatar.level = 1 + Math.floor(avatar.exp / 100);
  db.prepare('UPDATE world_state SET avatar_json = ?, updated_at = ? WHERE id = ?').run(
    JSON.stringify(avatar),
    now,
    'active_save'
  );

  res.json({ ok: true, expReward: check.expReward, coinReward: check.coinReward, avatar });
});

apiRouter.post('/economy/purchase', enforceNotDbHalted, (req: Request, res: Response) => {
  const { itemName, cost, toLedger } = req.body as { itemName?: string; cost?: number; toLedger?: string };
  const amount = Number(cost || 0);
  const transferCheck = validateLedgerTransfer(
    'personal_coin',
    (toLedger as 'business_ledger' | 'federation_treasury') || 'federation_treasury',
    amount
  );
  if (!transferCheck.allowed) {
    res.status(400).json({ error: transferCheck.reason });
    return;
  }
  const db = getDb();
  const wallet = db.prepare('SELECT balance FROM ledgers WHERE id = ?').get('personal_coin') as { balance: number };
  if (wallet.balance < amount) {
    res.status(400).json({ error: 'เหรียญสมมติส่วนตัวไม่เพียงพอ' });
    return;
  }
  const now = new Date().toISOString();
  db.prepare('UPDATE ledgers SET balance = balance - ?, updated_at = ? WHERE id = ?').run(amount, now, 'personal_coin');
  db.prepare('INSERT INTO ledger_transactions (id, ledger_id, delta, reason, created_at) VALUES (?, ?, ?, ?, ?)').run(
    `tx_${Date.now()}`,
    'personal_coin',
    -amount,
    `ซื้อ/ใช้จ่ายจำลอง: ${itemName || 'สินค้าในเกม'}`,
    now
  );
  res.json({ ok: true, newBalance: wallet.balance - amount });
});

// --- Business, Marketing & CRM Simulator ---
apiRouter.post('/business/campaign', (_req: Request, res: Response) => {
  const result = simulateMarketingCampaign(_req.body);
  res.json(result);
});

apiRouter.post('/business/cases/:id/submit', enforceNotDbHalted, (req: Request, res: Response) => {
  const { id } = req.params;
  const { optionQuality, optionId, freeText } = req.body as {
    optionQuality: 'empathetic_actionable' | 'defensive' | 'generic_apology';
    optionId: string;
    freeText?: string;
  };
  const db = getDb();
  const existing = db.prepare('SELECT * FROM business_cases WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'ไม่พบกรณีศึกษา' });
    return;
  }
  if (existing.locked) {
    res.status(409).json({ error: 'กรณีศึกษานี้ถูกล็อกผลลัพธ์แล้ว ไม่สามารถเล่นซ้ำเพื่อเปลี่ยนคะแนนได้' });
    return;
  }

  const evalRes = scoreRecoveryResponse(optionQuality, freeText || '');
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE business_cases SET
      user_decision_json = ?, mentor_feedback_json = ?, financial_result_json = ?, locked = 1, completed_at = ?
    WHERE id = ?
  `).run(
    JSON.stringify({ optionId, freeText: freeText || '' }),
    JSON.stringify({ score: evalRes.score, feedback: evalRes.mentorFeedback }),
    JSON.stringify({ outcome: evalRes.customerOutcome }),
    now,
    id
  );
  res.json({ ok: true, ...evalRes, locked: true });
});
