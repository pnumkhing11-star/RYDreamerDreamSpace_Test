import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { BUSINESS_CASES_SEED, DEPARTMENTS, SEED_CHARACTERS } from '../src/data/worldSeed';

const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const DB_PATH = path.join(DATA_DIR, 'rydreamer.db');

let dbInstance: DatabaseSync | null = null;

export function getDataDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  return { DATA_DIR, BACKUP_DIR, DB_PATH };
}

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;
  getDataDirs();
  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  initSchema(db);
  seedInitialData(db);
  dbInstance = db;
  return db;
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS system_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor TEXT NOT NULL,
      action TEXT NOT NULL,
      classification TEXT NOT NULL,
      status TEXT NOT NULL,
      detail TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS agency_departments (
      id TEXT PRIMARY KEY,
      name_th TEXT NOT NULL,
      name_en TEXT NOT NULL,
      island_id TEXT NOT NULL,
      lead_character_id TEXT,
      staffed INTEGER NOT NULL,
      description_th TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS agency_tasks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      classification TEXT NOT NULL,
      department_id TEXT NOT NULL,
      status TEXT NOT NULL,
      execution_mode TEXT NOT NULL,
      qa_stage TEXT NOT NULL,
      user_accepted INTEGER NOT NULL DEFAULT 0,
      plan_json TEXT NOT NULL,
      prompt_bundle TEXT NOT NULL,
      result_text TEXT NOT NULL DEFAULT '',
      real_deadline TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS archive_files (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      classification TEXT NOT NULL,
      version INTEGER NOT NULL,
      is_original INTEGER NOT NULL DEFAULT 1,
      content_text TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      task_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS characters (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      name_th TEXT NOT NULL,
      role_type TEXT NOT NULL,
      island_id TEXT NOT NULL,
      department_id TEXT,
      species TEXT NOT NULL,
      title_th TEXT NOT NULL,
      portrait_url TEXT NOT NULL,
      sprite_color TEXT NOT NULL,
      hair_color TEXT NOT NULL,
      personality_th TEXT NOT NULL,
      speech_style_th TEXT NOT NULL,
      love_language TEXT NOT NULL,
      romanceable INTEGER NOT NULL,
      relationship_structure TEXT NOT NULL,
      affection INTEGER NOT NULL DEFAULT 25,
      trust INTEGER NOT NULL DEFAULT 30,
      stage TEXT NOT NULL DEFAULT 'acquaintance',
      married INTEGER NOT NULL DEFAULT 0,
      children_json TEXT NOT NULL DEFAULT '[]',
      canon_summary TEXT NOT NULL DEFAULT '',
      canon_uncertainties TEXT NOT NULL DEFAULT '',
      adaptation_summary TEXT NOT NULL DEFAULT '',
      greeting_th TEXT NOT NULL,
      greeting_en TEXT NOT NULL,
      x REAL NOT NULL,
      y REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS character_memories (
      id TEXT PRIMARY KEY,
      character_id TEXT NOT NULL,
      category TEXT NOT NULL,
      content TEXT NOT NULL,
      source TEXT NOT NULL,
      provenance TEXT NOT NULL,
      approved INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS personal_todos (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      task_type TEXT NOT NULL,
      estimated_minutes INTEGER NOT NULL,
      exp_reward INTEGER NOT NULL,
      coin_reward INTEGER NOT NULL,
      baseline_words INTEGER NOT NULL DEFAULT 0,
      current_words INTEGER NOT NULL DEFAULT 0,
      evidence_note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS ledgers (
      id TEXT PRIMARY KEY,
      label_th TEXT NOT NULL,
      balance REAL NOT NULL,
      is_fictional INTEGER NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ledger_transactions (
      id TEXT PRIMARY KEY,
      ledger_id TEXT NOT NULL,
      delta REAL NOT NULL,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS business_cases (
      id TEXT PRIMARY KEY,
      title_th TEXT NOT NULL,
      category TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      mentor_type TEXT NOT NULL,
      scenario_json TEXT NOT NULL,
      user_decision_json TEXT,
      mentor_feedback_json TEXT,
      financial_result_json TEXT,
      locked INTEGER NOT NULL DEFAULT 0,
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS world_state (
      id TEXT PRIMARY KEY,
      sim_minutes REAL NOT NULL,
      day_count INTEGER NOT NULL,
      time_scale INTEGER NOT NULL,
      paused INTEGER NOT NULL,
      weather TEXT NOT NULL,
      season TEXT NOT NULL,
      active_island_id TEXT NOT NULL,
      avatar_json TEXT NOT NULL,
      companion_json TEXT NOT NULL,
      pets_json TEXT NOT NULL,
      home_blueprint_json TEXT NOT NULL,
      photos_json TEXT NOT NULL,
      settings_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS backups (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      file_path TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      verified INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );
  `);
}

function seedInitialData(db: DatabaseSync) {
  const now = new Date().toISOString();

  // Master Control & AI Cost policy defaults (Free-first, no paid API by default)
  const ensureMeta = db.prepare('INSERT OR IGNORE INTO system_meta (key, value, updated_at) VALUES (?, ?, ?)');
  ensureMeta.run(
    'master_control',
    JSON.stringify({
      agencyHalted: false,
      haltedDepartments: [],
      haltedAgents: [],
      externalAiDisabled: true,
      exportsHalted: false,
      dbMutationsHalted: false,
      recoveryMode: false,
    }),
    now
  );
  ensureMeta.run(
    'ai_cost_policy',
    JSON.stringify({
      paidApiEnabled: false,
      explicitUserApprovalForPaid: false,
      monthlyBudgetUsd: 0,
      spentUsd: 0,
    }),
    now
  );

  // One-time migration: saves created before external AI became opt-in had it enabled by default.
  const optInDone = db.prepare("SELECT 1 FROM system_meta WHERE key = 'migration_external_ai_opt_in'").get();
  if (!optInDone) {
    const row = db.prepare("SELECT value FROM system_meta WHERE key = 'master_control'").get() as { value: string };
    db.prepare("UPDATE system_meta SET value = ?, updated_at = ? WHERE key = 'master_control'").run(
      JSON.stringify({ ...JSON.parse(row.value), externalAiDisabled: true }),
      now
    );
    ensureMeta.run('migration_external_ai_opt_in', 'done', now);
  }

  // Departments
  const insDept = db.prepare(
    'INSERT OR IGNORE INTO agency_departments (id, name_th, name_en, island_id, lead_character_id, staffed, description_th) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  for (const d of DEPARTMENTS) {
    insDept.run(d.id, d.nameTh, d.nameEn, d.islandId, d.leadCharacterId ?? null, d.staffed ? 1 : 0, d.descriptionTh);
  }

  // Characters
  const insChar = db.prepare(`
    INSERT OR IGNORE INTO characters (
      id, name, name_th, role_type, island_id, department_id, species, title_th,
      portrait_url, sprite_color, hair_color, personality_th, speech_style_th,
      love_language, romanceable, relationship_structure, affection, trust, stage,
      married, children_json, canon_summary, canon_uncertainties, adaptation_summary,
      greeting_th, greeting_en, x, y
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insMem = db.prepare(
    'INSERT OR IGNORE INTO character_memories (id, character_id, category, content, source, provenance, approved, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  );

  for (const c of SEED_CHARACTERS) {
    insChar.run(
      c.id,
      c.name,
      c.nameTh,
      c.roleType,
      c.islandId,
      c.departmentId,
      c.species,
      c.titleTh,
      c.portraitUrl,
      c.spriteColor,
      c.hairColor,
      c.personalityTh,
      c.speechStyleTh,
      c.loveLanguage,
      c.romanceable ? 1 : 0,
      c.relationshipStructure,
      c.roleType === 'fandom_npc' ? 40 : 35,
      c.roleType === 'fandom_npc' ? 45 : 50,
      'friend',
      0,
      '[]',
      c.canonSummary ?? '',
      c.canonUncertainties ?? '',
      c.adaptationSummary ?? '',
      c.greetingTh,
      c.greetingEn,
      c.x,
      c.y
    );

    if (c.canonSummary) {
      insMem.run(`mem_canon_${c.id}`, c.id, 'canon', c.canonSummary, 'Original Source Bible', 'Seed Canon Record', 1, now);
    }
    if (c.adaptationSummary) {
      insMem.run(`mem_adapt_${c.id}`, c.id, 'adaptation', c.adaptationSummary, 'Federation Charter', 'Seed Adaptation Record', 1, now);
    }
  }

  // Keep seeded NPC anchor coordinates aligned with map layout updates
  const syncCharPos = db.prepare('UPDATE characters SET x = ?, y = ? WHERE id = ?');
  for (const c of SEED_CHARACTERS) {
    syncCharPos.run(c.x, c.y, c.id);
  }

  // Separate Ledgers
  const insLedger = db.prepare('INSERT OR IGNORE INTO ledgers (id, label_th, balance, is_fictional, updated_at) VALUES (?, ?, ?, ?, ?)');
  insLedger.run('personal_coin', 'เหรียญความฝันส่วนตัว (สมมติ)', 1250, 1, now);
  insLedger.run('agency_resource', 'เครดิตการดำเนินงาน AI Agency (จริง)', 0, 0, now);
  insLedger.run('federation_treasury', 'คลังสหพันธ์ลอยฟ้า (สมมติ)', 50000, 1, now);
  insLedger.run('business_ledger', 'งบร้านค้าจำลองของ Avatar (สมมติ)', 5000, 1, now);

  // Sample Agency Task so user sees real workflow immediately
  const taskCount = db.prepare('SELECT COUNT(*) as cnt FROM agency_tasks').get() as { cnt: number };
  if (taskCount.cnt === 0) {
    db.prepare(`
      INSERT INTO agency_tasks (
        id, title, description, classification, department_id, status, execution_mode,
        qa_stage, user_accepted, plan_json, prompt_bundle, result_text, real_deadline, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'task_welcome_brief',
      'สรุปแผนผังเกาะลอยฟ้าและรายการงานประจำสัปดาห์',
      'รวบรวมข้อมูลแผนกทั้ง 14 แผนกและแนะนำวิธีใช้งานเอเจนซีแบบประหยัดค่าใช้จ่าย',
      'Private',
      'strategy_ops',
      'QA Review',
      'local_automation',
      'user_final_review',
      0,
      JSON.stringify({
        complexity: 'routine',
        targetDepartmentIds: ['strategy_ops'],
        proposedSteps: ['ตรวจสอบ 14 แผนกในสภา', 'จัดทำคู่มือภาษาไทยแบบย่อ', 'ส่งเข้าหอรับมอบงานให้ผู้ใช้ตรวจรับ'],
      }),
      'System: สรุปภาพรวมแผนกใน RYDreamer AI Agency แบบกระชับและเป็นมิตร',
      'สภาผู้เชี่ยวชาญจัดเตรียมโครงสร้าง 14 แผนกเสร็จสมบูรณ์แล้วค่ะ คุณสามารถตรวจรับงานนี้หรือสั่งงานใหม่ได้จากหอบัญชาการ',
      '2026-12-07T18:00:00+07:00',
      now,
      now
    );

    db.prepare(`
      INSERT INTO archive_files (
        id, name, category, classification, version, is_original, content_text, mime_type, size_bytes, task_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'file_charter_v1',
      'Federation_Charter_TH.txt',
      'Governance',
      'Private',
      1,
      1,
      'กฎบัตรสหพันธ์หมู่เกาะลอยฟ้า: ข้อมูลจริงของ AI Agency แยกขาดจากระบบจำลองโลกเสมอ และการแก้ไขความทรงจำสำคัญต้องได้รับความยินยอมจากผู้ใช้',
      'text/plain',
      298,
      'task_welcome_brief',
      now
    );
  }

  // Personal To-Dos
  const todoCount = db.prepare('SELECT COUNT(*) as cnt FROM personal_todos').get() as { cnt: number };
  if (todoCount.cnt === 0) {
    db.prepare(`
      INSERT INTO personal_todos (
        id, title, task_type, estimated_minutes, exp_reward, coin_reward,
        baseline_words, current_words, evidence_note, status, created_at, completed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'todo_warmup_1',
      'วาดสเกตช์อุ่นเครื่อง 15 นาที',
      'art_warmup',
      15,
      18,
      24,
      0,
      0,
      'วอร์มอัปศิลปะรับรางวัลทันที',
      'pending',
      now,
      null
    );
  }

  // Business cases
  const insCase = db.prepare(`
    INSERT OR IGNORE INTO business_cases (
      id, title_th, category, difficulty, mentor_type, scenario_json, locked
    ) VALUES (?, ?, ?, ?, ?, ?, 0)
  `);
  for (const bc of BUSINESS_CASES_SEED) {
    insCase.run(bc.id, bc.titleTh, bc.category, bc.difficulty, bc.mentorType, JSON.stringify(bc));
  }

  // Active Single World Save
  db.prepare(`
    INSERT OR IGNORE INTO world_state (
      id, sim_minutes, day_count, time_scale, paused, weather, season,
      active_island_id, avatar_json, companion_json, pets_json,
      home_blueprint_json, photos_json, settings_json, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'active_save',
    540, // 09:00 morning
    1,
    1,
    0,
    'clear',
    'Spring',
    'aetherion_citadel',
    JSON.stringify({
      name: 'RYDreamer',
      level: 1,
      exp: 40,
      streakDays: 1,
      skinColor: '#f6d5b8',
      hairColor: '#2b2438',
      hairStyle: 'wavy_long',
      fantasyTrait: 'celestial_wings',
      outfitId: 'traveler_tunic',
      outfitLocked: false,
      x: 0,
      y: 12,
    }),
    JSON.stringify({
      name: 'Lumi (ลูมิ)',
      species: 'Starlight Fox-Owl',
      color: '#f5d061',
      accentColor: '#7dd3fc',
      mood: 'ร่าเริงและพร้อมนำทาง',
      treatsGiven: 2,
    }),
    JSON.stringify([
      { id: 'pet_cloud_cat', name: 'Mochi (โมจิ)', species: 'Cloud Cat', habitat: 'Sunlit Garden', bond: 100, note: 'งีบหลับอย่างสบายใจ (ไม่ป่วย ไม่ลดความผูกพัน)' },
      { id: 'pet_star_finch', name: 'Pip (ปิ๊บ)', species: 'Crystal Finch', habitat: 'Balcony Perch', bond: 100, note: 'ร้องเพลงเบาๆ ริมระเบียง' },
    ]),
    JSON.stringify({
      rooms: [
        { id: 'r_studio', nameTh: 'ห้องวาดภาพและสร้างสรรค์', w: 5, h: 4, style: 'Sunlit Atelier', approved: true },
        { id: 'r_library', nameTh: 'ห้องสมุดเงียบสงบ', w: 4, h: 4, style: 'Warm Cedar', approved: true },
      ],
      pendingProposal: null,
      previousSnapshot: null,
    }),
    JSON.stringify([]),
    JSON.stringify({
      language: 'th',
      chanceGamesEnabled: true,
      romanceEventFrequency: 'balanced',
      musicVolume: 0.4,
      ambienceVolume: 0.5,
      sfxVolume: 0.6,
      startLocation: 'aetherion_citadel',
      quietHoursEnabled: false,
    }),
    now
  );
}

export function writeAuditLog(
  db: DatabaseSync,
  actor: string,
  action: string,
  classification: string,
  status: string,
  detail: string
) {
  db.prepare(
    'INSERT INTO audit_logs (actor, action, classification, status, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(actor, action, classification, status, detail, new Date().toISOString());
}
