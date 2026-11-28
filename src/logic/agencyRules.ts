export type TaskStatus =
  | 'Planned'
  | 'In Development'
  | 'Implemented'
  | 'Tested'
  | 'Connected'
  | 'Simulated'
  | 'Blocked'
  | 'Awaiting Approval'
  | 'QA Review'
  | 'Completed';

export type DataClassification = 'Public' | 'Private' | 'Confidential' | 'Restricted';

export type QaStage = 'worker_self' | 'expert_review' | 'technical_validation' | 'user_final_review' | 'accepted';

export interface TaskRoutingProposal {
  complexity: 'routine' | 'complex' | 'sensitive';
  targetDepartmentIds: string[];
  requiresUserApproval: boolean;
  requiresClarification: boolean;
  clarificationReason?: string;
  proposedSteps: string[];
}

export interface CostControlPolicy {
  paidApiEnabled: boolean;
  explicitUserApprovalForPaid: boolean;
  monthlyBudgetUsd: number;
  spentUsd: number;
}

export interface MasterControlState {
  agencyHalted: boolean;
  haltedDepartments: string[];
  haltedAgents: string[];
  externalAiDisabled: boolean;
  exportsHalted: boolean;
  dbMutationsHalted: boolean;
  recoveryMode: boolean;
}

const SENSITIVE_KEYWORDS = [
  'delete',
  'drop',
  'export',
  'send email',
  'publish',
  'rollback',
  'confidential',
  'restricted',
  'ลบ',
  'ส่งออก',
  'เผยแพร่',
  'ย้อนกลับฐานข้อมูล',
  'จ่ายเงิน',
];

const DEPT_KEYWORDS: Array<{ dept: string; words: string[] }> = [
  { dept: 'research_marketing', words: ['marketing', 'campaign', 'market', 'seo', 'การตลาด', 'แคมเปญ', 'วิจัย'] },
  { dept: 'crm_analytics', words: ['crm', 'customer', 'churn', 'retention', 'ลูกค้า', 'รักษาฐาน'] },
  { dept: 'writing_publishing', words: ['write', 'article', 'story', 'blog', 'เขียน', 'บทความ', 'นิยาย'] },
  { dept: 'art_design', words: ['art', 'design', 'sprite', 'blueprint', 'วาด', 'ออกแบบ', 'ภาพ'] },
  { dept: 'data_analysis', words: ['data', 'chart', 'csv', 'metric', 'ข้อมูล', 'วิเคราะห์', 'สถิติ'] },
  { dept: 'tech_dev', words: ['code', 'api', 'bug', 'database', 'โค้ด', 'ระบบ', 'พัฒนา'] },
  { dept: 'security_recovery', words: ['security', 'audit', 'backup', 'repair', 'ความปลอดภัย', 'กู้คืน'] },
  { dept: 'finance_admin', words: ['budget', 'invoice', 'ledger', 'งบ', 'บัญชี', 'เอกสาร'] },
  { dept: 'learning_knowledge', words: ['learn', 'chinese', 'japanese', 'study', 'เรียน', 'ภาษา', 'คำศัพท์'] },
];

export function classifyAndRouteCommand(
  title: string,
  description: string,
  explicitDepartmentId?: string,
  classification: DataClassification = 'Private'
): TaskRoutingProposal {
  const combined = `${title} ${description}`.trim().toLowerCase();

  if (combined.length < 6) {
    return {
      complexity: 'routine',
      targetDepartmentIds: [explicitDepartmentId || 'personal_assistant'],
      requiresUserApproval: true,
      requiresClarification: true,
      clarificationReason: 'คำสั่งสั้นเกินไป กรุณาระบุเป้าหมายหรือผลลัพธ์ที่ต้องการเพิ่มเติม',
      proposedSteps: ['รอผู้ใช้ชี้แจงรายละเอียดคำสั่งก่อนมอบหมายงาน'],
    };
  }

  if (explicitDepartmentId) {
    const isSensitive =
      classification === 'Confidential' ||
      classification === 'Restricted' ||
      SENSITIVE_KEYWORDS.some((kw) => combined.includes(kw));
    return {
      complexity: isSensitive ? 'sensitive' : 'routine',
      targetDepartmentIds: [explicitDepartmentId],
      requiresUserApproval: isSensitive,
      requiresClarification: false,
      proposedSteps: [
        `ส่งตรงไปยังแผนก ${explicitDepartmentId}`,
        isSensitive ? 'รออนุมัติสิทธิ์ข้อมูลสำคัญก่อนดำเนินการ' : 'ดำเนินการและส่งตรวจคุณภาพ (QA)',
      ],
    };
  }

  const matchedDepts = DEPT_KEYWORDS.filter((d) => d.words.some((w) => combined.includes(w))).map((d) => d.dept);
  const targets = matchedDepts.length > 0 ? matchedDepts : ['strategy_ops'];
  const isSensitive =
    classification === 'Confidential' ||
    classification === 'Restricted' ||
    SENSITIVE_KEYWORDS.some((kw) => combined.includes(kw));
  const isComplex = targets.length > 1 || combined.length > 140;

  return {
    complexity: isSensitive ? 'sensitive' : isComplex ? 'complex' : 'routine',
    targetDepartmentIds: targets,
    requiresUserApproval: isSensitive || isComplex,
    requiresClarification: false,
    proposedSteps: [
      `สภาผู้เชี่ยวชาญคัดแยกงานไปยัง ${targets.join(', ')}`,
      isSensitive
        ? 'ตรวจสอบขอบเขตสิทธิ์ข้อมูลและรออนุมัติจากผู้ใช้'
        : isComplex
          ? 'เสนอแผนงานข้ามแผนกให้ผู้ใช้อนุมัติ'
          : 'ดำเนินการตามแผนกที่รับผิดชอบและเข้าสู่การตรวจรับ',
    ],
  };
}

