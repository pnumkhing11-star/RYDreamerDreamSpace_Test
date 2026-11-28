export type MemoryCategory = 'canon' | 'adaptation' | 'personal' | 'relationship' | 'work_log';
export type RelationshipStructure = 'exclusive' | 'consensual_non_monogamous';

export interface CharacterMemoryRecord {
  id: string;
  characterId: string;
  category: MemoryCategory;
  content: string;
  source: string;
  provenance: string;
  approved: boolean;
  createdAt: string;
}

export interface CharacterRelationshipRecord {
  id: string;
  roleType: 'active_agent' | 'internal_agent' | 'ambient_npc' | 'fandom_npc';
  romanceable: boolean;
  relationshipStructure: RelationshipStructure;
  affection: number;
  trust: number;
  stage: 'stranger' | 'acquaintance' | 'friend' | 'crush' | 'dating' | 'committed' | 'married';
  consentWithAvatar: boolean;
  existingPartnersConsent: boolean;
}

export function canStartRomance(
  initiator: CharacterRelationshipRecord,
  targetPartnerType: 'avatar' | 'fandom_npc' | 'ambient_npc',
  avatarCurrentCommittedCount: number
): { allowed: boolean; reason?: string } {
  // Fandom NPCs never form automatic romance routes with other Fandom NPCs
  if (initiator.roleType === 'fandom_npc' && targetPartnerType !== 'avatar') {
    return {
      allowed: false,
      reason: 'ตัวละคร Fandom NPC ไม่สามารถเปิดเส้นทางความรักกับตัวละครอื่นได้ (เปิดเฉพาะเส้นทางกับ Avatar เท่านั้น)',
    };
  }
  if (!initiator.romanceable) {
    return {
      allowed: false,
      reason: 'ตัวละครนี้ถูกตั้งค่าให้ไม่เปิดรับความสัมพันธ์เชิงโรแมนติกตามบุคลิกต้นฉบับ',
    };
  }
  if (avatarCurrentCommittedCount > 0) {
    if (initiator.relationshipStructure !== 'consensual_non_monogamous' || !initiator.existingPartnersConsent) {
      return {
        allowed: false,
        reason: 'ความสัมพันธ์แบบมีคู่หลายคนต้องได้รับความยินยอมอย่างชัดเจนจากทุกฝ่ายที่เกี่ยวข้องก่อน',
      };
    }
  }
  return { allowed: true };
}

export function applyAbsenceDrift(
  record: CharacterRelationshipRecord,
  daysAbsent: number
): { nextAffection: number; missedNote: string; brokeUp: boolean } {
  // Absence NEVER causes automatic breakup, divorce, or major destructive state change
  if (daysAbsent <= 1) {
    return { nextAffection: record.affection, missedNote: '', brokeUp: false };
  }
  const gentleDrift = record.stage === 'acquaintance' ? 0 : Math.min(3, Math.floor(daysAbsent / 7));
  const nextAffection = Math.max(0, record.affection - gentleDrift);
  const missedNote =
    record.stage === 'married' || record.stage === 'dating'
      ? 'คิดถึงคุณระหว่างที่ไม่อยู่ แต่ความสัมพันธ์ยังมั่นคงเหมือนเดิม'
      : record.stage === 'friend'
        ? 'แวะมาทักทายเมื่อเห็นคุณกลับมาที่เกาะ'
        : '';
  return { nextAffection, missedNote, brokeUp: false };
}

export function proposeMemoryChange(
  characterId: string,
  category: MemoryCategory,
  content: string,
  source: string,
  provenance: string
): CharacterMemoryRecord {
  // Canon and adaptation memories are never silently overwritten; important updates await user approval
  const requiresApproval = category === 'canon' || category === 'adaptation' || category === 'relationship';
  return {
    id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    characterId,
    category,
    content: content.trim(),
    source,
    provenance,
    approved: !requiresApproval,
    createdAt: new Date().toISOString(),
  };
}
