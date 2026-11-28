export type LedgerType =
  | 'personal_coin'
  | 'agency_resource'
  | 'federation_treasury'
  | 'npc_wallet'
  | 'business_ledger';

export type PersonalTaskType = 'ordinary' | 'art_warmup' | 'finished_art' | 'writing';

export interface PersonalTodoInput {
  title: string;
  taskType: PersonalTaskType;
  estimatedMinutes: number;
  hasImageEvidence?: boolean;
  baselineWords?: number;
  currentWords?: number;
}

export interface CampaignInput {
  name: string;
  channel: 'social' | 'search' | 'community_event' | 'email_loyalty';
  budget: number;
  audienceFitScore: number; // 1..100
  messageClarityScore: number; // 1..100
  durationDays: number;
}

export interface CampaignResult {
  grossRevenue: number;
  campaignCost: number;
  operationalCost: number;
  netProfit: number;
  roiPercent: number;
  estimatedConversions: number;
  retentionDeltaPercent: number;
}

export function validateLedgerTransfer(
  fromLedger: LedgerType,
  toLedger: LedgerType,
  amount: number
): { allowed: boolean; reason?: string } {
  if (amount <= 0 || !Number.isFinite(amount)) {
    return { allowed: false, reason: 'จำนวนเงินต้องมากกว่า 0' };
  }
  // Strict isolation: fictional world currency NEVER mixes with Agency operational resource ledger
  if (
    (fromLedger === 'agency_resource' && toLedger !== 'agency_resource') ||
    (toLedger === 'agency_resource' && fromLedger !== 'agency_resource')
  ) {
    return {
      allowed: false,
      reason: 'ห้ามโอนหรือปะปนเงินสมมติในเกมกับทรัพยากรปฏิบัติการจริงของ AI Agency',
    };
  }
  return { allowed: true };
}

export function evaluatePersonalTodoReward(input: PersonalTodoInput): {
  expReward: number;
  coinReward: number;
  canClaimNow: boolean;
  verificationStatus: 'immediate' | 'verified' | 'needs_evidence';
  note: string;
} {
  const mins = Math.max(5, Math.min(240, input.estimatedMinutes || 20));
  const baseExp = Math.round(mins * 1.5);
  const baseCoin = Math.round(mins * 2);

  if (input.taskType === 'art_warmup') {
    return {
      expReward: Math.max(15, Math.round(baseExp * 0.8)),
      coinReward: Math.max(20, Math.round(baseCoin * 0.8)),
      canClaimNow: true,
      verificationStatus: 'immediate',
      note: 'วอร์มอัปศิลปะรับรางวัลทันทีโดยไม่ต้องแนบหลักฐาน',
    };
  }

  if (input.taskType === 'finished_art') {
    if (!input.hasImageEvidence) {
      return {
        expReward: baseExp * 2,
        coinReward: baseCoin * 2,
        canClaimNow: false,
        verificationStatus: 'needs_evidence',
        note: 'งานวาดฉบับสมบูรณ์ต้องอัปโหลดภาพหลักฐานก่อนรับรางวัล',
      };
    }
    return {
      expReward: baseExp * 2,
      coinReward: baseCoin * 2,
      canClaimNow: true,
      verificationStatus: 'verified',
      note: 'ตรวจสอบหลักฐานภาพวาดเรียบร้อยแล้ว',
    };
  }

  if (input.taskType === 'writing') {
    const baseline = Math.max(0, input.baselineWords ?? 0);
    const current = Math.max(0, input.currentWords ?? 0);
    const netNewWords = Math.max(0, current - baseline);
    if (netNewWords < 50) {
      return {
        expReward: 0,
        coinReward: 0,
        canClaimNow: false,
        verificationStatus: 'needs_evidence',
        note: `นับเฉพาะคำที่เขียนใหม่จากฐานเดิม (${baseline} คำ) ต้องเพิ่มอย่างน้อย 50 คำ (ปัจจุบัน +${netNewWords} คำ)`,
      };
    }
    const wordExp = Math.min(300, Math.round(netNewWords * 0.25));
    const wordCoin = Math.min(500, Math.round(netNewWords * 0.4));
    return {
      expReward: wordExp,
      coinReward: wordCoin,
      canClaimNow: true,
      verificationStatus: 'verified',
      note: `ตรวจนับส่วนต่างคำใหม่ +${netNewWords} คำสำเร็จ (ไม่นับข้อความเดิมซ้ำ)`,
    };
  }

  // Ordinary task: manual completion allowed
  return {
    expReward: baseExp,
    coinReward: baseCoin,
    canClaimNow: true,
    verificationStatus: 'verified',
    note: 'ภารกิจทั่วไปยืนยันความสำเร็จด้วยตนเองได้ทันที',
  };
}

