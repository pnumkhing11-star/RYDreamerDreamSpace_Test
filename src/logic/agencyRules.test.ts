import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyAndRouteCommand,
  advanceQaStage,
  evaluateAiExecutionPermission,
} from './agencyRules';

test('no paid API call occurs without explicit user authorization', () => {
  const baseParams = {
    policy: {
      paidApiEnabled: false,
      explicitUserApprovalForPaid: false,
      monthlyBudgetUsd: 10,
      spentUsd: 0,
    },
    masterControl: {
      agencyHalted: false,
      haltedDepartments: [],
      haltedAgents: [],
      externalAiDisabled: false,
      exportsHalted: false,
      dbMutationsHalted: false,
      recoveryMode: false,
    },
    departmentId: 'strategy_ops',
    isPaidModel: true,
    estimatedCostUsd: 0.05,
    hasServerApiKey: true,
    classification: 'Private' as const,
    externalTransmissionApproved: true,
  };

  const blocked = evaluateAiExecutionPermission(baseParams);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.mode, 'manual_handoff');

  const authorized = evaluateAiExecutionPermission({
    ...baseParams,
    policy: { ...baseParams.policy, paidApiEnabled: true, explicitUserApprovalForPaid: true },
  });
  assert.equal(authorized.allowed, true);
  assert.equal(authorized.mode, 'connected');
});

test('confidential data cannot be transmitted externally without explicit approval', () => {
  const res = evaluateAiExecutionPermission({
    policy: { paidApiEnabled: false, explicitUserApprovalForPaid: false, monthlyBudgetUsd: 0, spentUsd: 0 },
    masterControl: {
      agencyHalted: false,
      haltedDepartments: [],
      haltedAgents: [],
      externalAiDisabled: false,
      exportsHalted: false,
      dbMutationsHalted: false,
      recoveryMode: false,
    },
    departmentId: 'security_recovery',
    isPaidModel: false,
    estimatedCostUsd: 0,
    hasServerApiKey: true,
    classification: 'Confidential',
    externalTransmissionApproved: false,
  });
  assert.equal(res.allowed, false);
  assert.equal(res.mode, 'manual_handoff');
});

test('4-layer QA never marks deliverable user-accepted automatically', () => {
  const s1 = advanceQaStage('worker_self', 'pass_worker');
  assert.equal(s1.nextStage, 'expert_review');
  assert.equal(s1.userAccepted, false);

  const s2 = advanceQaStage(s1.nextStage, 'pass_expert');
  assert.equal(s2.nextStage, 'technical_validation');
  assert.equal(s2.userAccepted, false);

  const s3 = advanceQaStage(s2.nextStage, 'pass_tech');
  assert.equal(s3.nextStage, 'user_final_review');
  assert.equal(s3.userAccepted, false);

  const s4 = advanceQaStage(s3.nextStage, 'user_accept');
  assert.equal(s4.nextStage, 'accepted');
  assert.equal(s4.userAccepted, true);
  assert.equal(s4.status, 'Completed');
});

test('complex or sensitive requests require user approval', () => {
  const sensitive = classifyAndRouteCommand('ลบไฟล์ข้อมูลลูกค้าเก่า', 'delete confidential archive records');
  assert.equal(sensitive.complexity, 'sensitive');
  assert.equal(sensitive.requiresUserApproval, true);
});
