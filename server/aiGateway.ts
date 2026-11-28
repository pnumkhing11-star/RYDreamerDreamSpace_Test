import { GoogleGenAI } from '@google/genai';
import { getDb, writeAuditLog } from './db';
import { getMasterControl } from './security';
import { evaluateAiExecutionPermission, type CostControlPolicy, type DataClassification } from '../src/logic/agencyRules';

export interface AiGatewayStatus {
  geminiKeyConfigured: boolean;
  externalAiDisabled: boolean;
  paidApiEnabled: boolean;
  monthlyBudgetUsd: number;
  spentUsd: number;
  freeProviders: Array<{ id: string; name: string; mode: string; note: string }>;
}

export function getAiCostPolicy(): CostControlPolicy {
  const db = getDb();
  const row = db.prepare('SELECT value FROM system_meta WHERE key = ?').get('ai_cost_policy') as
    | { value: string }
    | undefined;
  if (!row) {
    return {
      paidApiEnabled: false,
      explicitUserApprovalForPaid: false,
      monthlyBudgetUsd: 0,
      spentUsd: 0,
    };
  }
  return JSON.parse(row.value) as CostControlPolicy;
}

export function getAiGatewayStatus(): AiGatewayStatus {
  const mc = getMasterControl();
  const policy = getAiCostPolicy();
  const hasKey = Boolean((process.env.GEMINI_API_KEY || '').trim());
  return {
    geminiKeyConfigured: hasKey,
    externalAiDisabled: mc.externalAiDisabled,
    paidApiEnabled: policy.paidApiEnabled,
    monthlyBudgetUsd: policy.monthlyBudgetUsd,
    spentUsd: policy.spentUsd,
    freeProviders: [
      {
        id: 'gemini_connected',
        name: 'Gemini API (gemini-4-hydrogen)',
        mode: hasKey && !mc.externalAiDisabled ? 'Connected' : 'Standby / Key Required',
        note: 'เชื่อมต่อตรงจากเซิร์ฟเวอร์เมื่อมี GEMINI_API_KEY',
      },
      {
        id: 'manual_chatgpt_free',
        name: 'ChatGPT Free (Web Handoff)',
        mode: 'Manual Handoff',
        note: 'เตรียมชุดคำสั่งพร้อมบริบทสำหรับคัดลอกไปวางแล้วนำผลลัพธ์กลับมาตรวจ',
      },
      {
        id: 'manual_claude_free',
        name: 'Claude Free (Web Handoff)',
        mode: 'Manual Handoff',
        note: 'ส่งต่อคำสั่งด้วยตนเองโดยไม่เรียกเก็บค่า API อัตโนมัติ',
      },
      {
        id: 'local_automation',
        name: 'ระบบอัตโนมัติภายใน (Local Rules)',
        mode: 'Local Automation',
        note: 'คัดแยกงาน ตรวจความครบถ้วน และบันทึกงานโดยไม่ต้องใช้ AI ภายนอก',
      },
    ],
  };
}

export async function executeTaskViaGateway(params: {
  taskId: string;
  departmentId: string;
  promptBundle: string;
  classification: DataClassification;
  externalTransmissionApproved: boolean;
}): Promise<{
  executionMode: 'connected' | 'manual_handoff';
  status: string;
  output: string;
  message: string;
}> {
  const hasServerApiKey = Boolean((process.env.GEMINI_API_KEY || '').trim());
  const policy = getAiCostPolicy();
  const masterControl = getMasterControl();

  const permission = evaluateAiExecutionPermission({
    policy,
    masterControl,
    departmentId: params.departmentId,
    isPaidModel: false, // Free-first default uses gemini-4-hydrogen
    estimatedCostUsd: 0,
    hasServerApiKey,
    classification: params.classification,
    externalTransmissionApproved: params.externalTransmissionApproved,
  });

  const db = getDb();

  if (!permission.allowed) {
    writeAuditLog(
      db,
      'ai_gateway',
      'manual_handoff_prepared',
      params.classification,
      'handoff',
      permission.reason
    );
    return {
      executionMode: 'manual_handoff',
      status: 'Awaiting Approval',
      output: '',
      message: permission.reason,
    };
  }

  try {
    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: params.promptBundle,
      config: {
        systemInstruction:
          "คุณคือหัวหน้างานผู้ช่วยใน RYDreamer's Dream Spaces ตอบเป็นภาษาไทยที่สุภาพ ชัดเจน ปฏิบัติได้จริง และไม่สร้างข้อมูลเท็จ",
      },
    });

    const text = (response.text || '').trim();
    if (!text) {
      return {
        executionMode: 'manual_handoff',
        status: 'Blocked',
        output: '',
        message: 'AI ไม่ได้ส่งข้อความกลับมา กรุณาลองใหม่หรือใช้ Manual Handoff',
      };
    }

    writeAuditLog(
      db,
      'ai_gateway',
      'gemini_generate_content',
      params.classification,
      'connected',
      `ประมวลผลคำสั่ง ${params.taskId} ผ่าน gemini-4-hydrogen สำเร็จ`
    );

    return {
      executionMode: 'connected',
      status: 'QA Review',
      output: text,
      message: 'ประมวลผลผ่าน Gemini AI สำเร็จ และส่งเข้าสู่ขั้นตอนตรวจรับ (QA) แล้ว',
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'AI provider error';
    writeAuditLog(db, 'ai_gateway', 'gemini_error', params.classification, 'error', errMsg);
    return {
      executionMode: 'manual_handoff',
      status: 'Blocked',
      output: '',
      message: `ไม่สามารถเชื่อมต่อ Gemini AI ได้ (${errMsg}) ระบบสลับเข้าโหมดต่อเนื่องเพื่อคัดลอกคำสั่งไปใช้งานด้วยตนเอง`,
    };
  }
}
