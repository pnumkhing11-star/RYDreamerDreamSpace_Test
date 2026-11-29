import { apiFetch } from '../api';
import React, { useState } from 'react';
import { BarChart3, Lock, MessageSquareHeart, TrendingUp, X } from 'lucide-react';
import type { CampaignResult } from '../logic/economyAndSim';
import type { BootstrapPayload } from '../types/app';

interface BusinessSimulatorPanelProps {
  data: BootstrapPayload;
  initialTab?: string;
  onRefresh: () => Promise<void>;
  onClose: () => void;
}

type BizTab = 'marketing' | 'crm' | 'recovery';

export const BusinessSimulatorPanel: React.FC<BusinessSimulatorPanelProps> = ({
  data,
  initialTab,
  onRefresh,
  onClose,
}) => {
  const [tab, setTab] = useState<BizTab>(
    initialTab === 'recovery' || initialTab === 'crm' ? initialTab : 'marketing'
  );

  // Marketing simulator form
  const [campName, setCampName] = useState('แคมเปญเปิดตัวเครื่องดื่มฤดูดอกไม้');
  const [channel, setChannel] = useState<'social' | 'search' | 'community_event' | 'email_loyalty'>('email_loyalty');
  const [budget, setBudget] = useState(2500);
  const [fit, setFit] = useState(78);
  const [clarity, setClarity] = useState(82);
  const [durationDays, setDurationDays] = useState(14);
  const [campResult, setCampResult] = useState<CampaignResult | null>(null);

  // CRM Analyst filter
  const [crmFilter, setCrmFilter] = useState<'all' | 'issues_only'>('all');

  // Recovery case form
  const [selectedCaseId, setSelectedCaseId] = useState(data.businessCases[0]?.id || 'case_cafe_late_order');
  const [selectedOptionId, setSelectedOptionId] = useState<string>('');
  const [freeText, setFreeText] = useState('');
  const [caseError, setCaseError] = useState('');

  const activeCase = data.businessCases.find((c) => c.id === selectedCaseId) || data.businessCases[0];

  const handleRunCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/business/campaign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: campName,
        channel,
        budget,
        audienceFitScore: fit,
        messageClarityScore: clarity,
        durationDays,
      }),
    });
    if (res.ok) {
      setCampResult((await res.json()) as CampaignResult);
    }
  };

  const handleSubmitCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCase) return;
    const chosen = activeCase.scenario.options.find((o) => o.id === selectedOptionId);
    if (!chosen) {
      setCaseError('กรุณาเลือกแนวทางตอบกลับก่อนส่งประเมิน');
      return;
    }
    setCaseError('');
    const res = await apiFetch(`/api/business/cases/${activeCase.id}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        optionQuality: chosen.quality,
        optionId: chosen.id,
        freeText,
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setCaseError(json.error || 'ไม่สามารถส่งคำตอบได้');
      return;
    }
    await onRefresh();
  };

  const allCrmRows = data.businessCases.flatMap((c) => c.scenario.crmDataset || []);
  const filteredCrm =
    crmFilter === 'issues_only' ? allCrmRows.filter((r) => r.dataNote.includes('คำเตือน')) : allCrmRows;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-3 md:p-6" role="dialog" aria-modal="true" aria-label="สถาบันฝึกการตลาด CRM และการกู้คืนใจลูกค้า">
      <div className="flex h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-stone-300 bg-[#faf6ee] text-stone-900 shadow-2xl">
        <header className="flex items-center justify-between border-b border-stone-300 bg-[#f2eadb] px-5 py-3.5">
          <div>
            <p className="text-xs font-medium text-stone-600">
              สถาบันจำลองธุรกิจ (Fictional Training Data) · ข้อมูลลูกค้าทั้งหมดเป็นข้อมูลสมมติเพื่อการฝึกวิเคราะห์
            </p>
            <h2 className="font-display text-xl font-bold">Marketing, CRM & Customer Recovery Simulator</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดสถาบันฝึกธุรกิจ"
            className="rounded-lg border border-stone-300 bg-white p-2 text-stone-700 hover:bg-stone-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <nav className="flex items-center gap-1 border-b border-stone-300 bg-[#f7f1e5] px-5 py-2">
          {(
            [
              ['marketing', 'ออกแบบแคมเปญการตลาด', TrendingUp],
              ['crm', 'วิเคราะห์ข้อมูล CRM', BarChart3],
              ['recovery', 'ฝึกกู้คืนใจลูกค้า', MessageSquareHeart],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                tab === id ? 'bg-stone-900 text-white' : 'text-stone-700 hover:bg-stone-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'marketing' && (
            <div className="grid gap-6 md:grid-cols-12">
              <form onSubmit={handleRunCampaign} className="md:col-span-6 space-y-3 rounded-xl border border-stone-300 bg-white p-5">
                <div className="rounded-lg bg-amber-50 p-3 text-xs text-amber-950">
                  <strong>พี่มิรา (Marketing Mentor):</strong> “ลองออกแบบแคมเปญและงบประมาณดูนะ หากกลุ่มเป้าหมายไม่ตรงหรือสื่อสารไม่ชัด ROI อาจติดลบได้จริง เราจะได้เรียนรู้จากตัวเลขไปด้วยกัน!”
                </div>
                <div>
                  <label htmlFor="camp-name" className="block text-xs font-semibold mb-1">ชื่อแคมเปญ</label>
                  <input id="camp-name" value={campName} onChange={(e) => setCampName(e.target.value)} className="w-full rounded-lg border border-stone-300 px-3 py-1.5 text-sm" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="camp-ch" className="block text-xs font-semibold mb-1">ช่องทางโฆษณา</label>
                    <select id="camp-ch" value={channel} onChange={(e) => setChannel(e.target.value as typeof channel)} className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs">
                      <option value="social">Social Media</option>
                      <option value="search">Search Ads</option>
                      <option value="community_event">Community Event</option>
                      <option value="email_loyalty">CRM Loyalty Outreach</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="camp-budget" className="block text-xs font-semibold mb-1">งบแคมเปญสมมติ</label>
                    <input id="camp-budget" type="number" min={100} value={budget} onChange={(e) => setBudget(Number(e.target.value))} className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs tabular-nums" />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <label htmlFor="camp-fit" className="block font-semibold mb-1">ตรงกลุ่ม ({fit}%)</label>
                    <input id="camp-fit" type="range" min={10} max={100} value={fit} onChange={(e) => setFit(Number(e.target.value))} className="w-full" />
                  </div>
                  <div>
                    <label htmlFor="camp-clarity" className="block font-semibold mb-1">ความชัดสาร ({clarity}%)</label>
                    <input id="camp-clarity" type="range" min={10} max={100} value={clarity} onChange={(e) => setClarity(Number(e.target.value))} className="w-full" />
                  </div>
                  <div>
                    <label htmlFor="camp-days" className="block font-semibold mb-1">ระยะเวลา (วัน)</label>
                    <input id="camp-days" type="number" min={1} max={90} value={durationDays} onChange={(e) => setDurationDays(Number(e.target.value))} className="w-full rounded border border-stone-300 px-2 py-1 tabular-nums" />
                  </div>
                </div>
                <button type="submit" className="w-full rounded-lg bg-stone-900 py-2 text-xs font-semibold text-white cursor-pointer">
                  จำลองผลลัพธ์แคมเปญ
                </button>
              </form>

              <div className="md:col-span-6 rounded-xl border border-stone-300 bg-white p-5">
                <h3 className="text-sm font-semibold mb-3">รายงานผลลัพธ์ทางการเงินจำลอง (P&L & ROI)</h3>
                {campResult ? (
                  <div className="space-y-2.5 text-xs">
                    <div className="flex justify-between border-b border-stone-200 pb-2">
                      <span>รายได้รวม (Gross Revenue)</span>
                      <span className="font-semibold tabular-nums">{campResult.grossRevenue.toLocaleString()} เหรียญ</span>
                    </div>
                    <div className="flex justify-between border-b border-stone-200 pb-2">
                      <span>ต้นทุนแคมเปญ (Campaign Cost)</span>
                      <span className="tabular-nums">-{campResult.campaignCost.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between border-b border-stone-200 pb-2">
                      <span>ต้นทุนปฏิบัติการ (Operational Cost)</span>
                      <span className="tabular-nums">-{campResult.operationalCost.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between border-b border-stone-200 pb-2 text-sm font-bold">
                      <span>กำไรสุทธิ (Net Profit)</span>
                      <span className={`tabular-nums ${campResult.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {campResult.netProfit.toLocaleString()} เหรียญ
                      </span>
                    </div>
                    <div className="flex justify-between pt-1">
                      <span>ROI: <strong className="tabular-nums">{campResult.roiPercent}%</strong></span>
                      <span>ลูกค้าซื้อสำเร็จ: <strong className="tabular-nums">{campResult.estimatedConversions} ราย</strong></span>
                      <span>Retention: <strong className="tabular-nums">{campResult.retentionDeltaPercent}%</strong></span>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-stone-500">ปรับตัวแปรทางซ้ายแล้วกด "จำลองผลลัพธ์แคมเปญ" เพื่อดูการวิเคราะห์</p>
                )}
              </div>
            </div>
          )}

          {tab === 'crm' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-300 bg-white p-4">
                <p className="text-xs text-stone-700 max-w-2xl">
                  <strong>พี่กวิน (CRM Mentor):</strong> “ตารางนี้จำลองข้อมูลจริงที่บางแถวอาจขาดหายหรือขัดแย้งกัน (เช่น ยอดซื้อติดลบ หรือ LTV เป็น 0) ลองกรองเพื่อฝึกตรวจความถูกต้องก่อนนำไปวิเคราะห์นะครับ”
                </p>
                <div className="flex gap-1 bg-stone-100 p-1 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setCrmFilter('all')}
                    className={`rounded-md px-3 py-1 text-xs font-medium cursor-pointer ${crmFilter === 'all' ? 'bg-white shadow-sm' : ''}`}
                  >
                    ข้อมูลทั้งหมด ({allCrmRows.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCrmFilter('issues_only')}
                    className={`rounded-md px-3 py-1 text-xs font-medium cursor-pointer ${crmFilter === 'issues_only' ? 'bg-white shadow-sm' : ''}`}
                  >
                    แถวที่มีข้อมูลผิดปกติ
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-stone-300 bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-stone-300 bg-stone-100 text-stone-700">
                    <tr>
                      <th className="px-4 py-2.5">รหัสลูกค้า</th>
                      <th className="px-4 py-2.5">กลุ่ม (Segment)</th>
                      <th className="px-4 py-2.5 text-right">จำนวนซื้อ</th>
                      <th className="px-4 py-2.5 text-right">LTV</th>
                      <th className="px-4 py-2.5">ความเสี่ยง Churn</th>
                      <th className="px-4 py-2.5">หมายเหตุการตรวจสอบ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {filteredCrm.map((row) => (
                      <tr key={row.customerId} className="hover:bg-stone-50">
                        <td className="px-4 py-2.5 font-mono font-semibold">{row.customerId}</td>
                        <td className="px-4 py-2.5">{row.segment}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{row.purchases}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{row.ltv.toLocaleString()}</td>
                        <td className="px-4 py-2.5">{row.churnRisk}</td>
                        <td className={`px-4 py-2.5 ${row.dataNote.includes('คำเตือน') ? 'font-semibold text-amber-800' : 'text-stone-600'}`}>
                          {row.dataNote}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'recovery' && activeCase && (
            <div className="grid gap-6 md:grid-cols-12">
              <div className="md:col-span-4 space-y-2">
                {data.businessCases.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelectedCaseId(c.id);
                      setSelectedOptionId('');
                      setFreeText('');
                      setCaseError('');
                    }}
                    className={`w-full rounded-xl border p-3 text-left text-xs cursor-pointer ${
                      activeCase.id === c.id
                        ? 'border-stone-900 bg-stone-900 text-white'
                        : 'border-stone-300 bg-white hover:bg-stone-50'
                    }`}
                  >
                    <div className="flex items-center justify-between opacity-80">
                      <span>{c.category} · {c.difficulty}</span>
                      {c.locked && <Lock className="h-3.5 w-3.5" />}
                    </div>
                    <div className="mt-1 font-semibold">{c.title_th}</div>
                  </button>
                ))}
              </div>

              <div className="md:col-span-8 rounded-xl border border-stone-300 bg-white p-5 space-y-4">
                <div className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-950">
                  <strong>พี่หลิน (Recovery Mentor):</strong> “เมื่อจบกรณีศึกษาแล้ว ผลลัพธ์จะถูกล็อกเพื่อบันทึกการเรียนรู้จริงนะคะ ไม่ต้องกังวล ลองคิดจากมุมมองความรู้สึกของลูกค้าค่ะ”
                </div>
                <div>
                  <h3 className="text-base font-bold text-stone-900">{activeCase.title_th}</h3>
                  <p className="mt-2 text-sm text-stone-700 leading-relaxed">{activeCase.scenario.scenarioTh}</p>
                </div>

                {activeCase.locked && activeCase.mentorFeedback ? (
                  <div className="rounded-xl border border-stone-300 bg-[#f6f1e6] p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between font-bold text-stone-900">
                      <span>กรณีศึกษานี้บันทึกผลลัพธ์แล้ว (Locked)</span>
                      <span className="tabular-nums text-sm">คะแนน: {activeCase.mentorFeedback.score} / 100</span>
                    </div>
                    <p className="text-stone-800">{activeCase.mentorFeedback.feedback}</p>
                    <p className="text-stone-600">ผลลัพธ์ลูกค้า: {activeCase.financialResult?.outcome}</p>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitCase} className="space-y-3">
                    <p className="text-xs font-semibold text-stone-900">{activeCase.scenario.questionTh}</p>
                    <div className="space-y-2">
                      {activeCase.scenario.options.map((opt) => (
                        <label
                          key={opt.id}
                          className={`flex items-start gap-2.5 rounded-lg border p-3 text-xs cursor-pointer ${
                            selectedOptionId === opt.id ? 'border-stone-900 bg-stone-100' : 'border-stone-200'
                          }`}
                        >
                          <input
                            type="radio"
                            name="recovery_opt"
                            checked={selectedOptionId === opt.id}
                            onChange={() => setSelectedOptionId(opt.id)}
                            className="mt-0.5"
                          />
                          <span>{opt.labelTh}</span>
                        </label>
                      ))}
                    </div>
                    <div>
                      <label htmlFor="rec-free" className="block text-xs font-semibold mb-1">
                        อธิบายเหตุผลหรือข้อความตอบกลับเพิ่มเติม (Other / Free-text)
                      </label>
                      <textarea
                        id="rec-free"
                        rows={2}
                        value={freeText}
                        onChange={(e) => setFreeText(e.target.value)}
                        placeholder="เช่น อยากสื่อสารอย่างไรกับลูกค้าเพิ่มเติม..."
                        className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
                      />
                    </div>
                    {caseError && <p role="alert" className="text-xs font-medium text-rose-700">{caseError}</p>}
                    <button type="submit" className="rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                      ส่งคำตอบเพื่อรับคำแนะนำจากเมนเทอร์
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
