/**
 * World seed data (islands, buildings, wardrobe, departments, characters, training cases).
 *
 * RECONSTRUCTED 2026-11-29: the original file was never pushed to GitHub because the old
 * `.gitignore` rule `data/` also matched `src/data/`. This version was rebuilt from
 * WORLD_BIBLE.md, AGENT_AND_NPC_SPEC.md, the database schema and the UI code that imports it.
 * Names, coordinates and story text may differ from the AI Studio original.
 *
 * Imported by both the server and the browser, so it must stay plain TypeScript
 * (no image imports).
 */
import type { WeatherType } from '../logic/worldClock';

export type BuildingPanel = 'agency' | 'lifestyle' | 'business' | 'characters' | 'backup';

export interface BuildingDef {
  id: string;
  nameTh: string;
  kind: 'hall' | 'observatory';
  /** Centre offset from the island centre, in world units. */
  rx: number;
  ry: number;
  w: number;
  h: number;
  actionPanel: BuildingPanel;
  subTab?: string;
}

export interface IslandDef {
  id: string;
  nameTh: string;
  nameEn: string;
  theme: string;
  governance: string;
  musicIdentity: string;
  x: number;
  y: number;
  width: number;
  height: number;
  palette: { stone: string; grass: string; roof: string };
  connectedBridges: string[];
  buildings: BuildingDef[];
}

function building(
  id: string,
  nameTh: string,
  rx: number,
  ry: number,
  actionPanel: BuildingPanel,
  subTab?: string,
  kind: BuildingDef['kind'] = 'hall'
): BuildingDef {
  return { id, nameTh, kind, rx, ry, w: 78, h: 58, actionPanel, subTab };
}

