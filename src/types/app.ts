import type { WeatherType } from '../logic/worldClock';
import type { DataClassification, MasterControlState, QaStage, TaskStatus } from '../logic/agencyRules';
import type { UILanguage } from '../i18n/translations';

export interface AvatarState {
  name: string;
  level: number;
  exp: number;
  streakDays: number;
  skinColor: string;
  hairColor: string;
  hairStyle: 'wavy_long' | 'short_bob' | 'braided' | 'undercut';
  fantasyTrait: 'none' | 'celestial_wings' | 'elf_ears' | 'fox_tail' | 'crystal_horns';
  outfitId: string;
  outfitLocked: boolean;
  x: number;
  y: number;
}

export interface CompanionState {
  name: string;
  species: string;
  color: string;
  accentColor: string;
  mood: string;
  treatsGiven: number;
}

export interface PetState {
  id: string;
  name: string;
  species: string;
  habitat: string;
  bond: number;
  note: string;
}

export interface RoomBlueprint {
  id: string;
  nameTh: string;
  w: number;
  h: number;
  style: string;
  approved: boolean;
}

export interface HomeBlueprintState {
  rooms: RoomBlueprint[];
  pendingProposal: {
    prompt: string;
    proposedRoom: RoomBlueprint;
    estimatedCostCoin: number;
    materials: string[];
    buildMinutes: number;
  } | null;
  previousSnapshot: RoomBlueprint[] | null;
}

export interface PhotoRecord {
  id: string;
  caption: string;
  islandId: string;
  weather: string;
  dataUrl: string;
  takenAt: string;
}

export interface WorldSettings {
  language: UILanguage;
  chanceGamesEnabled: boolean;
  romanceEventFrequency: 'quiet' | 'balanced' | 'frequent';
  musicVolume: number;
  ambienceVolume: number;
  sfxVolume: number;
  startLocation: string;
  quietHoursEnabled: boolean;
  /** 'realtime' (default) makes the sky follow Bangkok time; 'simulated' uses the game clock. */
  clockMode?: 'realtime' | 'simulated';
}

export interface WorldStateData {
  simMinutes: number;
  dayCount: number;
  timeScale: 0 | 1 | 2 | 4 | 8;
  paused: boolean;
  weather: WeatherType;
  season: string;
  activeIslandId: string;
  avatar: AvatarState;
  companion: CompanionState;
  pets: PetState[];
  homeBlueprint: HomeBlueprintState;
  photos: PhotoRecord[];
  settings: WorldSettings;
  updatedAt: string;
}

export interface DepartmentRecord {
  id: string;
  name_th: string;
  name_en: string;
  island_id: string;
  lead_character_id: string | null;
  staffed: number;
  description_th: string;
}

export interface AgencyTaskRecord {
  id: string;
  title: string;
  description: string;
  classification: DataClassification;
  department_id: string;
  status: TaskStatus;
  execution_mode: 'connected' | 'manual_handoff' | 'local_automation';
  qa_stage: QaStage;
  userAccepted: boolean;
  plan: {
    complexity?: string;
    targetDepartmentIds?: string[];
    proposedSteps?: string[];
  };
  prompt_bundle: string;
  result_text: string;
  real_deadline: string;
  created_at: string;
  updated_at: string;
}

export interface ArchiveFileRecord {
  id: string;
  name: string;
  category: string;
  classification: DataClassification;
  version: number;
  is_original: number;
  content_text: string;
  mime_type: string;
  size_bytes: number;
  task_id: string | null;
  created_at: string;
}

export interface CharacterRecord {
  id: string;
  name: string;
  name_th: string;
  role_type: 'active_agent' | 'internal_agent' | 'ambient_npc' | 'fandom_npc';
  island_id: string;
  department_id: string | null;
  species: string;
  title_th: string;
  portrait_url: string;
  sprite_color: string;
  hair_color: string;
  personality_th: string;
  speech_style_th: string;
  love_language: string;
  romanceable: boolean;
  relationship_structure: 'exclusive' | 'consensual_non_monogamous';
  affection: number;
  trust: number;
  stage: string;
  married: boolean;
  children: Array<{ id: string; name: string; ageStage: string; trait: string }>;
  canon_summary: string;
  canon_uncertainties: string;
  adaptation_summary: string;
  greeting_th: string;
  greeting_en: string;
  x: number;
  y: number;
}

export interface MemoryRecord {
  id: string;
  character_id: string;
  category: 'canon' | 'adaptation' | 'personal' | 'relationship' | 'work_log';
  content: string;
  source: string;
  provenance: string;
  approved: boolean;
  created_at: string;
}

export interface PersonalTodoRecord {
  id: string;
  title: string;
  task_type: 'ordinary' | 'art_warmup' | 'finished_art' | 'writing';
  estimated_minutes: number;
  exp_reward: number;
  coin_reward: number;
  baseline_words: number;
  current_words: number;
  evidence_note: string;
  status: 'pending' | 'completed';
  created_at: string;
  completed_at: string | null;
}

export interface LedgerRecord {
  id: string;
  label_th: string;
  balance: number;
  is_fictional: number;
  updated_at: string;
}

export interface BusinessCaseRecord {
  id: string;
  title_th: string;
  category: string;
  difficulty: string;
  mentor_type: 'marketing' | 'crm' | 'recovery';
  scenario: {
    scenarioTh: string;
    questionTh: string;
    options: Array<{ id: string; labelTh: string; quality: 'empathetic_actionable' | 'generic_apology' | 'defensive' }>;
    crmDataset: Array<{ customerId: string; segment: string; purchases: number; ltv: number; churnRisk: string; dataNote: string }>;
  };
  userDecision: { optionId: string; freeText: string } | null;
  mentorFeedback: { score: number; feedback: string } | null;
  financialResult: { outcome: string } | null;
  locked: boolean;
  completed_at: string | null;
}

export interface BackupRecord {
  id: string;
  label: string;
  file_path: string;
  size_bytes: number;
  verified: number;
  created_at: string;
}

export interface AuditLogRecord {
  id: number;
  actor: string;
  action: string;
  classification: string;
  status: string;
  detail: string;
  created_at: string;
}

export interface BootstrapPayload {
  worldState: WorldStateData;
  departments: DepartmentRecord[];
  tasks: AgencyTaskRecord[];
  archiveFiles: ArchiveFileRecord[];
  characters: CharacterRecord[];
  memories: MemoryRecord[];
  todos: PersonalTodoRecord[];
  ledgers: LedgerRecord[];
  ledgerTransactions: Array<{ id: string; ledger_id: string; delta: number; reason: string; created_at: string }>;
  businessCases: BusinessCaseRecord[];
  backups: BackupRecord[];
  auditLogs: AuditLogRecord[];
  masterControl: MasterControlState;
  aiGateway: {
    geminiKeyConfigured: boolean;
    externalAiDisabled: boolean;
    paidApiEnabled: boolean;
    monthlyBudgetUsd: number;
    spentUsd: number;
    freeProviders: Array<{ id: string; name: string; mode: string; note: string }>;
  };
}
