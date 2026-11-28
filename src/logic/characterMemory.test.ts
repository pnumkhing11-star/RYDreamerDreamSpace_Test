import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canStartRomance,
  applyAbsenceDrift,
  proposeMemoryChange,
  type CharacterRelationshipRecord,
} from './characterMemory';

const sampleFandomNpc: CharacterRelationshipRecord = {
  id: 'fandom_uta',
  roleType: 'fandom_npc',
  romanceable: true,
  relationshipStructure: 'exclusive',
  affection: 60,
  trust: 70,
  stage: 'dating',
  consentWithAvatar: true,
  existingPartnersConsent: false,
};

test('fandom NPCs never form automatic romance routes with other fandom NPCs', () => {
  const blocked = canStartRomance(sampleFandomNpc, 'fandom_npc', 0);
  assert.equal(blocked.allowed, false);

  const allowedAvatar = canStartRomance(sampleFandomNpc, 'avatar', 0);
  assert.equal(allowedAvatar.allowed, true);
});

test('consensual non-monogamy requires explicit consent from existing partners', () => {
  const withoutConsent = canStartRomance(sampleFandomNpc, 'avatar', 1);
  assert.equal(withoutConsent.allowed, false);

  const withConsent = canStartRomance(
    {
      ...sampleFandomNpc,
      relationshipStructure: 'consensual_non_monogamous',
      existingPartnersConsent: true,
    },
    'avatar',
    1
  );
  assert.equal(withConsent.allowed, true);
});

test('absence never causes automatic breakup and important memories require approval', () => {
  const drift = applyAbsenceDrift(sampleFandomNpc, 30);
  assert.equal(drift.brokeUp, false);
  assert.ok(drift.missedNote.length > 0);

  const canonChange = proposeMemoryChange(
    'fandom_uta',
    'canon',
    'ปรับประวัติจากต้นฉบับ',
    'user_proposal',
    'Fandom Studio'
  );
  assert.equal(canonChange.approved, false);

  const workLog = proposeMemoryChange(
    'agent_elena',
    'work_log',
    'บันทึกงานตรวจสอบเอกสาร',
    'agency_system',
    'Task #4'
  );
  assert.equal(workLog.approved, true);
});