export const ISLANDS: IslandDef[] = [
  {
    id: 'aetherion_citadel',
    nameTh: 'นครปราสาทเอเธเรียน',
    nameEn: 'Aetherion Citadel',
    theme: 'นครหลวงหินอ่อนกรีกผสมปราสาทยุโรป ศูนย์บัญชาการ AI Agency',
    governance: 'สภาผู้เชี่ยวชาญกลาง',
    musicIdentity: 'พิณและเครื่องสายสง่างาม',
    x: 0,
    y: 0,
    width: 440,
    height: 270,
    palette: { stone: '#d9d2c3', grass: '#8fbf7f', roof: '#3f5f8f' },
    connectedBridges: ['nocturne_conservatory', 'dreamers_haven', 'merchant_guild'],
    buildings: [
      building('b_command', 'หอบัญชาการ', -112, -54, 'agency', 'command'),
      building('b_dispatch', 'ห้องคัดแยกงาน', 112, -54, 'agency', 'dispatch'),
      building('b_archive', 'หอจดหมายเหตุ', -112, 58, 'agency', 'archive'),
      building('b_receiving', 'หอรับมอบงาน', 112, 58, 'agency', 'receiving'),
      building('b_observatory', 'หอสังเกตการณ์ระบบ', 0, -86, 'agency', 'observatory', 'observatory'),
    ],
  },
  {
    id: 'dreamers_haven',
    nameTh: 'เกาะบ้านแห่งความฝัน',
    nameEn: "Dreamer's Haven",
    theme: 'บ้านส่วนตัว สวน และสัตว์เลี้ยง',
    governance: 'เจ้าของบ้านตัดสินใจเอง',
    musicIdentity: 'กีตาร์โปร่งและกล่องดนตรี',
    x: -470,
    y: 240,
    width: 320,
    height: 200,
    palette: { stone: '#c9b9a3', grass: '#9ccc84', roof: '#b4654a' },
    connectedBridges: ['aetherion_citadel', 'wonderland_whimsy'],
    buildings: [
      building('b_home', 'เรือนพักส่วนตัว', -76, -40, 'lifestyle', 'home'),
      building('b_pets', 'สวนสัตว์เลี้ยง', 76, -40, 'lifestyle', 'pets'),
      building('b_journal', 'โต๊ะภารกิจประจำวัน', -76, 44, 'lifestyle', 'todos'),
    ],
  },
  {
    id: 'wonderland_whimsy',
    nameTh: 'เกาะมหัศจรรย์วันเดอร์วิมซี',
    nameEn: 'Wonderland & Whimsy Isle',
    theme: 'สวนฤดูใบไม้ผลินิรันดร์ มินิเกม และร้านวินเทจ',
    governance: 'สภาชาวสวน',
    musicIdentity: 'ระนาดแก้วและขลุ่ยร่าเริง',
    x: -540,
    y: -150,
    width: 310,
    height: 195,
    palette: { stone: '#d8c3cf', grass: '#a9d18e', roof: '#c0568a' },
    connectedBridges: ['dreamers_haven'],
    buildings: [
      building('b_arcade', 'ลานมินิเกม', -74, -38, 'lifestyle', 'minigames'),
      building('b_vintage', 'ร้านแต่งตัววินเทจ', 74, -38, 'lifestyle', 'wardrobe'),
    ],
  },
  {
    id: 'jade_mist',
    nameTh: 'ศาลาหมอกหยก',
    nameEn: 'Jade Mist Pavilion',
    theme: 'ศาลาบนภูเขาในม่านหมอก พื้นที่เรียนภาษาและพักใจ',
    governance: 'ผู้อาวุโสร่วมกันดูแล',
    musicIdentity: 'กู่เจิงและขลุ่ยไผ่',
    x: 540,
    y: -150,
    width: 310,
    height: 195,
    palette: { stone: '#b8c4bb', grass: '#79a98a', roof: '#2f6f5e' },
    connectedBridges: ['nocturne_conservatory'],
    buildings: [
      building('b_pavilion', 'ศาลาสนทนา', -74, -38, 'characters'),
      building('b_grove', 'ลานไม้พันปี', 74, -38, 'characters'),
    ],
  },
  {
    id: 'merchant_guild',
    nameTh: 'ท่าเรือพาณิชย์และกิลด์',
    nameEn: 'Guild of Venturers & Merchants',
    theme: 'ย่านการค้า สถาบันฝึกการตลาดและ CRM',
    governance: 'สภากิลด์',
    musicIdentity: 'แอคคอร์เดียนและเพอร์คัชชันตลาด',
    x: 470,
    y: 240,
    width: 340,
    height: 210,
    palette: { stone: '#cbbf9f', grass: '#a8bf74', roof: '#a8642c' },
    connectedBridges: ['aetherion_citadel'],
    buildings: [
      building('b_marketing', 'โรงเรียนการตลาด', -84, -42, 'business', 'marketing'),
      building('b_crm', 'หอวิเคราะห์ CRM', 84, -42, 'business', 'crm'),
      building('b_recovery', 'ศูนย์กู้คืนใจลูกค้า', -84, 48, 'business', 'recovery'),
    ],
  },
  {
    id: 'nocturne_conservatory',
    nameTh: 'หอสมุดราตรีวิกตอเรียน',
    nameEn: 'Nocturne Conservatory',
    theme: 'หอสมุดกอทิกใต้แสงดาว Fandom Studio และแกลเลอรี',
    governance: 'ภัณฑารักษ์และสภานักอ่าน',
    musicIdentity: 'เปียโนและเชลโลยามค่ำ',
    x: 0,
    y: -350,
    width: 320,
    height: 190,
    palette: { stone: '#a9a5b8', grass: '#6f8f7a', roof: '#4b3f6b' },
    connectedBridges: ['aetherion_citadel', 'jade_mist'],
    buildings: [
      building('b_library', 'หอสมุดและ Fandom Studio', -78, -34, 'characters'),
      building('b_vault', 'ห้องนิรภัยสำรองข้อมูล', 78, -34, 'backup'),
    ],
  },
];

