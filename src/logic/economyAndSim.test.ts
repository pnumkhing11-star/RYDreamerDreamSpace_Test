import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateLedgerTransfer,
  evaluatePersonalTodoReward,
  simulateMarketingCampaign,
  scoreRecoveryResponse,
} from './economyAndSim';

test('fictional personal currency cannot mix with real Agency operational ledger', () => {
  const bad1 = validateLedgerTransfer('personal_coin', 'agency_resource', 100);
  assert.equal(bad1.allowed, false);

  const bad2 = validateLedgerTransfer('agency_resource', 'business_ledger', 50);
  assert.equal(bad2.allowed, false);

  const ok = validateLedgerTransfer('personal_coin', 'business_ledger', 200);
  assert.equal(ok.allowed, true);
});

test('personal to-do verification enforces art, warm-up, and writing baseline delta rules', () => {
  const warmup = evaluatePersonalTodoReward({
    title: 'สเกตช์มือ 15 นาที',
    taskType: 'art_warmup',
    estimatedMinutes: 15,
  });
  assert.equal(warmup.canClaimNow, true);
  assert.equal(warmup.verificationStatus, 'immediate');

  const artNoImg = evaluatePersonalTodoReward({
    title: 'วาดภาพตัวละครสมบูรณ์',
    taskType: 'finished_art',
    estimatedMinutes: 60,
    hasImageEvidence: false,
  });
  assert.equal(artNoImg.canClaimNow, false);

  const writingOldText = evaluatePersonalTodoReward({
    title: 'เขียนนิยาย 500 คำ',
    taskType: 'writing',
    estimatedMinutes: 30,
    baselineWords: 1200,
    currentWords: 1210,
  });
  assert.equal(writingOldText.canClaimNow, false);

  const writingNewText = evaluatePersonalTodoReward({
    title: 'เขียนนิยาย 500 คำ',
    taskType: 'writing',
    estimatedMinutes: 30,
    baselineWords: 1200,
    currentWords: 1750,
  });
  assert.equal(writingNewText.canClaimNow, true);
  assert.ok(writingNewText.expReward > 0);
});

test('marketing campaign and customer recovery scoring return honest realistic results', () => {
  const poorCampaign = simulateMarketingCampaign({
    name: 'แคมเปญไม่ตรงกลุ่ม',
    channel: 'social',
    budget: 1000,
    audienceFitScore: 15,
    messageClarityScore: 20,
    durationDays: 14,
  });
  assert.ok(poorCampaign.netProfit < 0);
  assert.ok(poorCampaign.roiPercent < 0);

  const defensive = scoreRecoveryResponse('defensive', 'ลูกค้าเข้าใจผิดเอง');
  assert.ok(defensive.score < 50);

  const empathetic = scoreRecoveryResponse('empathetic_actionable', 'ขออภัยอย่างจริงใจและจัดส่งสินค้าใหม่ทันทีพร้อมคูปองดูแล');
  assert.ok(empathetic.score >= 90);
});