export function simulateMarketingCampaign(input: CampaignInput): CampaignResult {
  const budget = Math.max(100, input.budget);
  const fit = Math.max(10, Math.min(100, input.audienceFitScore));
  const clarity = Math.max(10, Math.min(100, input.messageClarityScore));
  const channelMultiplier: Record<CampaignInput['channel'], number> = {
    social: 1.25,
    search: 1.35,
    community_event: 1.15,
    email_loyalty: 1.45,
  };

  const qualityFactor = ((fit * 0.55 + clarity * 0.45) / 100) * channelMultiplier[input.channel];
  const grossRevenue = Math.round(budget * (0.65 + qualityFactor * 1.15));
  const operationalCost = Math.round(budget * 0.22 + input.durationDays * 35);
  const totalCost = budget + operationalCost;
  const netProfit = grossRevenue - totalCost;
  const roiPercent = Number((((grossRevenue - totalCost) / totalCost) * 100).toFixed(1));
  const estimatedConversions = Math.max(1, Math.round(grossRevenue / 180));
  const retentionDeltaPercent = Number(
    (input.channel === 'email_loyalty' ? qualityFactor * 6.5 : qualityFactor * 3.2 - 1.5).toFixed(1)
  );

  return {
    grossRevenue,
    campaignCost: budget,
    operationalCost,
    netProfit,
    roiPercent,
    estimatedConversions,
    retentionDeltaPercent,
  };
}

export function scoreRecoveryResponse(
  selectedOptionQuality: 'empathetic_actionable' | 'defensive' | 'generic_apology',
  freeTextExplanation: string
): {
  score: number;
  mentorFeedback: string;
  customerOutcome: string;
} {
  const hasDetail = freeTextExplanation.trim().length >= 20;
  if (selectedOptionQuality === 'defensive') {
    return {
      score: hasDetail ? 35 : 20,
      mentorFeedback:
        'ลูกค้ารู้สึกว่าถูกปฏิเสธความรับผิดชอบครับ ลองรับฟังความรู้สึกของลูกค้าก่อน แล้วเสนอแนวทางแก้ไขที่เป็นรูปธรรมควบคู่กันดูนะครับ',
      customerOutcome: 'ลูกค้าไม่พอใจและมีแนวโน้มเลิกใช้บริการสูง (High Churn Risk)',
    };
  }
  if (selectedOptionQuality === 'generic_apology') {
    return {
      score: hasDetail ? 68 : 55,
      mentorFeedback:
        'คำขอโทษสุภาพดีแล้วครับ แต่ยังขาดมาตรการชดเชยหรือการป้องกันไม่ให้เกิดซ้ำที่ชัดเจน ลูกค้าอาจยังลังเลที่จะกลับมา',
      customerOutcome: 'ความไม่พอใจลดลงบางส่วน แต่ต้องติดตามผลใกล้ชิด',
    };
  }
  return {
    score: hasDetail ? 94 : 84,
    mentorFeedback: hasDetail
      ? 'ยอดเยี่ยมมากครับ! คุณรับฟังอย่างเข้าใจ ยอมรับผิดอย่างจริงใจ และออกแบบทางออกเฉพาะกรณีที่ช่วยพลิกความเชื่อมั่นกลับมาได้'
      : 'ดีมากครับ การรับฟังและเสนอทางออกชัดเจนช่วยกู้ความไว้วางใจได้ ถ้าเพิ่มรายละเอียดการติดตามผลจะสมบูรณ์ยิ่งขึ้นครับ',
    customerOutcome: 'ลูกค้าพึงพอใจกับการดูแลและกลับมาซื้อซ้ำ (Recovered & Retained)',
  };
}
