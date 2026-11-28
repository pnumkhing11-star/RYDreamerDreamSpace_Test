export type UILanguage = 'th' | 'en' | 'zh' | 'ja';

export const TRANSLATIONS: Record<
  UILanguage,
  {
    appTitle: string;
    subtitle: string;
    enterWorld: string;
    freeExploreMode: string;
    avatarMode: string;
    agencyButton: string;
    charactersButton: string;
    lifestyleButton: string;
    businessButton: string;
    backupButton: string;
    fastTravel: string;
    boardWhale: string;
    realTag: string;
    simTag: string;
    bangkokTimeLabel: string;
    worldTimeLabel: string;
    pauseWorld: string;
    playWorld: string;
    companionCall: string;
    takePhoto: string;
    languageLabel: string;
    controlsHint: string;
  }
> = {
  th: {
    appTitle: "RYDreamer's Dream Spaces",
    subtitle: 'โลกหมู่เกาะลอยฟ้า เอเจนซี AI ส่วนตัว และจำลองชีวิต',
    enterWorld: 'เข้าสู่หมู่เกาะแห่งความฝัน',
    freeExploreMode: 'สำรวจอิสระ',
    avatarMode: 'โหมดบังคับตัวละคร',
    agencyButton: 'เอเจนซี AI',
    charactersButton: 'ตัวละคร & Fandom',
    lifestyleButton: 'บ้าน กิจวัตร & มินิเกม',
    businessButton: 'ฝึกการตลาด & CRM',
    backupButton: 'สำรองข้อมูล',
    fastTravel: 'วาร์ปไปเกาะ',
    boardWhale: 'ขึ้นวาฬลอยฟ้า',
    realTag: 'ระบบจริง',
    simTag: 'จำลองโลก',
    bangkokTimeLabel: 'เวลาจริง (UTC+7)',
    worldTimeLabel: 'เวลาโลก',
    pauseWorld: 'หยุดเวลาโลก',
    playWorld: 'เดินเวลาโลก',
    companionCall: 'เรียกคู่หูเวทมนตร์',
    takePhoto: 'ถ่ายภาพความทรงจำ',
    languageLabel: 'ภาษา',
    controlsHint: 'WASD / ลูกศร เดิน · ลากเมาส์เลื่อนแผนที่ · ซูมด้วยลูกกลิ้ง · คลิกอาคารเพื่อเปิดระบบ',
  },
  en: {
    appTitle: "RYDreamer's Dream Spaces",
    subtitle: 'Living Fantasy Archipelago, Personal AI Agency & Life Sim',
    enterWorld: 'Enter Dream Spaces',
    freeExploreMode: 'Free Explore',
    avatarMode: 'Avatar Mode',
    agencyButton: 'AI Agency',
    charactersButton: 'Characters & Fandom',
    lifestyleButton: 'Home & Life RPG',
    businessButton: 'Marketing & CRM Sim',
    backupButton: 'Save & Backup',
    fastTravel: 'Fast Travel',
    boardWhale: 'Ride Sky Whale',
    realTag: 'Real Ops',
    simTag: 'Simulated',
    bangkokTimeLabel: 'Bangkok (UTC+7)',
    worldTimeLabel: 'World Clock',
    pauseWorld: 'Pause World',
    playWorld: 'Resume World',
    companionCall: 'Summon Companion',
    takePhoto: 'Photo Mode',
    languageLabel: 'Language',
    controlsHint: 'WASD / Arrows Move · Drag Pan · Wheel Zoom · Click Buildings to Interact',
  },
  zh: {
    appTitle: "RYDreamer's Dream Spaces",
    subtitle: '浮空群岛幻想世界、个人AI代理与生活模拟平台',
    enterWorld: '进入梦幻群岛',
    freeExploreMode: '自由探索',
    avatarMode: '角色移动模式',
    agencyButton: 'AI 代理中心',
    charactersButton: '角色与同人NPC',
    lifestyleButton: '家园与日常RPG',
    businessButton: '营销与CRM实训',
    backupButton: '存档与备份',
    fastTravel: '快速传送',
    boardWhale: '乘坐飞天鲸',
    realTag: '真实系统',
    simTag: '模拟世界',
    bangkokTimeLabel: '曼谷时间 (UTC+7)',
    worldTimeLabel: '世界时钟',
    pauseWorld: '暂停世界',
    playWorld: '恢复世界',
    companionCall: '召唤魔法伙伴',
    takePhoto: '摄影留念',
    languageLabel: '语言',
    controlsHint: 'WASD / 方向键移动 · 拖拽平移 · 滚轮缩放 · 点击建筑开启功能',
  },
  ja: {
    appTitle: "RYDreamer's Dream Spaces",
    subtitle: '浮遊諸島ファンタジー・個人AIエージェンシー＆生活シム',
    enterWorld: '夢の諸島へ入る',
    freeExploreMode: '自由探索',
    avatarMode: 'アバター操作',
    agencyButton: 'AIエージェンシー',
    charactersButton: 'キャラ & Fandom',
    lifestyleButton: '自宅・日課・ミニゲーム',
    businessButton: 'マーケ & CRM研修',
    backupButton: 'セーブ & バックアップ',
    fastTravel: 'ファストトラベル',
    boardWhale: '空飛ぶクジラに乗る',
    realTag: '実運用',
    simTag: 'シミュレーション',
    bangkokTimeLabel: 'バンコク (UTC+7)',
    worldTimeLabel: '世界時計',
    pauseWorld: '時間停止',
    playWorld: '時間再開',
    companionCall: '魔法の相棒を呼ぶ',
    takePhoto: '写真撮影',
    languageLabel: '言語',
    controlsHint: 'WASD / 矢印キー移動 · ドラッグ移動 · ホイール拡大縮小 · 建物クリックで開く',
  },
};

