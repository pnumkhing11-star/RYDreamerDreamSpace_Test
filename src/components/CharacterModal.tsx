import { apiFetch } from '../api';
import React, { useState } from 'react';
import { BookOpen, Check, Heart, Plus, Sparkles, UserCheck, Users, X } from 'lucide-react';
import { GENERATED_MEDIA, ISLANDS } from '../data/worldSeed';
import type { BootstrapPayload, CharacterRecord } from '../types/app';
import { HelpTooltip } from './HelpTooltip';

interface CharacterModalProps {
  data: BootstrapPayload;
  initialCharacterId?: string | null;
  authToken: string | null;
  onRequireAuth: () => void;
  onRefresh: () => Promise<void>;
  onClose: () => void;
}

type CharTab = 'dialogue' | 'memories' | 'studio' | 'gallery';

export const CharacterModal: React.FC<CharacterModalProps> = ({
  data,
  initialCharacterId,
  authToken,
  onRequireAuth,
  onRefresh,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<string>(initialCharacterId || data.characters[0]?.id || 'agent_elena');
  const [tab, setTab] = useState<CharTab>('dialogue');
  const [dialogueLine, setDialogueLine] = useState<string>('');
  const [feedback, setFeedback] = useState<string>('');
  const [partnersConsent, setPartnersConsent] = useState(false);
  const [childName, setChildName] = useState('');

  // Memory proposal state
  const [memCategory, setMemCategory] = useState<'personal' | 'relationship' | 'adaptation'>('relationship');
  const [memContent, setMemContent] = useState('');

  // Fandom Studio import state
  const [fName, setFName] = useState('');
  const [fUniverse, setFUniverse] = useState('');
  const [fIsland, setFIsland] = useState('nocturne_conservatory');
  const [fCanon, setFCanon] = useState('');
  const [fUncertain, setFUncertain] = useState('');
  const [fAdapt, setFAdapt] = useState('');
  const [fLoveLang, setFLoveLang] = useState('Quiet Companionship');
  const [fRomanceable, setFRomanceable] = useState(true);
  const [fApproved, setFApproved] = useState(false);

  // CG Replay Viewer
  const [activeCg, setActiveCg] = useState<'aurora' | 'festival' | null>(null);

  const selected: CharacterRecord | undefined =
    data.characters.find((c) => c.id === selectedId) || data.characters[0];

  const charMemories = data.memories.filter((m) => m.character_id === selected?.id);

  const authHeaders = (): Record<string, string> => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) h.Authorization = `Bearer ${authToken}`;
    return h;
  };

  const handleInteract = async (
    action: 'talk' | 'gift' | 'date' | 'propose' | 'set_structure' | 'adopt_or_welcome_child',
    extra?: Record<string, unknown>
  ) => {
    if (!selected) return;
    setFeedback('');
    const res = await apiFetch(`/api/characters/${selected.id}/interact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        existingPartnersConsent: partnersConsent,
        ...extra,
      }),
    });
    const json = (await res.json()) as { accepted?: boolean; message?: string; error?: string };
    if (!res.ok) {
      setFeedback(json.error || 'ไม่สามารถดำเนินการได้');
      return;
    }
    if (json.accepted === false && json.message) {
      setDialogueLine(json.message);
    } else if (action === 'talk') {
      setDialogueLine(selected.greeting_th);
    } else if (action === 'gift') {
      setDialogueLine(`${selected.name_th} รับของขวัญด้วยรอยยิ้มอบอุ่นและจดจำช่วงเวลานี้ไว้`);
    } else if (action === 'date') {
      setDialogueLine(`คุณและ ${selected.name_th} เดินชมวิวหมู่เกาะลอยฟ้ายามเย็นด้วยกันอย่างสงบสุข`);
    } else if (action === 'propose') {
      setDialogueLine(`${selected.name_th} ตอบตกลงด้วยความตื้นตันใจ! พิธีแต่งงานบนเกาะถูกบันทึกในความทรงจำแล้ว`);
    } else if (action === 'adopt_or_welcome_child') {
      setChildName('');
      setDialogueLine(`ต้อนรับสมาชิกใหม่ "${String(extra?.childName || '')}" เข้าสู่ครอบครัวเรียบร้อยแล้ว`);
    }
    await onRefresh();
  };

  const handleProposeMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !memContent.trim()) return;
    const res = await apiFetch('/api/memories/propose', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        characterId: selected.id,
        category: memCategory,
        content: memContent,
        source: 'Avatar Dialogue',
      }),
    });
    if (res.ok) {
      setMemContent('');
      setFeedback('เสนอบันทึกความทรงจำแล้ว (ความทรงจำสำคัญจะรออนุมัติก่อนบันทึกถาวร)');
      await onRefresh();
    }
  };

  const handleApproveMemory = async (memId: string, approve: boolean) => {
    if (!authToken) {
      onRequireAuth();
      return;
    }
    const res = await apiFetch(`/api/memories/${memId}/approve`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ approve }),
    });
    if (res.ok) await onRefresh();
  };

  const handleImportFandom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) {
      onRequireAuth();
      return;
    }
    const res = await apiFetch('/api/characters/import-fandom', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        name: fName,
        sourceUniverse: fUniverse,
        islandId: fIsland,
        canonSummary: fCanon,
        canonUncertainties: fUncertain,
        adaptationSummary: fAdapt,
        loveLanguage: fLoveLang,
        romanceable: fRomanceable,
        userApproved: fApproved,
      }),
    });
    const json = (await res.json()) as { id?: string; error?: string };
    if (!res.ok) {
      setFeedback(json.error || 'นำเข้าไม่สำเร็จ');
      return;
    }
    setFName('');
    setFUniverse('');
    setFCanon('');
    setFAdapt('');
    setFApproved(false);
    setFeedback('นำเข้าตัวละคร Fandom NPC สำเร็จโดยแยกชั้นข้อมูล Canon และ Adaptation แล้ว');
    await onRefresh();
    if (json.id) setSelectedId(json.id);
    setTab('dialogue');
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-3 md:p-6" role="dialog" aria-modal="true" aria-label="ตัวละครและ Fandom Studio">
      <div className="flex h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-stone-300 bg-[#faf6ee] text-stone-900 shadow-2xl">
        <header className="flex items-center justify-between border-b border-stone-300 bg-[#f2eadb] px-5 py-3.5">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-stone-600">
              <span>จำลองสังคมและเรื่องราว (Simulated World)</span>
              <span aria-hidden="true">·</span>
              <span>แยกชั้นข้อมูล Canon / Adaptation / Memory</span>
              <HelpTooltip tipKey="fandom_separation" />
            </div>
            <h2 className="font-display text-xl font-bold">ประชากรสหพันธ์, Fandom NPC & ความสัมพันธ์</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างตัวละคร"
            className="rounded-lg border border-stone-300 bg-white p-2 text-stone-700 hover:bg-stone-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex flex-1 overflow-hidden flex-col md:flex-row">
          {/* Left Character Roster */}
          <aside className="w-full md:w-64 shrink-0 overflow-y-auto border-b md:border-b-0 md:border-r border-stone-300 bg-[#f5efe3] p-3 space-y-1.5">
            {data.characters.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  setSelectedId(ch.id);
                  setDialogueLine(ch.greeting_th);
                }}
                className={`w-full rounded-lg px-3 py-2 text-left transition-colors cursor-pointer ${
                  selected?.id === ch.id
                    ? 'bg-stone-900 text-[#faf6ee]'
                    : 'bg-white/80 text-stone-800 hover:bg-stone-200/70'
                }`}
              >
                <div className="text-xs font-semibold truncate">{ch.name_th}</div>
                <div className={`text-[11px] truncate ${selected?.id === ch.id ? 'text-stone-300' : 'text-stone-500'}`}>
                  {ch.role_type === 'fandom_npc' ? 'Fandom NPC' : 'Agency / Mentor'} · {ch.stage}
                </div>
              </button>
            ))}
          </aside>

          {/* Main Right Content */}
          <div className="flex flex-1 flex-col overflow-hidden">
            <nav className="flex items-center gap-1 overflow-x-auto border-b border-stone-300 bg-[#f7f1e5] px-4 py-2">
              {(
                [
                  ['dialogue', 'สนทนา & ความรัก'],
                  ['memories', 'Canon & ความทรงจำ'],
                  ['studio', 'Fandom Character Studio'],
                  ['gallery', 'คลังภาพ CG'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                    tab === id ? 'bg-stone-900 text-white' : 'text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>

            {feedback && (
              <div role="status" className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-950">
                {feedback}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-5">
              {tab === 'dialogue' && selected && (
                <div className="grid gap-5 md:grid-cols-12">
                  {/* Painted Portrait */}
                  <div className="md:col-span-4 space-y-3">
                    <div className="overflow-hidden rounded-xl border border-stone-300 bg-stone-200 aspect-square flex items-center justify-center">
                      {selected.portrait_url ? (
                        <img
                          src={selected.portrait_url}
                          alt={selected.name_th}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-stone-700 to-stone-900 p-4 text-center text-stone-100">
                          <div
                            className="mb-3 h-20 w-20 rounded-full border-2 border-amber-300"
                            style={{ backgroundColor: selected.sprite_color }}
                          />
                          <p className="font-display text-base font-semibold">{selected.name_th}</p>
                          <p className="text-xs text-stone-300">{selected.species}</p>
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl border border-stone-300 bg-white p-3.5 text-xs space-y-1.5">
                      <div className="flex justify-between">
                        <span className="text-stone-600">ความผูกพัน (Affection)</span>
                        <span className="font-semibold tabular-nums">{selected.affection} / 100</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-stone-600">ความไว้ใจ (Trust)</span>
                        <span className="font-semibold tabular-nums">{selected.trust} / 100</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-stone-600">สถานะ</span>
                        <span className="font-semibold">{selected.married ? 'แต่งงานแล้ว' : selected.stage}</span>
                      </div>
                      <div className="pt-1 text-stone-600">
                        ภาษารัก: <strong className="text-stone-900">{selected.love_language}</strong>
                      </div>
                    </div>
                  </div>

                  {/* Visual Novel Dialogue & Relationship Controls */}
                  <div className="md:col-span-8 space-y-4">
                    <div className="rounded-xl border border-stone-300 bg-white p-5">
                      <div className="text-xs font-medium text-stone-500">
                        {selected.title_th} · {selected.species}
                      </div>
                      <h3 className="mt-0.5 font-display text-lg font-bold">{selected.name_th}</h3>
                      <p className="mt-1 text-xs text-stone-600">{selected.personality_th}</p>

                      <div className="mt-4 rounded-xl border border-stone-200 bg-[#f6f1e6] p-4 text-sm leading-relaxed text-stone-900">
                        “{dialogueLine || selected.greeting_th}”
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleInteract('talk', { memoryNote: `สนทนากับ ${selected.name_th}` })}
                          className="rounded-lg bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-stone-800 cursor-pointer"
                        >
                          พูดคุยประจำวัน
                        </button>
                        <button
                          type="button"
                          onClick={() => handleInteract('gift', { memoryNote: `มอบของขวัญให้ ${selected.name_th}` })}
                          className="rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium hover:bg-stone-100 cursor-pointer"
                        >
                          มอบของขวัญ
                        </button>
                        {selected.romanceable && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleInteract('date', { memoryNote: `ออกเดทชมเกาะกับ ${selected.name_th}` })}
                              className="inline-flex items-center gap-1 rounded-lg bg-rose-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-800 cursor-pointer"
                            >
                              <Heart className="h-3.5 w-3.5" />
                              <span>ชวนออกเดท</span>
                            </button>
                            {!selected.married && (
                              <button
                                type="button"
                                onClick={() => handleInteract('propose', { memoryNote: `ขอแต่งงานกับ ${selected.name_th}` })}
                                className="rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-900 hover:bg-rose-100 cursor-pointer"
                              >
                                ขอแต่งงาน
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {/* Relationship Structure & Family */}
                    {selected.romanceable && (
                      <div className="rounded-xl border border-stone-300 bg-white p-4 space-y-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-stone-900">โครงสร้างความสัมพันธ์ที่ตัวละครยินยอม</span>
                          <select
                            aria-label="โครงสร้างความสัมพันธ์"
                            value={selected.relationship_structure}
                            onChange={(e) =>
                              handleInteract('set_structure', {
                                relationshipStructure: e.target.value,
                              })
                            }
                            className="rounded-md border border-stone-300 bg-white px-2.5 py-1 text-xs"
                          >
                            <option value="exclusive">รักเดียว (Exclusive)</option>
                            <option value="consensual_non_monogamous">มีคู่หลายคนที่ทุกฝ่ายยินยอม (Consensual Non-Monogamous)</option>
                          </select>
                        </div>

                        <label className="flex items-center gap-2 text-stone-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={partnersConsent}
                            onChange={(e) => setPartnersConsent(e.target.checked)}
                          />
                          <span>ยืนยันว่าคู่ความสัมพันธ์ที่มีอยู่ (หากมี) รับทราบและยินยอมร่วมกันแล้ว</span>
                        </label>

                        {selected.married && (
                          <div className="border-t border-stone-200 pt-3">
                            <p className="font-semibold text-stone-900 flex items-center gap-1.5">
                              <Users className="h-3.5 w-3.5" />
                              <span>ครอบครัวและบุตร ({selected.children.length} คน)</span>
                            </p>
                            <div className="mt-2 flex gap-2">
                              <input
                                type="text"
                                value={childName}
                                onChange={(e) => setChildName(e.target.value)}
                                placeholder="ตั้งชื่อลูกหรือบุตรบุญธรรม..."
                                className="flex-1 rounded-md border border-stone-300 px-2.5 py-1.5 text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => handleInteract('adopt_or_welcome_child', { childName })}
                                className="rounded-md bg-stone-800 px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                              >
                                ต้อนรับสมาชิกใหม่
                              </button>
                            </div>
                            {selected.children.length > 0 && (
                              <ul className="mt-2 space-y-1">
                                {selected.children.map((ch) => (
                                  <li key={ch.id} className="text-stone-700">
                                    {ch.name} · {ch.ageStage} · {ch.trait}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {tab === 'memories' && selected && (
                <div className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-stone-300 bg-white p-4">
                      <h4 className="text-xs font-bold text-stone-900">1. บันทึกต้นฉบับ (Canon — ห้ามเขียนทับโดยพลการ)</h4>
                      <p className="mt-1.5 text-xs text-stone-700 leading-relaxed">
                        {selected.canon_summary || 'ตัวละครดั้งเดิมของโลกสหพันธ์'}
                      </p>
                      {selected.canon_uncertainties && (
                        <p className="mt-2 text-[11px] text-stone-500">
                          ขอบเขตความไม่แน่นอนที่สงวนไว้: {selected.canon_uncertainties}
                        </p>
                      )}
                    </div>
                    <div className="rounded-xl border border-stone-300 bg-white p-4">
                      <h4 className="text-xs font-bold text-stone-900">2. การปรับเข้ากับสหพันธ์ (Federation Adaptation)</h4>
                      <p className="mt-1.5 text-xs text-stone-700 leading-relaxed">
                        {selected.adaptation_summary || 'ดำรงตำแหน่งภายในหมู่เกาะลอยฟ้า'}
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleProposeMemory} className="rounded-xl border border-stone-300 bg-white p-4 space-y-3">
                    <h4 className="text-xs font-bold text-stone-900">3. เสนอแก้ไขหรือเพิ่มความทรงจำ (Memory Governance)</h4>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <select
                        value={memCategory}
                        onChange={(e) => setMemCategory(e.target.value as 'personal' | 'relationship' | 'adaptation')}
                        className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs"
                      >
                        <option value="relationship">ความทรงจำความสัมพันธ์ (ต้องรออนุมัติ)</option>
                        <option value="adaptation">การปรับบทบาท (ต้องรออนุมัติ)</option>
                        <option value="personal">บันทึกเหตุการณ์ทั่วไป</option>
                      </select>
                      <input
                        value={memContent}
                        onChange={(e) => setMemContent(e.target.value)}
                        placeholder="เช่น ไปชมแสงออโรร่าที่หอดูดาวด้วยกัน..."
                        className="flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs"
                      />
                      <button
                        type="submit"
                        className="rounded-lg bg-stone-900 px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        เสนอบันทึก
                      </button>
                    </div>
                  </form>

                  <div className="divide-y divide-stone-200 rounded-xl border border-stone-300 bg-white">
                    {charMemories.map((m) => (
                      <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
                        <div>
                          <span className="font-semibold text-stone-900">[{m.category}]</span>{' '}
                          <span className="text-stone-800">{m.content}</span>
                          <div className="text-[11px] text-stone-500">
                            ที่มา: {m.source} · {m.provenance}
                          </div>
                        </div>
                        {!m.approved ? (
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleApproveMemory(m.id, true)}
                              className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2.5 py-1 text-white cursor-pointer"
                            >
                              <Check className="h-3 w-3" /> อนุมัติ
                            </button>
                            <button
                              type="button"
                              onClick={() => handleApproveMemory(m.id, false)}
                              className="rounded border border-rose-300 px-2.5 py-1 text-rose-800 cursor-pointer"
                            >
                              ไม่อนุมัติ
                            </button>
                          </div>
                        ) : (
                          <span className="text-emerald-800 font-medium">ยืนยันแล้ว</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === 'studio' && (
                <form onSubmit={handleImportFandom} className="max-w-2xl space-y-4 rounded-xl border border-stone-300 bg-white p-5">
                  <h3 className="text-base font-semibold flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-amber-700" />
                    <span>Fandom Character Studio (นำเข้าตัวละครโปรดอย่างเคารพต้นฉบับ)</span>
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="fs-name" className="block text-xs font-semibold mb-1">ชื่อตัวละคร</label>
                      <input id="fs-name" value={fName} onChange={(e) => setFName(e.target.value)} required className="w-full rounded-lg border border-stone-300 px-3 py-1.5 text-sm" />
                    </div>
                    <div>
                      <label htmlFor="fs-univ" className="block text-xs font-semibold mb-1">เรื่อง / จักรวาลต้นฉบับ</label>
                      <input id="fs-univ" value={fUniverse} onChange={(e) => setFUniverse(e.target.value)} required className="w-full rounded-lg border border-stone-300 px-3 py-1.5 text-sm" />
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="fs-isl" className="block text-xs font-semibold mb-1">เกาะที่พำนักในสหพันธ์</label>
                      <select id="fs-isl" value={fIsland} onChange={(e) => setFIsland(e.target.value)} className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs">
                        {ISLANDS.map((isl) => (
                          <option key={isl.id} value={isl.id}>{isl.nameTh}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="fs-love" className="block text-xs font-semibold mb-1">ภาษารักเฉพาะตัว</label>
                      <input id="fs-love" value={fLoveLang} onChange={(e) => setFLoveLang(e.target.value)} className="w-full rounded-lg border border-stone-300 px-3 py-1.5 text-xs" />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="fs-canon" className="block text-xs font-semibold mb-1">สรุปข้อมูลต้นฉบับ (Canon — เก็บแยกถาวร)</label>
                    <textarea id="fs-canon" rows={2} value={fCanon} onChange={(e) => setFCanon(e.target.value)} required className="w-full rounded-lg border border-stone-300 px-3 py-1.5 text-xs" />
                  </div>
                  <div>
                    <label htmlFor="fs-uncert" className="block text-xs font-semibold mb-1">ส่วนที่ต้นฉบับไม่ระบุ (สงวนความไม่แน่นอน)</label>
                    <input id="fs-uncert" value={fUncertain} onChange={(e) => setFUncertain(e.target.value)} className="w-full rounded-lg border border-stone-300 px-3 py-1.5 text-xs" />
                  </div>
                  <div>
                    <label htmlFor="fs-adapt" className="block text-xs font-semibold mb-1">บทบาทที่ปรับให้เข้ากับโลกสหพันธ์ (Adaptation)</label>
                    <textarea id="fs-adapt" rows={2} value={fAdapt} onChange={(e) => setFAdapt(e.target.value)} required className="w-full rounded-lg border border-stone-300 px-3 py-1.5 text-xs" />
                  </div>
                  <div className="space-y-2 text-xs">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={fRomanceable} onChange={(e) => setFRomanceable(e.target.checked)} />
                      <span>เปิดเส้นทางความรักกับ Avatar (ตัวละคร Fandom จะไม่จับคู่กับ Fandom อื่นเอง)</span>
                    </label>
                    <label className="flex items-center gap-2 font-semibold text-amber-900 cursor-pointer">
                      <input type="checkbox" checked={fApproved} onChange={(e) => setFApproved(e.target.checked)} />
                      <span>ยืนยันอนุมัติให้นำเข้าตัวละครนี้เข้าสู่โลกถาวร</span>
                    </label>
                  </div>
                  <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                    <Plus className="h-3.5 w-3.5" />
                    <span>นำเข้าตัวละครเข้าสู่หมู่เกาะ</span>
                  </button>
                </form>
              )}

              {tab === 'gallery' && (
                <div className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="overflow-hidden rounded-xl border border-stone-300 bg-white">
                      <img src={GENERATED_MEDIA.cgAurora} alt="Aurora Balcony CG" referrerPolicy="no-referrer" className="aspect-video w-full object-cover" />
                      <div className="flex items-center justify-between p-3.5">
                        <div>
                          <h4 className="text-sm font-semibold">ค่ำคืนแสงออโรร่าและวาฬฟ้า</h4>
                          <p className="text-xs text-stone-600">ฉากพิเศษ ณ ระเบียงเกาะ Nocturne</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveCg('aurora')}
                          className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                        >
                          เล่นฉากซ้ำ
                        </button>
                      </div>
                    </div>

                    <div className="overflow-hidden rounded-xl border border-stone-300 bg-white">
                      <img src={GENERATED_MEDIA.cgFestival} alt="Petal Festival CG" referrerPolicy="no-referrer" className="aspect-video w-full object-cover" />
                      <div className="flex items-center justify-between p-3.5">
                        <div>
                          <h4 className="text-sm font-semibold">เทศกาลฝนกลีบดอกไม้แห่งเอเธเรียน</h4>
                          <p className="text-xs text-stone-600">ฉากเฉลิมฉลองร่วมกับชาวสหพันธ์</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveCg('festival')}
                          className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                        >
                          เล่นฉากซ้ำ
                        </button>
                      </div>
                    </div>
                  </div>

                  {activeCg && (
                    <div className="rounded-xl border border-stone-300 bg-stone-900 p-4 text-stone-100">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-medium text-amber-300 flex items-center gap-1.5">
                          <BookOpen className="h-3.5 w-3.5" />
                          <span>โหมดเล่นฉากความทรงจำซ้ำ (ไม่เปลี่ยนแปลงประวัติจริงในโลก)</span>
                        </span>
                        <button type="button" onClick={() => setActiveCg(null)} className="text-xs text-stone-300 hover:underline cursor-pointer">
                          ปิดฉาก
                        </button>
                      </div>
                      <img
                        src={activeCg === 'aurora' ? GENERATED_MEDIA.cgAurora : GENERATED_MEDIA.cgFestival}
                        alt="Replay CG"
                        referrerPolicy="no-referrer"
                        className="aspect-video w-full max-h-72 rounded-lg object-cover"
                      />
                      <p className="mt-3 text-sm leading-relaxed">
                        {activeCg === 'aurora'
                          ? '“ภายใต้แสงออโรร่าที่พาดผ่านท้องฟ้าลอยฟ้า วาฬสีครามว่ายผ่านช้าๆ คุณและคนสำคัญนั่งจิบชาร้อนเงียบๆ โดยไม่ต้องเอ่ยคำใด...”'
                          : '“กลีบดอกซากุระร่วงโปรยปรายกลางลานหินอ่อน เสียงดนตรีแห่งเทศกาลดังคลอไปกับแสงแดดอุ่นยามบ่าย...”'}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