export const WARDROBE_OUTFITS: Array<{ id: string; nameTh: string; category: string; color: string }> = [
  { id: 'traveler_tunic', nameTh: 'ชุดนักเดินทาง', category: 'ประจำวัน', color: '#4c759a' },
  { id: 'raincoat_celestial', nameTh: 'เสื้อกันฝนดวงดาว', category: 'วันฝนตก', color: '#e0a931' },
  { id: 'winter_fur_cloak', nameTh: 'ผ้าคลุมขนนุ่มฤดูหนาว', category: 'อากาศหนาว', color: '#8b7bb8' },
  { id: 'sunhat_linen', nameTh: 'ชุดลินินกับหมวกกันแดด', category: 'วันแดดจ้า', color: '#c9a66b' },
  { id: 'festival_silk', nameTh: 'ชุดไหมเทศกาล', category: 'เทศกาล', color: '#c65b7c' },
];

export const WEATHER_OPTIONS: Array<{ id: WeatherType; labelTh: string }> = [
  { id: 'clear', labelTh: 'ฟ้าใส' },
  { id: 'cloudy', labelTh: 'เมฆมาก' },
  { id: 'intense_sun', labelTh: 'แดดจ้า' },
  { id: 'rain', labelTh: 'ฝนตก' },
  { id: 'thunderstorm', labelTh: 'พายุฝนฟ้าคะนอง' },
  { id: 'snow', labelTh: 'หิมะ' },
  { id: 'fog', labelTh: 'หมอก' },
  { id: 'strong_wind', labelTh: 'ลมแรง' },
  { id: 'petal_rain', labelTh: 'ฝนกลีบดอกไม้' },
  { id: 'aurora', labelTh: 'แสงออโรร่า' },
  { id: 'golden_light', labelTh: 'แสงสีทองแห่งสวรรค์' },
];

const IMG = '/src/assets/images';

export const GENERATED_MEDIA = {
  titleArt: `${IMG}/archipelago_title_art_1795889181782.jpg`,
  cgAurora: `${IMG}/cg_aurora_balcony_1795889183598.jpg`,
  cgFestival: `${IMG}/cg_petal_festival_1795889184406.jpg`,
  portraitElena: `${IMG}/portrait_archon_elena_1795889182604.jpg`,
};

interface DepartmentSeed {
  id: string;
  nameTh: string;
  nameEn: string;
  islandId: string;
  leadCharacterId?: string;
  staffed: boolean;
  descriptionTh: string;
}

function dept(
  id: string,
  nameTh: string,
  nameEn: string,
  descriptionTh: string,
  leadCharacterId?: string,
  staffed = true,
  islandId = 'aetherion_citadel'
): DepartmentSeed {
  return { id, nameTh, nameEn, islandId, leadCharacterId, staffed, descriptionTh };
}

export const DEPARTMENTS: DepartmentSeed[] = [
  dept('personal_assistant', 'ผู้ช่วยส่วนตัว', 'Personal Assistant', 'รับคำสั่งทั่วไปและช่วยจัดลำดับงาน'),
  dept('strategy_ops', 'กลยุทธ์และปฏิบัติการ', 'Strategy & Operations', 'วางแผนและประสานงานข้ามแผนก', 'agent_elena'),
  dept('research_marketing', 'วิจัยและการตลาด', 'Research & Marketing', 'วิจัยตลาดและวางแคมเปญ', 'internal_mira'),
  dept('crm_analytics', 'CRM และวิเคราะห์ลูกค้า', 'CRM & Customer Analytics', 'ดูแลกลุ่มลูกค้าและการรักษาฐานลูกค้า', 'internal_kavin'),
  dept('writing_publishing', 'งานเขียนและสิ่งพิมพ์', 'Writing & Publishing', 'บทความ หนังสือ และเรื่องราว'),
  dept('art_design', 'ศิลปะและออกแบบ', 'Art & Design', 'ภาพประกอบและงานออกแบบ'),
  dept('creative_media', 'สื่อสร้างสรรค์', 'Creative & Media Production', 'โครงสร้างรอเพิ่มทีมในอนาคต', undefined, false),
  dept('video_editing', 'ตัดต่อวิดีโอ', 'Video & Editing', 'โครงสร้างรอเพิ่มทีมในอนาคต', undefined, false),
  dept('data_analysis', 'วิเคราะห์ข้อมูล', 'Data Analysis', 'ตาราง สถิติ และการตรวจสอบข้อมูล', 'internal_kavin'),
  dept('learning_knowledge', 'การเรียนรู้และคลังความรู้', 'Learning & Knowledge', 'บทเรียน ภาษา และคลังความรู้'),
  dept('quality_assurance', 'ตรวจสอบคุณภาพ', 'Quality Assurance', 'ตรวจงานก่อนส่งให้ผู้ใช้ตรวจรับ'),
  dept('tech_dev', 'พัฒนาระบบ', 'Technical Development', 'โค้ดและโครงสร้างระบบ'),
  dept('finance_admin', 'การเงินและธุรการ', 'Finance & Administration', 'เอกสารและงบประมาณ (ไม่เชื่อมบัญชีเงินจริง)'),
  dept('security_recovery', 'ความปลอดภัยและกู้คืน', 'Security & Recovery', 'สำรองข้อมูลและรับมือเหตุขัดข้อง', 'internal_reeve'),
];