export const HELP_TIPS_TH: Record<string, { title: string; meaning: string; required: string; impact: string; defaultNote: string }> = {
  hybrid_clock: {
    title: 'นาฬิกาโลกแบบผสม (Hybrid World Clock)',
    meaning: 'ปรับความเร็วหรือหยุดเวลาของทิวทัศน์ กลางวัน-กลางคืน และสภาพอากาศในโลกแฟนตาซี',
    required: 'ไม่บังคับปรับ',
    impact: 'ไม่มีผลกระทบต่อกำหนดส่งงานจริงของ AI Agency หรือวันเวลาจริงของระบบ',
    defaultNote: 'ใช้ค่าเริ่มต้น 1x ได้เลย',
  },
  free_first_ai: {
    title: 'ระบบ AI แบบประหยัด (Free-First Gateway)',
    meaning: 'ระบบจะไม่เรียกใช้ API แบบเสียเงินโดยอัตโนมัติ หากไม่มีคีย์หรือปิดโหมดเชื่อมต่อไว้ ระบบจะสร้างชุดคำสั่งให้คัดลอกไปวางใน AI ฟรีแทน',
    required: 'ตั้งค่าปลอดภัยไว้ให้แล้ว',
    impact: 'ป้องกันค่าใช้จ่ายที่ไม่คาดคิด 100%',
    defaultNote: 'แนะนำให้คงค่าเริ่มต้นนี้ไว้',
  },
  master_control: {
    title: 'ศูนย์ควบคุมหลักฉุกเฉิน (Master Control)',
    meaning: 'สวิตช์หยุดการทำงานของเอเจนซี ปิดการเชื่อมต่อภายนอก หรือระงับการแก้ไขฐานข้อมูลชั่วคราว',
    required: 'ใช้เมื่อต้องการควบคุมความปลอดภัย',
    impact: 'หยุดงานอัตโนมัติและการส่งออกข้อมูลทันทีเมื่อเปิดใช้งาน',
    defaultNote: 'ปกติปิดโหมดหยุดฉุกเฉินไว้',
  },
  fandom_separation: {
    title: 'การแยกชั้นความทรงจำ (Canon / Adaptation / In-World)',
    meaning: 'แยกข้อมูลต้นฉบับของตัวละคร (Canon) ออกจากบทบาทที่ปรับเข้ากับโลกสหพันธ์ (Adaptation) และความทรงจำใหม่ที่เกิดขึ้นจริง',
    required: 'ระบบบังคับแยกอัตโนมัติ',
    impact: 'ป้องกันไม่ให้ประวัติต้นฉบับถูกเขียนทับโดยไม่ตั้งใจ',
    defaultNote: 'การแก้ความทรงจำสำคัญต้องรอคุณกดอนุมัติ',
  },
  chance_toggle: {
    title: 'มินิเกมเสี่ยงทาย (ใช้เหรียญสมมติเท่านั้น)',
    meaning: 'จำกัดวงเงินเดิมพันและใช้เฉพาะเหรียญสมมติในเกม ไม่มีมูลค่าเงินจริง คุณสามารถปิดหมวดนี้ถาวรได้',
    required: 'เลือกเปิดหรือปิดได้ตามต้องการ',
    impact: 'ไม่เชื่อมกับบัญชีธนาคารหรือเงินจริงทุกกรณี',
    defaultNote: 'เปิดเล่นเพื่อความเพลิดเพลินหรือปิดได้ทันที',
  },
};