export function advanceQaStage(
  currentStage: QaStage,
  action: 'pass_worker' | 'pass_expert' | 'pass_tech' | 'user_accept' | 'request_revision'
): { nextStage: QaStage; userAccepted: boolean; status: TaskStatus } {
  if (action === 'request_revision') {
    return { nextStage: 'worker_self', userAccepted: false, status: 'In Development' };
  }
  if (currentStage === 'worker_self' && action === 'pass_worker') {
    return { nextStage: 'expert_review', userAccepted: false, status: 'QA Review' };
  }
  if (currentStage === 'expert_review' && action === 'pass_expert') {
    return { nextStage: 'technical_validation', userAccepted: false, status: 'QA Review' };
  }
  if (currentStage === 'technical_validation' && action === 'pass_tech') {
    return { nextStage: 'user_final_review', userAccepted: false, status: 'QA Review' };
  }
  // Only explicit user action can mark userAccepted = true
  if (currentStage === 'user_final_review' && action === 'user_accept') {
    return { nextStage: 'accepted', userAccepted: true, status: 'Completed' };
  }
  return { nextStage: currentStage, userAccepted: false, status: 'QA Review' };
}

export function evaluateAiExecutionPermission(params: {
  policy: CostControlPolicy;
  masterControl: MasterControlState;
  departmentId: string;
  agentId?: string;
  isPaidModel: boolean;
  estimatedCostUsd: number;
  hasServerApiKey: boolean;
  classification: DataClassification;
  externalTransmissionApproved: boolean;
}): { allowed: boolean; mode: 'connected' | 'manual_handoff'; reason: string } {
  const {
    policy,
    masterControl,
    departmentId,
    agentId,
    isPaidModel,
    estimatedCostUsd,
    hasServerApiKey,
    classification,
    externalTransmissionApproved,
  } = params;

  if (masterControl.agencyHalted || masterControl.recoveryMode) {
    return { allowed: false, mode: 'manual_handoff', reason: 'เอเจนซีถูกหยุดชั่วคราวหรืออยู่ในโหมดกู้คืน' };
  }
  if (masterControl.haltedDepartments.includes(departmentId)) {
    return { allowed: false, mode: 'manual_handoff', reason: `แผนก ${departmentId} ถูกระงับชั่วคราว` };
  }
  if (agentId && masterControl.haltedAgents.includes(agentId)) {
    return { allowed: false, mode: 'manual_handoff', reason: `เอเจนต์ ${agentId} ถูกระงับชั่วคราว` };
  }
  if (masterControl.externalAiDisabled) {
    return { allowed: false, mode: 'manual_handoff', reason: 'ปิดการเชื่อมต่อ AI ภายนอกชั่วคราว (ใช้ Manual Handoff)' };
  }
  if ((classification === 'Confidential' || classification === 'Restricted') && !externalTransmissionApproved) {
    return {
      allowed: false,
      mode: 'manual_handoff',
      reason: 'ข้อมูลระดับ Confidential/Restricted ต้องได้รับอนุญาตส่งออกก่อนจึงจะส่งไปยัง API ภายนอกได้',
    };
  }
  if (isPaidModel) {
    if (!policy.paidApiEnabled || !policy.explicitUserApprovalForPaid) {
      return {
        allowed: false,
        mode: 'manual_handoff',
        reason: 'ระบบตั้งค่าเริ่มต้นไม่ใช้ API แบบมีค่าใช้จ่าย หากต้องการใช้ต้องได้รับอนุมัติจากผู้ใช้ก่อน',
      };
    }
    if (policy.spentUsd + estimatedCostUsd > policy.monthlyBudgetUsd) {
      return {
        allowed: false,
        mode: 'manual_handoff',
        reason: 'เกินงบประมาณที่กำหนดไว้ ระบบสลับไปโหมดส่งต่อข้อความด้วยตนเอง',
      };
    }
  }
  if (!hasServerApiKey) {
    return {
      allowed: false,
      mode: 'manual_handoff',
      reason: 'ยังไม่ได้ตั้งค่า GEMINI_API_KEY ในระบบ จึงเตรียมชุดคำสั่งสำหรับคัดลอกไปใช้กับบริการ AI ฟรีให้แทน',
    };
  }
  return { allowed: true, mode: 'connected', reason: 'พร้อมประมวลผลผ่าน AI Gateway ที่เชื่อมต่อจริง' };
}