export interface CharacterSeed {
  id: string;
  name: string;
  nameTh: string;
  roleType: 'active_agent' | 'internal_agent' | 'ambient_npc' | 'fandom_npc';
  islandId: string;
  departmentId: string | null;
  species: string;
  titleTh: string;
  portraitUrl: string;
  spriteColor: string;
  hairColor: string;
  personalityTh: string;
  speechStyleTh: string;
  loveLanguage: string;
  romanceable: boolean;
  relationshipStructure: 'exclusive' | 'consensual_non_monogamous';
  canonSummary?: string;
  canonUncertainties?: string;
  adaptationSummary?: string;
  greetingTh: string;
  greetingEn: string;
  x: number;
  y: number;
}

/* No character is seeded as `active_agent`: no AI connection has been verified yet. */
function staff(
  id: string,
  name: string,
  nameTh: string,
  departmentId: string,
  islandId: string,
  titleTh: string,
  personalityTh: string,
  greetingTh: string,
  x: number,
  y: number,
  spriteColor: string,
  hairColor: string,
  portraitUrl = ''
): CharacterSeed {
  return {
    id,
    name,
    nameTh,
    roleType: 'internal_agent',
    islandId,
    departmentId,
    species: 'ชาวสหพันธ์',
    titleTh,
    portraitUrl,
    spriteColor,
    hairColor,
    personalityTh,
    speechStyleTh: 'สุภาพ เป็นกันเอง อธิบายเป็นขั้นตอน',
    loveLanguage: 'Acts of Service',
    romanceable: false,
    relationshipStructure: 'exclusive',
    greetingTh,
    greetingEn: `Hello, I am ${name}. Nice to see you.`,
    x,
    y,
  };
}

const CANON_UNVERIFIED = 'ข้อมูลชุดนี้ถูกสร้างขึ้นใหม่และยังไม่ได้ตรวจเทียบกับแหล่งต้นฉบับ รายละเอียดอื่นให้ถือว่ายังไม่ทราบ';

function fandom(
  id: string,
  name: string,
  nameTh: string,
  source: string,
  islandId: string,
  titleTh: string,
  adaptationSummary: string,
  greetingTh: string,
  romanceable: boolean,
  relationshipStructure: CharacterSeed['relationshipStructure'],
  x: number,
  y: number,
  spriteColor: string,
  hairColor: string
): CharacterSeed {
  return {
    id,
    name,
    nameTh,
    roleType: 'fandom_npc',
    islandId,
    departmentId: null,
    species: 'ผู้พำนักในสหพันธ์ (ฉบับปรับ)',
    titleTh,
    portraitUrl: '',
    spriteColor,
    hairColor,
    personalityTh: 'รอเจ้าของโลกเติม Character Bible จากต้นฉบับ',
    speechStyleTh: 'รอเจ้าของโลกยืนยันน้ำเสียงตามต้นฉบับ',
    loveLanguage: 'Quiet Companionship',
    romanceable,
    relationshipStructure,
    canonSummary: `ตัวละครจากเรื่อง ${source}`,
    canonUncertainties: CANON_UNVERIFIED,
    adaptationSummary,
    greetingTh,
    greetingEn: 'Hello. It is nice to meet you.',
    x,
    y,
  };
}

