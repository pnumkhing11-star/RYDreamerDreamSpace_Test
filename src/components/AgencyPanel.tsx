import { apiFetch } from '../api';
import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  ClipboardCopy,
  FileText,
  Play,
  Send,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import type { DataClassification } from '../logic/agencyRules';
import type { BootstrapPayload } from '../types/app';
import { HelpTooltip } from './HelpTooltip';

interface AgencyPanelProps {
  data: BootstrapPayload;
  initialTab?: string;
  authToken: string | null;
  onRequireAuth: () => void;
  onRefresh: () => Promise<void>;
  onClose: () => void;
}

type AgencyTab = 'command' | 'dispatch' | 'receiving' | 'archive' | 'departments' | 'observatory';

export const AgencyPanel: React.FC<AgencyPanelProps> = ({
  data,
  initialTab,
  authToken,
  onRequireAuth,
  onRefresh,
  onClose,
}) => {
  const [tab, setTab] = useState<AgencyTab>(
    initialTab === 'dispatch' ||
      initialTab === 'receiving' ||
      initialTab === 'archive' ||
      initialTab === 'observatory'
      ? initialTab
      : 'command'
  );
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [classification, setClassification] = useState<DataClassification>('Private');
  const [realDeadline, setRealDeadline] = useState('2026-12-07T18:00');
  const [statusMessage, setStatusMessage] = useState('');
  const [busy, setBusy] = useState(false);

  // Manual Handoff import state
  const [handoffTextByTask, setHandoffTextByTask] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Archive upload state
  const [fileName, setFileName] = useState('');
  const [fileContent, setFileContent] = useState('');
  const [fileClassification, setFileClassification] = useState<DataClassification>('Private');

  // Observatory health state
  const [health, setHealth] = useState<{
    ok: boolean;
    dbIntegrity: string;
    dbExplanationTh: string;
    verifiedBackups: number;
    timestampBangkok: string;
  } | null>(null);

  useEffect(() => {
    if (tab === 'observatory') {
      apiFetch('/api/health')
        .then((r) => r.json())
        .then((d) => setHealth(d))
        .catch(() => {});
    }
  }, [tab]);

  const authHeaders = (): Record<string, string> => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) h.Authorization = `Bearer ${authToken}`;
    return h;
  };

  const handleSubmitCommand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) {
      onRequireAuth();
      return;
    }
    setBusy(true);
    setStatusMessage('');
    try {
      const res = await apiFetch('/api/agency/tasks', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          title,
          description,
          explicitDepartmentId: departmentId || undefined,
          classification,
          realDeadline: `${realDeadline}:00+07:00`,
        }),
      });
      const json = (await res.json()) as { error?: string; id?: string };
      if (!res.ok) {
        setStatusMessage(json.error || 'ไม่สามารถส่งคำสั่งได้');
      } else {
        setTitle('');
        setDescription('');
        setStatusMessage('ส่งคำสั่งเข้าสู่ระบบฐานข้อมูลจริงแล้ว (ภาพนกพิราบสื่อสารเป็นเพียงแอนิเมชันประกอบ) กำลังเปิดห้องคัดแยกงาน');
        await onRefresh();
        setTab('dispatch');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleExecuteTask = async (taskId: string, cls: DataClassification) => {
    if (!authToken) {
      onRequireAuth();
      return;
    }
    // Ask before anything can leave this machine. Cancelling still prepares a manual handoff.
    const canSendExternally = data.aiGateway.geminiKeyConfigured && !data.aiGateway.externalAiDisabled;
    const approved =
      canSendExternally &&
      window.confirm(
        `ส่งงานนี้ (ระดับข้อมูล ${cls}) ไปยัง Gemini API หรือไม่?\n\nข้อมูลจะออกจากเครื่องของคุณ และอาจมีค่าใช้จ่ายตามบัญชี Google ของคุณ\nกด "ยกเลิก" เพื่อใช้วิธีคัดลอกคำสั่งเองแทน`
      );
    setBusy(true);
    setStatusMessage('');
    try {
      const res = await apiFetch(`/api/agency/tasks/${taskId}/execute`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          externalTransmissionApproved: approved,
        }),
      });
      const json = (await res.json()) as { message?: string; error?: string };
      setStatusMessage(json.message || json.error || 'อัปเดตสถานะงานแล้ว');
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const handleImportManual = async (taskId: string) => {
    if (!authToken) {
      onRequireAuth();
      return;
    }
    const text = handoffTextByTask[taskId] || '';
    if (!text.trim()) return;
    setBusy(true);
    try {
      const res = await apiFetch(`/api/agency/tasks/${taskId}/import-result`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ resultText: text }),
      });
      if (res.ok) {
        setStatusMessage('นำเข้าผลลัพธ์จาก AI ภายนอกเรียบร้อย ส่งต่อเข้าหอรับมอบงาน (QA)');
        await onRefresh();
        setTab('receiving');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleQaAction = async (
    taskId: string,
    action: 'pass_worker' | 'pass_expert' | 'pass_tech' | 'user_accept' | 'request_revision'
  ) => {
    if (!authToken) {
      onRequireAuth();
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch(`/api/agency/tasks/${taskId}/qa`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        setStatusMessage(action === 'user_accept' ? 'คุณรับรองส่งมอบงานสมบูรณ์แล้ว' : 'อัปเดตขั้นตอนตรวจคุณภาพเรียบร้อย');
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveArchive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) {
      onRequireAuth();
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch('/api/agency/archive', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          name: fileName,
          category: 'User Document',
          classification: fileClassification,
          contentText: fileContent,
        }),
      });
      const json = (await res.json()) as { version?: number; error?: string };
      if (res.ok) {
        setFileName('');
        setFileContent('');
        setStatusMessage(`บันทึกไฟล์เวอร์ชัน v${json.version} ลงหอจดหมายเหตุกลางแล้ว (ไม่เขียนทับต้นฉบับเดิม)`);
        await onRefresh();
      } else {
        setStatusMessage(json.error || 'บันทึกไฟล์ไม่สำเร็จ');
      }
    } finally {
      setBusy(false);
    }
  };

  const toggleMasterFlag = async (key: keyof typeof data.masterControl) => {
    if (!authToken) {
      onRequireAuth();
      return;
    }
    const nextVal = !data.masterControl[key];
    const res = await apiFetch('/api/security/master-control', {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ [key]: nextVal }),
    });
    if (res.ok) {
      await onRefresh();
    }
  };

  const handleLocalFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const text = await file.text();
    setFileContent(text.slice(0, 50000));
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-3 md:p-6" role="dialog" aria-modal="true" aria-label="AI Agency Workspace">
      <div className="flex h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-stone-300 bg-[#faf6ee] text-stone-900 shadow-2xl">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-300 bg-[#f2eadb] px-5 py-3.5">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-amber-900">
              <span>ระบบปฏิบัติการจริง (Real Operational Agency)</span>
              <span aria-hidden="true">·</span>
              <span>แยกขาดจากระบบเงินจำลอง</span>
            </div>
            <h2 className="font-display text-xl font-bold text-stone-900">
              นครปราสาทเอเธเรียน · ศูนย์บัญชาการ AI Agency
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {!authToken && (
              <button
                type="button"
                onClick={onRequireAuth}
                className="rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 cursor-pointer"
              >
                ปลดล็อกรหัสผ่านผู้ดูแล
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่างเอเจนซี"
              className="rounded-lg border border-stone-300 bg-white p-2 text-stone-700 hover:bg-stone-100 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Sub-Navigation Tabs */}
        <nav className="flex items-center gap-1 overflow-x-auto border-b border-stone-300 bg-[#f7f1e5] px-5 py-2" aria-label="ส่วนงานเอเจนซี">
          {(
            [
              ['command', 'หอบัญชาการ'],
              ['dispatch', `ห้องคัดแยก & AI (${data.tasks.length})`],
              ['receiving', 'หอรับมอบงาน (QA)'],
              ['archive', `หอจดหมายเหตุ (${data.archiveFiles.length})`],
              ['departments', '14 แผนก'],
              ['observatory', 'ศูนย์ควบคุม & สังเกตการณ์'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === id
                  ? 'bg-stone-900 text-[#faf6ee]'
                  : 'text-stone-700 hover:bg-stone-200/70'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {statusMessage && (
          <div role="status" className="border-b border-amber-200 bg-amber-50 px-5 py-2 text-xs font-medium text-amber-950">
            {statusMessage}
          </div>
        )}

        {/* Main Workspace Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'command' && (
            <div className="grid gap-6 md:grid-cols-5">
              <form onSubmit={handleSubmitCommand} className="md:col-span-3 space-y-4 rounded-xl border border-stone-300 bg-white p-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold">สั่งงานใหม่ในหอบัญชาการ (Command Hall)</h3>
                  <HelpTooltip tipKey="free_first_ai" />
                </div>

                <div>
                  <label htmlFor="cmd-title" className="block text-xs font-semibold text-stone-700 mb-1">
                    หัวข้อคำสั่งงาน
                  </label>
                  <input
                    id="cmd-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="เช่น วิเคราะห์แผนคอนเทนต์ร้านกาแฟ 7 วัน"
                    required
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="cmd-desc" className="block text-xs font-semibold text-stone-700 mb-1">
                    รายละเอียดและผลลัพธ์ที่ต้องการ
                  </label>
                  <textarea
                    id="cmd-desc"
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="ระบุกลุ่มเป้าหมาย ข้อจำกัด หรือรูปแบบไฟล์ที่ต้องการ"
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-700 focus:outline-none"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="cmd-dept" className="block text-xs font-semibold text-stone-700 mb-1">
                      แผนกปลายทาง
                    </label>
                    <select
                      id="cmd-dept"
                      value={departmentId}
                      onChange={(e) => setDepartmentId(e.target.value)}
                      className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-2 text-xs"
                    >
                      <option value="">ให้สภาผู้เชี่ยวชาญคัดแยกอัตโนมัติ</option>
                      {data.departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name_th}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="cmd-class" className="block text-xs font-semibold text-stone-700 mb-1">
                      ระดับชั้นข้อมูล
                    </label>
                    <select
                      id="cmd-class"
                      value={classification}
                      onChange={(e) => setClassification(e.target.value as DataClassification)}
                      className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-2 text-xs"
                    >
                      <option value="Public">Public (ทั่วไป)</option>
                      <option value="Private">Private (ส่วนตัว)</option>
                      <option value="Confidential">Confidential (ความลับ)</option>
                      <option value="Restricted">Restricted (จำกัดสิทธิ์)</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="cmd-deadline" className="block text-xs font-semibold text-stone-700 mb-1">
                      กำหนดส่งจริง (UTC+7)
                    </label>
                    <input
                      id="cmd-deadline"
                      type="datetime-local"
                      value={realDeadline}
                      onChange={(e) => setRealDeadline(e.target.value)}
                      className="w-full rounded-lg border border-stone-300 px-2.5 py-2 text-xs tabular-nums"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-semibold text-[#faf6ee] hover:bg-stone-800 disabled:opacity-50 cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                  <span>ส่งคำสั่งไปยังห้องคัดแยกงาน</span>
                </button>
              </form>

              <aside className="md:col-span-2 space-y-4 rounded-xl border border-stone-300 bg-[#f4eee2] p-5">
                <h3 className="text-sm font-semibold text-stone-900">สถานะ AI Gateway แบบประหยัด (Free-First)</h3>
                <p className="text-xs text-stone-700 leading-relaxed">
                  ระบบไม่เรียกใช้ API แบบเสียเงินโดยอัตโนมัติ (งบประมาณเริ่มต้น 0 USD)
                </p>
                <div className="divide-y divide-stone-300 border-t border-b border-stone-300">
                  {data.aiGateway.freeProviders.map((p) => (
                    <div key={p.id} className="py-2.5 text-xs">
                      <div className="flex items-center justify-between font-semibold text-stone-900">
                        <span>{p.name}</span>
                        <span className="text-amber-800">{p.mode}</span>
                      </div>
                      <p className="mt-0.5 text-stone-600">{p.note}</p>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-stone-600">
                  หมายเหตุ: การหยุดเวลาโลกในแผนที่ 2.5D ไม่มีผลต่อกำหนดส่งงานจริง (Real Deadline) ในตารางนี้
                </p>
              </aside>
            </div>
          )}

          {tab === 'dispatch' && (
            <div className="space-y-4">
              {data.tasks.map((task) => (
                <article key={task.id} className="rounded-xl border border-stone-300 bg-white p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600">
                        <span className="font-semibold text-stone-900">{task.status}</span>
                        <span aria-hidden="true">·</span>
                        <span>แผนก {task.department_id}</span>
                        <span aria-hidden="true">·</span>
                        <span>ชั้นข้อมูล {task.classification}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">กำหนดส่ง {task.real_deadline.slice(0, 16).replace('T', ' ')}</span>
                      </div>
                      <h4 className="mt-1 text-base font-semibold text-stone-900">{task.title}</h4>
                      {task.description && <p className="mt-1 text-sm text-stone-700">{task.description}</p>}
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleExecuteTask(task.id, task.classification)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-800 cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>
                        {data.aiGateway.geminiKeyConfigured && !data.masterControl.externalAiDisabled
                          ? 'รันผ่าน AI Gateway'
                          : 'เตรียมชุดคำสั่ง Manual Handoff'}
                      </span>
                    </button>
                  </div>

                  {/* Prompt Handoff Box */}
                  <div className="mt-3 rounded-lg border border-stone-200 bg-stone-50 p-3">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs font-semibold text-stone-700">ชุดคำสั่งพร้อมบริบทสำหรับ AI ฟรี (Manual Handoff)</span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(task.prompt_bundle);
                          setCopiedId(task.id);
                          setTimeout(() => setCopiedId(null), 1800);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 hover:underline cursor-pointer"
                      >
                        <ClipboardCopy className="h-3.5 w-3.5" />
                        <span>{copiedId === task.id ? 'คัดลอกแล้ว' : 'คัดลอกคำสั่ง'}</span>
                      </button>
                    </div>
                    <pre className="whitespace-pre-wrap text-xs text-stone-700 font-mono">{task.prompt_bundle}</pre>

                    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={handoffTextByTask[task.id] || ''}
                        onChange={(e) => setHandoffTextByTask({ ...handoffTextByTask, [task.id]: e.target.value })}
                        placeholder="วางผลลัพธ์ที่ได้จาก ChatGPT Free / Claude Free / Gemini ที่นี่..."
                        aria-label={`นำเข้าผลลัพธ์สำหรับ ${task.title}`}
                        className="flex-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleImportManual(task.id)}
                        className="rounded-lg bg-stone-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-stone-900 whitespace-nowrap cursor-pointer"
                      >
                        นำเข้าผลลัพธ์เข้า QA
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {tab === 'receiving' && (
            <div className="space-y-4">
              <p className="text-xs text-stone-700">
                ระบบตรวจรับ 4 ชั้น (ผู้ปฏิบัติงาน → ผู้เชี่ยวชาญ → ตรวจสอบเทคนิค → ผู้ใช้รับรองขั้นสุดท้าย) ระบบจะไม่รับรองงานสำคัญโดยอัตโนมัติ
              </p>
              {data.tasks.map((task) => (
                <div key={task.id} className="rounded-xl border border-stone-300 bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold text-stone-900">{task.title}</h4>
                      <div className="mt-0.5 text-xs text-stone-600">
                        ขั้นตอนปัจจุบัน: <strong>{task.qa_stage}</strong> · สถานะรับรองโดยผู้ใช้:{' '}
                        <strong>{task.userAccepted ? 'รับรองแล้ว' : 'รอการตรวจรับ'}</strong>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {task.qa_stage === 'worker_self' && (
                        <button
                          type="button"
                          onClick={() => handleQaAction(task.id, 'pass_worker')}
                          className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium hover:bg-stone-100 cursor-pointer"
                        >
                          ผ่านขั้น 1 (Self-Review)
                        </button>
                      )}
                      {task.qa_stage === 'expert_review' && (
                        <button
                          type="button"
                          onClick={() => handleQaAction(task.id, 'pass_expert')}
                          className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium hover:bg-stone-100 cursor-pointer"
                        >
                          ผ่านขั้น 2 (Expert Review)
                        </button>
                      )}
                      {task.qa_stage === 'technical_validation' && (
                        <button
                          type="button"
                          onClick={() => handleQaAction(task.id, 'pass_tech')}
                          className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium hover:bg-stone-100 cursor-pointer"
                        >
                          ผ่านขั้น 3 (Technical Check)
                        </button>
                      )}
                      {task.qa_stage === 'user_final_review' && !task.userAccepted && (
                        <button
                          type="button"
                          onClick={() => handleQaAction(task.id, 'user_accept')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>อนุมัติรับมอบงานสมบูรณ์</span>
                        </button>
                      )}
                      {!task.userAccepted && (
                        <button
                          type="button"
                          onClick={() => handleQaAction(task.id, 'request_revision')}
                          className="rounded-lg border border-rose-300 px-3 py-1.5 text-xs font-medium text-rose-800 hover:bg-rose-50 cursor-pointer"
                        >
                          ส่งกลับแก้ไข
                        </button>
                      )}
                    </div>
                  </div>
                  {task.result_text && (
                    <div className="mt-3 rounded-lg border border-stone-200 bg-[#faf6ee] p-3 text-sm text-stone-800 whitespace-pre-wrap">
                      {task.result_text}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {tab === 'archive' && (
            <div className="grid gap-6 md:grid-cols-5">
              <form onSubmit={handleSaveArchive} className="md:col-span-2 space-y-3 rounded-xl border border-stone-300 bg-white p-4">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <Archive className="h-4 w-4 text-amber-800" />
                  <span>เก็บไฟล์ใหม่เข้าหอจดหมายเหตุ (แยกเวอร์ชันอัตโนมัติ)</span>
                </h3>
                <div>
                  <label htmlFor="arch-pick" className="block text-xs font-medium text-stone-700 mb-1">
                    นำเข้าจากไฟล์ข้อความในเครื่อง (ไม่บังคับ)
                  </label>
                  <input id="arch-pick" type="file" accept=".txt,.md,.json,.csv" onChange={handleLocalFilePick} className="text-xs" />
                </div>
                <div>
                  <label htmlFor="arch-name" className="block text-xs font-semibold text-stone-700 mb-1">
                    ชื่อไฟล์
                  </label>
                  <input
                    id="arch-name"
                    value={fileName}
                    onChange={(e) => setFileName(e.target.value)}
                    placeholder="เช่น Strategy_Notes.txt"
                    required
                    className="w-full rounded-lg border border-stone-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="arch-cls" className="block text-xs font-semibold text-stone-700 mb-1">
                    ระดับความลับ
                  </label>
                  <select
                    id="arch-cls"
                    value={fileClassification}
                    onChange={(e) => setFileClassification(e.target.value as DataClassification)}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs"
                  >
                    <option value="Public">Public</option>
                    <option value="Private">Private</option>
                    <option value="Confidential">Confidential</option>
                    <option value="Restricted">Restricted</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="arch-content" className="block text-xs font-semibold text-stone-700 mb-1">
                    เนื้อหาไฟล์
                  </label>
                  <textarea
                    id="arch-content"
                    rows={5}
                    value={fileContent}
                    onChange={(e) => setFileContent(e.target.value)}
                    required
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs font-mono"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-stone-900 py-2 text-xs font-semibold text-white hover:bg-stone-800 cursor-pointer"
                >
                  บันทึกเวอร์ชันใหม่ (ไม่ทับต้นฉบับ)
                </button>
              </form>

              <div className="md:col-span-3 space-y-3">
                {data.archiveFiles.map((f) => (
                  <div key={f.id} className="rounded-xl border border-stone-300 bg-white p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-stone-600" />
                        <span className="text-sm font-semibold">{f.name}</span>
                        <span className="text-xs text-stone-600 tabular-nums">
                          v{f.version} · {f.classification} · {f.is_original ? 'ต้นฉบับ' : 'สำเนาปรับปรุง'}
                        </span>
                      </div>
                      <span className="text-xs text-stone-500 tabular-nums">{f.size_bytes} bytes</span>
                    </div>
                    <p className="mt-2 line-clamp-3 whitespace-pre-wrap rounded bg-stone-50 p-2 text-xs text-stone-700">
                      {f.content_text}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'departments' && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.departments.map((d) => (
                <div key={d.id} className="rounded-xl border border-stone-300 bg-white p-4">
                  <div className="flex items-center justify-between text-xs text-stone-600">
                    <span>{d.staffed ? 'มีผู้ดูแลประจำแผนก' : 'โครงสร้างพร้อมเปิดรับเพิ่ม'}</span>
                    <span>{d.island_id}</span>
                  </div>
                  <h4 className="mt-1 text-sm font-bold text-stone-900">{d.name_th}</h4>
                  <p className="text-xs text-stone-500">{d.name_en}</p>
                  <p className="mt-2 text-xs text-stone-700">{d.description_th}</p>
                </div>
              ))}
            </div>
          )}

          {tab === 'observatory' && (
            <div className="grid gap-6 md:grid-cols-2">
              <section className="space-y-3 rounded-xl border border-stone-300 bg-white p-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-rose-700" />
                    <span>ศูนย์ควบคุมหลักฉุกเฉิน (Master Control)</span>
                  </h3>
                  <HelpTooltip tipKey="master_control" />
                </div>

                {(
                  [
                    ['agencyHalted', 'หยุดการทำงานของ AI Agency ทั้งหมด'],
                    ['externalAiDisabled', 'ปิดการเชื่อมต่อ AI API ภายนอกชั่วคราว'],
                    ['exportsHalted', 'ระงับการส่งออกไฟล์ทั้งหมด'],
                    ['dbMutationsHalted', 'ระงับการเขียนแก้ไขฐานข้อมูล (Read-Only)'],
                    ['recoveryMode', 'เข้าสู่โหมดซ่อมแซมและกู้คืน (Recovery Mode)'],
                  ] as const
                ).map(([flag, label]) => (
                  <div key={flag} className="flex items-center justify-between rounded-lg border border-stone-200 px-3 py-2.5">
                    <span className="text-xs font-medium text-stone-800">{label}</span>
                    <button
                      type="button"
                      onClick={() => toggleMasterFlag(flag)}
                      className={`rounded-md px-3 py-1 text-xs font-semibold cursor-pointer ${
                        data.masterControl[flag]
                          ? 'bg-rose-700 text-white'
                          : 'bg-stone-200 text-stone-800 hover:bg-stone-300'
                      }`}
                    >
                      {data.masterControl[flag] ? 'เปิดการระงับอยู่' : 'ปกติ (คลิกเพื่อหยุด)'}
                    </button>
                  </div>
                ))}
              </section>

              <section className="space-y-3 rounded-xl border border-stone-300 bg-white p-5">
                <h3 className="text-base font-semibold flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-700" />
                  <span>หอสังเกตการณ์ระบบ (Observatory)</span>
                </h3>
                {health ? (
                  <div className="space-y-2 text-xs text-stone-700">
                    <div className="rounded-lg border border-stone-200 bg-stone-50 p-3">
                      <p className="font-semibold text-stone-900">สถานะฐานข้อมูล: {health.ok ? 'ปกติ' : 'ต้องตรวจสอบ'}</p>
                      <p className="mt-1">{health.dbExplanationTh}</p>
                      <p className="mt-1 tabular-nums text-stone-500">
                        จุดสำรองข้อมูลที่ตรวจผ่านแล้ว: {health.verifiedBackups} รายการ · เวลาเซิร์ฟเวอร์ {health.timestampBangkok}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-stone-500">กำลังตรวจสุขภาพระบบ...</p>
                )}

                <h4 className="pt-2 text-xs font-semibold text-stone-800">บันทึกการตรวจสอบความปลอดภัยล่าสุด (Audit Logs)</h4>
                <div className="max-h-56 overflow-y-auto divide-y divide-stone-200 rounded-lg border border-stone-200">
                  {data.auditLogs.slice(0, 12).map((log) => (
                    <div key={log.id} className="px-3 py-2 text-xs">
                      <div className="flex justify-between font-medium text-stone-900">
                        <span>{log.action}</span>
                        <span className="text-stone-500 tabular-nums">{log.created_at.slice(11, 19)}</span>
                      </div>
                      <p className="text-stone-600">{log.detail}</p>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