export const SEED_CHARACTERS: CharacterSeed[] = [
  staff('agent_elena', 'Archon Elena', 'อาร์คอน เอเลนา', 'strategy_ops', 'aetherion_citadel', 'ผู้นำสภาผู้เชี่ยวชาญกลาง', 'สุขุม รอบคอบ และให้ผู้ใช้เป็นผู้ตัดสินใจสุดท้าย', 'ยินดีต้อนรับกลับค่ะ วันนี้อยากให้สภาช่วยเรื่องไหนคะ', -44, 42, '#d4af37', '#cbd5e1', GENERATED_MEDIA.portraitElena),
  staff('internal_mira', 'Mira', 'มิรา', 'research_marketing', 'merchant_guild', 'เมนเทอร์การตลาด', 'สดใส ชอบระดมไอเดีย ติอย่างมีเหตุผล', 'มาแล้ว! วันนี้เราลองคิดแคมเปญอะไรกันดี', 428, 276, '#db7093', '#7c3f58'),
  staff('internal_kavin', 'Kavin', 'กวิน', 'crm_analytics', 'merchant_guild', 'เมนเทอร์ CRM และข้อมูล', 'ใจเย็น ช่างสังเกต ถามทีละขั้น', 'สวัสดีครับ ลองดูข้อมูลด้วยกันทีละแถวไหมครับ', 516, 276, '#3b82a0', '#1f2937'),
  staff('internal_lin', 'Lin', 'พี่หลิน', 'crm_analytics', 'merchant_guild', 'เมนเทอร์การกู้คืนใจลูกค้า', 'อ่อนโยน รับฟัง และคิดจากมุมของลูกค้า', 'ค่อยๆ คิดได้นะคะ เริ่มจากความรู้สึกของลูกค้าก่อน', 470, 312, '#4d9a78', '#3f2d20'),
  staff('internal_reeve', 'Sentinel Reeve', 'ผู้พิทักษ์รีฟ', 'security_recovery', 'aetherion_citadel', 'ผู้ดูแลความปลอดภัยและกู้คืน', 'ตรงไปตรงมา ละเอียด และไม่ลบข้อมูลโดยพลการ', 'ก่อนแก้เรื่องสำคัญ เรามาสร้างจุดกู้คืนกันก่อนครับ', 46, 62, '#64748b', '#111827'),
  fandom('fandom_uta', 'Uta', 'อุตะ', 'Tokyo Ghoul', 'nocturne_conservatory', 'ช่างทำหน้ากากแห่งย่านราตรี', 'ในโลกสหพันธ์ เปิดสตูดิโอทำหน้ากากข้างหอสมุดราตรี', 'อ้าว มาพอดีเลย อยากลองดูหน้ากากชิ้นใหม่ไหม', true, 'exclusive', -92, -306, '#3f3a4a', '#18181b'),
  fandom('fandom_tsuchigomori', 'Tsuchigomori', 'สึจิโกโมริ', 'Toilet-Bound Hanako-kun', 'nocturne_conservatory', 'ผู้ดูแลหอจดหมายเหตุราตรี', 'ในโลกสหพันธ์ ช่วยดูแลชั้นหนังสือของหอสมุดราตรี', 'หาเล่มไหนอยู่ล่ะ เดี๋ยวช่วยดูให้', true, 'exclusive', 92, -306, '#5b4a6f', '#e5e7eb'),
  fandom('fandom_shamane', 'Shamane', 'ชาเมน', 'Reverse: 1999', 'jade_mist', 'ผู้พำนักแห่งภูเขาหมอก', 'ในโลกสหพันธ์ อาศัยอยู่ใกล้ศาลาหมอกหยก', 'หมอกวันนี้สงบดีนะ นั่งพักก่อนก็ได้', true, 'consensual_non_monogamous', 500, -118, '#6b8f71', '#4b3621'),
  fandom('fandom_millennial_tree', 'Millennial Tree Cookie', 'คุกกี้ต้นไม้พันปี', 'CookieRun', 'jade_mist', 'ผู้พิทักษ์ลานป่า', 'ในโลกสหพันธ์ ดูแลลานไม้พันปีบนเกาะหมอกหยก', 'ป่ายินดีต้อนรับเจ้าเสมอ', false, 'exclusive', 584, -118, '#7a6a4f', '#4d7c4d'),
];

type OptionQuality = 'empathetic_actionable' | 'generic_apology' | 'defensive';

interface BusinessCaseSeed {
  id: string;
  titleTh: string;
  category: string;
  difficulty: string;
  mentorType: 'marketing' | 'crm' | 'recovery';
  scenarioTh: string;
  questionTh: string;
  options: Array<{ id: string; labelTh: string; quality: OptionQuality }>;
  crmDataset: Array<{ customerId: string; segment: string; purchases: number; ltv: number; churnRisk: string; dataNote: string }>;
}

export const BUSINESS_CASES_SEED: BusinessCaseSeed[] = [
  {
    id: 'case_cafe_late_order',
    titleTh: 'ออเดอร์ล่าช้าในคาเฟ่ช่วงเร่งด่วน',
    category: 'คาเฟ่',
    difficulty: 'เริ่มต้น',
    mentorType: 'recovery',
    scenarioTh: 'ลูกค้าประจำรอเครื่องดื่ม 35 นาทีจนต้องไปประชุมสาย และแจ้งว่าจะไม่กลับมาอีก (สถานการณ์สมมติ)',
    questionTh: 'คุณจะตอบลูกค้าอย่างไร',
    options: [
      { id: 'a', labelTh: 'ขออภัยในความไม่สะดวก ทางร้านจะปรับปรุงต่อไป', quality: 'generic_apology' },
      { id: 'b', labelTh: 'ยอมรับว่าร้านจัดคิวพลาด คืนเงินออเดอร์นี้ บอกวิธีแก้คิวช่วงเร่งด่วน และขอติดตามผล', quality: 'empathetic_actionable' },
      { id: 'c', labelTh: 'อธิบายว่าช่วงนั้นคนเยอะ ลูกค้าควรเผื่อเวลา', quality: 'defensive' },
    ],
    crmDataset: [
      { customerId: 'SIM-C001', segment: 'ลูกค้าประจำ', purchases: 48, ltv: 6240, churnRisk: 'สูง', dataNote: 'ร้องเรียนครั้งแรก' },
      { customerId: 'SIM-C002', segment: 'ลูกค้าใหม่', purchases: 1, ltv: 135, churnRisk: 'กลาง', dataNote: 'คำเตือน: ยอดซื้อสะสมไม่ตรงกับใบเสร็จ' },
      { customerId: 'SIM-C003', segment: 'สมาชิกสะสมแต้ม', purchases: 22, ltv: 2860, churnRisk: 'ต่ำ', dataNote: 'ข้อมูลครบ' },
    ],
  },
  {
    id: 'case_hotel_double_booking',
    titleTh: 'โรงแรมจองห้องซ้อนคืนเทศกาล',
    category: 'โรงแรม',
    difficulty: 'กลาง',
    mentorType: 'recovery',
    scenarioTh: 'แขกมาถึงตอนสี่ทุ่มแล้วพบว่าห้องที่จองและชำระเงินแล้วถูกขายซ้ำ (สถานการณ์สมมติ)',
    questionTh: 'ขั้นแรกที่คุณจะทำคืออะไร',
    options: [
      { id: 'a', labelTh: 'แจ้งว่าเป็นความผิดของเว็บจองภายนอก ให้แขกติดต่อเว็บนั้นเอง', quality: 'defensive' },
      { id: 'b', labelTh: 'ขอโทษและรับผิดชอบ จัดห้องระดับเทียบเท่าพร้อมค่าเดินทางทันที คืนส่วนต่าง และให้ผู้จัดการติดตามเช้าวันรุ่งขึ้น', quality: 'empathetic_actionable' },
      { id: 'c', labelTh: 'ขอโทษอย่างสุภาพและแนะนำให้แขกรอจนกว่าจะมีห้องว่าง', quality: 'generic_apology' },
    ],
    crmDataset: [
      { customerId: 'SIM-H011', segment: 'นักท่องเที่ยวครอบครัว', purchases: 3, ltv: 18900, churnRisk: 'สูง', dataNote: 'ชำระเงินแล้ว' },
      { customerId: 'SIM-H012', segment: 'ลูกค้าองค์กร', purchases: 14, ltv: 96500, churnRisk: 'กลาง', dataNote: 'คำเตือน: มีสองโปรไฟล์ใช้อีเมลเดียวกัน' },
    ],
  },
  {
    id: 'case_member_points_expired',
    titleTh: 'แต้มสมาชิกหมดอายุโดยไม่แจ้งเตือน',
    category: 'ธุรกิจสมาชิก',
    difficulty: 'กลาง',
    mentorType: 'crm',
    scenarioTh: 'สมาชิกจำนวนหนึ่งเสียแต้มสะสมเพราะระบบแจ้งเตือนไม่ทำงาน และเริ่มโพสต์ว่าร้านเอาเปรียบ (สถานการณ์สมมติ)',
    questionTh: 'คุณจะกู้ความไว้วางใจอย่างไร',
    options: [
      { id: 'a', labelTh: 'ชี้แจงว่าเงื่อนไขระบุวันหมดอายุไว้แล้ว', quality: 'defensive' },
      { id: 'b', labelTh: 'โพสต์ขออภัยแบบรวมๆ โดยไม่เปลี่ยนแปลงแต้ม', quality: 'generic_apology' },
      { id: 'c', labelTh: 'คืนแต้มให้ผู้ได้รับผลกระทบ แจ้งรายบุคคล อธิบายสาเหตุ และทดสอบระบบแจ้งเตือนก่อนเปิดรอบใหม่', quality: 'empathetic_actionable' },
    ],
    crmDataset: [
      { customerId: 'SIM-M101', segment: 'สมาชิกระดับทอง', purchases: 65, ltv: 41200, churnRisk: 'สูง', dataNote: 'แต้มหมดอายุ 3,200' },
      { customerId: 'SIM-M102', segment: 'สมาชิกทั่วไป', purchases: 7, ltv: 2150, churnRisk: 'กลาง', dataNote: 'คำเตือน: ไม่มีวันที่ซื้อครั้งล่าสุด' },
      { customerId: 'SIM-M103', segment: 'สมาชิกใหม่', purchases: 0, ltv: 980, churnRisk: 'ต่ำ', dataNote: 'คำเตือน: จำนวนซื้อเป็น 0 แต่มีมูลค่าสะสม' },
    ],
  },
  {
    id: 'case_online_damaged_parcel',
    titleTh: 'สินค้าออนไลน์เสียหายก่อนวันเกิด',
    category: 'ร้านค้าออนไลน์',
    difficulty: 'เริ่มต้น',
    mentorType: 'recovery',
    scenarioTh: 'ของขวัญวันเกิดมาถึงในสภาพแตกหัก ลูกค้าต้องใช้ภายในสองวัน (สถานการณ์สมมติ)',
    questionTh: 'คุณจะตอบกลับอย่างไร',
    options: [
      { id: 'a', labelTh: 'ขอโทษและยืนยันส่งชิ้นใหม่แบบด่วนวันนี้โดยไม่ต้องรอตรวจของคืน พร้อมส่งเลขติดตาม', quality: 'empathetic_actionable' },
      { id: 'b', labelTh: 'ขออภัยค่ะ กรุณารอการตรวจสอบ 7–14 วันทำการ', quality: 'generic_apology' },
      { id: 'c', labelTh: 'แจ้งว่าขนส่งเป็นผู้ทำเสียหาย ร้านไม่เกี่ยวข้อง', quality: 'defensive' },
    ],
    crmDataset: [
      { customerId: 'SIM-E201', segment: 'ซื้อตามเทศกาล', purchases: 4, ltv: 3760, churnRisk: 'สูง', dataNote: 'มีรูปสินค้าเสียหาย' },
    ],
  },
];
