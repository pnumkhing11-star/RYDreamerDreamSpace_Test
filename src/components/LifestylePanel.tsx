import { apiFetch } from '../api';
import React, { useState } from 'react';
import { Camera, CheckCircle2, Dices, Fish, Home, ListTodo, PawPrint, RotateCcw, Shirt, Sparkles, X } from 'lucide-react';
import { WARDROBE_OUTFITS } from '../data/worldSeed';
import type { AvatarState, BootstrapPayload, CompanionState, HomeBlueprintState, PetState, WorldSettings } from '../types/app';
import { HelpTooltip } from './HelpTooltip';

interface LifestylePanelProps {
  data: BootstrapPayload;
  initialTab?: string;
  onSaveWorld: (patch: Partial<{ avatar: AvatarState; homeBlueprint: HomeBlueprintState; settings: WorldSettings; pets: PetState[]; companion: CompanionState }>) => Promise<void>;
  onRefresh: () => Promise<void>;
  onCapturePhoto: (caption: string) => Promise<void>;
  onClose: () => void;
}

type LifeTab = 'todos' | 'home' | 'wardrobe' | 'pets' | 'minigames' | 'photos';

export const LifestylePanel: React.FC<LifestylePanelProps> = ({
  data,
  initialTab,
  onSaveWorld,
  onRefresh,
  onCapturePhoto,
  onClose,
}) => {
  const [tab, setTab] = useState<LifeTab>(
    initialTab === 'home' || initialTab === 'pets' || initialTab === 'minigames' ? initialTab : 'todos'
  );
  const [statusMsg, setStatusMsg] = useState('');

  // Personal To-do state
  const [todoTitle, setTodoTitle] = useState('');
  const [todoType, setTodoType] = useState<'ordinary' | 'art_warmup' | 'finished_art' | 'writing'>('ordinary');
  const [todoMinutes, setTodoMinutes] = useState(20);
  const [todoBaseline, setTodoBaseline] = useState(0);
  const [wordInputs, setWordInputs] = useState<Record<string, number>>({});
  const [artEvidenceChecked, setArtEvidenceChecked] = useState<Record<string, boolean>>({});

  // Home design assistant state
  const [roomPrompt, setRoomPrompt] = useState('');
  const [photoCaption, setPhotoCaption] = useState('มุมสงบบนหมู่เกาะลอยฟ้า');

  // Minigames state
  const [memoryCards, setMemoryCards] = useState(() =>
    ['🐋', '🌸', '🏛️', '🏮', '🐋', '🌸', '🏛️', '🏮'].sort(() => Math.random() - 0.5).map((icon, idx) => ({
      id: idx,
      icon,
      flipped: false,
      matched: false,
    }))
  );
  const [firstPick, setFirstPick] = useState<number | null>(null);
  const [fishingResult, setFishingResult] = useState<string>('');
  const [diceOutcome, setDiceOutcome] = useState<string>('');

  const personalCoin = data.ledgers.find((l) => l.id === 'personal_coin')?.balance ?? 0;

  const handleAddTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/todos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: todoTitle,
        taskType: todoType,
        estimatedMinutes: todoMinutes,
        baselineWords: todoBaseline,
      }),
    });
    if (res.ok) {
      setTodoTitle('');
      setStatusMsg('เพิ่มภารกิจส่วนตัวแล้ว (แยกจากงาน AI Agency)');
      await onRefresh();
    }
  };

  const handleCompleteTodo = async (todoId: string, type: string) => {
    const res = await apiFetch(`/api/todos/${todoId}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        hasImageEvidence: Boolean(artEvidenceChecked[todoId]),
        currentWords: wordInputs[todoId],
      }),
    });
    const json = (await res.json()) as { error?: string; expReward?: number; coinReward?: number };
    if (!res.ok) {
      setStatusMsg(json.error || 'ยังไม่ผ่านเงื่อนไขการตรวจรับรางวัล');
      return;
    }
    setStatusMsg(`สำเร็จ (${type})! ได้รับ +${json.expReward} EXP และ +${json.coinReward} เหรียญสมมติ`);
    await onRefresh();
  };

  const handleProposeRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomPrompt.trim()) return;
    const proposedRoom = {
      id: `room_${Date.now()}`,
      nameTh: roomPrompt.trim(),
      w: 5,
      h: 4,
      style: 'Storybook Cozy Atelier',
      approved: false,
    };
    await onSaveWorld({
      homeBlueprint: {
        ...data.worldState.homeBlueprint,
        pendingProposal: {
          prompt: roomPrompt.trim(),
          proposedRoom,
          estimatedCostCoin: 250,
          materials: ['หินอ่อนเอเธเรียน', 'ไม้ซีดาร์อุ่น', 'กระจกสีเรืองแสง'],
          buildMinutes: 15,
        },
      },
    });
    setRoomPrompt('');
    setStatusMsg('ผู้ช่วยออกแบบสร้างแบบแปลน 2D แล้ว กรุณาตรวจสอบค่าใช้จ่ายสมมติและกดอนุมัติก่อนก่อสร้าง');
    await onRefresh();
  };

  const handleApproveBuild = async () => {
    const prop = data.worldState.homeBlueprint.pendingProposal;
    if (!prop) return;
    const spendRes = await apiFetch('/api/economy/purchase', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        itemName: `ก่อสร้าง ${prop.proposedRoom.nameTh}`,
        cost: prop.estimatedCostCoin,
        toLedger: 'federation_treasury',
      }),
    });
    if (!spendRes.ok) {
      const err = (await spendRes.json()) as { error?: string };
      setStatusMsg(err.error || 'เหรียญสมมติไม่พอ');
      return;
    }
    const prev = [...data.worldState.homeBlueprint.rooms];
    await onSaveWorld({
      homeBlueprint: {
        rooms: [...prev, { ...prop.proposedRoom, approved: true }],
        pendingProposal: null,
        previousSnapshot: prev,
      },
    });
    setStatusMsg('อนุมัติและก่อสร้างห้องใหม่เรียบร้อย! (สามารถย้อนกลับแบบเดิมได้)');
    await onRefresh();
  };

  const handleRollbackHome = async () => {
    const prev = data.worldState.homeBlueprint.previousSnapshot;
    if (!prev) return;
    await onSaveWorld({
      homeBlueprint: {
        rooms: prev,
        pendingProposal: null,
        previousSnapshot: null,
      },
    });
    setStatusMsg('ย้อนกลับผังบ้านเป็นเวอร์ชันก่อนหน้าเรียบร้อยแล้ว');
    await onRefresh();
  };

  const handleFlipCard = (idx: number) => {
    const card = memoryCards[idx];
    if (card.flipped || card.matched) return;
    const next = memoryCards.map((c, i) => (i === idx ? { ...c, flipped: true } : c));
    setMemoryCards(next);
    if (firstPick === null) {
      setFirstPick(idx);
    } else {
      const first = next[firstPick];
      if (first.icon === card.icon) {
        setMemoryCards(next.map((c, i) => (i === idx || i === firstPick ? { ...c, matched: true } : c)));
        setFirstPick(null);
      } else {
        const prevPick = firstPick;
        setFirstPick(null);
        setTimeout(() => {
          setMemoryCards((cur) => cur.map((c, i) => (i === idx || i === prevPick ? { ...c, flipped: false } : c)));
        }, 550);
      }
    }
  };

  const handleFish = () => {
    const catches = ['ปลาคริสตัลสายหมอก', 'หอยมุกแสงจันทร์', 'ปะการังดาวตก', 'ปลาคาร์ปเมฆา'];
    const pick = catches[Math.floor(Math.random() * catches.length)];
    setFishingResult(`ตกได้: ${pick}! บันทึกลงสมุดธรรมชาติแล้ว`);
  };

  const handleRollDice = async () => {
    const roll = 1 + Math.floor(Math.random() * 6);
    if (roll >= 4) {
      setDiceOutcome(`ทอยได้ ${roll} แต้ม (ชนะ!) · สนุกกับเหรียญสมมติล้วนๆ`);
    } else {
      const res = await apiFetch('/api/economy/purchase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemName: 'มินิเกมลูกเต๋า (จำกัดวงเงิน 20)', cost: 20, toLedger: 'federation_treasury' }),
      });
      setDiceOutcome(res.ok ? `ทอยได้ ${roll} แต้ม (เสียค่าธรรมเนียมจำลอง 20 เหรียญ)` : 'เหรียญไม่พอ');
      await onRefresh();
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-3 md:p-6" role="dialog" aria-modal="true" aria-label="บ้านส่วนตัว กิจวัตร และมินิเกม">
      <div className="flex h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-stone-300 bg-[#faf6ee] text-stone-900 shadow-2xl">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-300 bg-[#f2eadb] px-5 py-3.5">
          <div>
            <div className="flex items-center gap-2 text-xs text-stone-600 tabular-nums">
              <span>Level {data.worldState.avatar.level}</span>
              <span aria-hidden="true">·</span>
              <span>EXP {data.worldState.avatar.exp}</span>
              <span aria-hidden="true">·</span>
              <span>เหรียญจำลอง {personalCoin} (แยกจากงบ AI Agency)</span>
            </div>
            <h2 className="font-display text-xl font-bold">เรือนพักส่วนตัว, กิจวัตร RPG และไลฟ์สไตล์</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างไลฟ์สไตล์"
            className="rounded-lg border border-stone-300 bg-white p-2 text-stone-700 hover:bg-stone-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <nav className="flex items-center gap-1 overflow-x-auto border-b border-stone-300 bg-[#f7f1e5] px-5 py-2">
          {(
            [
              ['todos', 'ภารกิจส่วนตัว RPG', ListTodo],
              ['home', 'ออกแบบบ้าน 2D', Home],
              ['wardrobe', 'อวาตาร์ & ตู้เสื้อผ้า', Shirt],
              ['pets', 'คู่หูและสัตว์เลี้ยง', PawPrint],
              ['minigames', 'มินิเกม 4 หมวด', Dices],
              ['photos', `อัลบั้มภาพ (${data.worldState.photos.length})`, Camera],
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

        {statusMsg && (
          <div role="status" className="border-b border-amber-200 bg-amber-50 px-5 py-2 text-xs font-medium text-amber-950">
            {statusMsg}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'todos' && (
            <div className="grid gap-6 md:grid-cols-5">
              <form onSubmit={handleAddTodo} className="md:col-span-2 space-y-3 rounded-xl border border-stone-300 bg-white p-4">
                <h3 className="text-sm font-semibold">เพิ่มภารกิจชีวิตประจำวัน</h3>
                <div>
                  <label htmlFor="todo-title" className="block text-xs font-semibold mb-1">ชื่อภารกิจ</label>
                  <input
                    id="todo-title"
                    value={todoTitle}
                    onChange={(e) => setTodoTitle(e.target.value)}
                    placeholder="เช่น ท่องศัพท์จีน 20 นาที / วาดภาพ"
                    required
                    className="w-full rounded-lg border border-stone-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="todo-type" className="block text-xs font-semibold mb-1">ประเภทการตรวจรับ</label>
                  <select
                    id="todo-type"
                    value={todoType}
                    onChange={(e) => setTodoType(e.target.value as typeof todoType)}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs"
                  >
                    <option value="ordinary">งานทั่วไป (กดสำเร็จได้เอง)</option>
                    <option value="art_warmup">วอร์มอัปศิลปะ (รับรางวัลทันที)</option>
                    <option value="finished_art">งานวาดสมบูรณ์ (ต้องแนบหลักฐานภาพ)</option>
                    <option value="writing">งานเขียน (นับเฉพาะคำใหม่จากฐานเดิม)</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="todo-mins" className="block text-xs font-semibold mb-1">เวลา (นาที)</label>
                    <input
                      id="todo-mins"
                      type="number"
                      min={5}
                      max={240}
                      value={todoMinutes}
                      onChange={(e) => setTodoMinutes(Number(e.target.value))}
                      className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs tabular-nums"
                    />
                  </div>
                  {todoType === 'writing' && (
                    <div>
                      <label htmlFor="todo-base" className="block text-xs font-semibold mb-1">คำเดิม (Baseline)</label>
                      <input
                        id="todo-base"
                        type="number"
                        min={0}
                        value={todoBaseline}
                        onChange={(e) => setTodoBaseline(Number(e.target.value))}
                        className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs tabular-nums"
                      />
                    </div>
                  )}
                </div>
                <button type="submit" className="w-full rounded-lg bg-stone-900 py-2 text-xs font-semibold text-white cursor-pointer">
                  สร้างภารกิจ
                </button>
              </form>

              <div className="md:col-span-3 space-y-3">
                {data.todos.map((t) => (
                  <div key={t.id} className="rounded-xl border border-stone-300 bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-semibold">{t.title}</h4>
                        <p className="text-xs text-stone-600 tabular-nums">
                          {t.task_type} · +{t.exp_reward} EXP · +{t.coin_reward} เหรียญสมมติ
                        </p>
                      </div>
                      {t.status === 'completed' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-4 w-4" /> เสร็จสมบูรณ์
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleCompleteTodo(t.id, t.task_type)}
                          className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                        >
                          ตรวจรับรางวัล
                        </button>
                      )}
                    </div>
                    {t.status === 'pending' && t.task_type === 'finished_art' && (
                      <label className="mt-2 flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(artEvidenceChecked[t.id])}
                          onChange={(e) => setArtEvidenceChecked({ ...artEvidenceChecked, [t.id]: e.target.checked })}
                        />
                        <span>แนบภาพหลักฐานงานวาดสมบูรณ์แล้ว</span>
                      </label>
                    )}
                    {t.status === 'pending' && t.task_type === 'writing' && (
                      <div className="mt-2 flex items-center gap-2 text-xs">
                        <span className="text-stone-600 tabular-nums">ฐานเดิม {t.baseline_words} คำ → ยอดคำปัจจุบัน:</span>
                        <input
                          type="number"
                          value={wordInputs[t.id] ?? t.baseline_words}
                          onChange={(e) => setWordInputs({ ...wordInputs, [t.id]: Number(e.target.value) })}
                          className="w-24 rounded border border-stone-300 px-2 py-1 text-xs tabular-nums"
                        />
                      </div>
                    )}
                    <p className="mt-1.5 text-[11px] text-stone-500">{t.evidence_note}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'home' && (
            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-4 rounded-xl border border-stone-300 bg-white p-5">
                <h3 className="text-sm font-semibold">ผู้ช่วยออกแบบบ้าน (2D Blueprint Assistant)</h3>
                <form onSubmit={handleProposeRoom} className="flex gap-2">
                  <input
                    value={roomPrompt}
                    onChange={(e) => setRoomPrompt(e.target.value)}
                    placeholder="บรรยายห้องที่อยากสร้าง เช่น ห้องดนตรีกระจกชมดาว"
                    className="flex-1 rounded-lg border border-stone-300 px-3 py-2 text-xs"
                  />
                  <button type="submit" className="rounded-lg bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer">
                    สร้างแบบแปลน
                  </button>
                </form>

                {data.worldState.homeBlueprint.pendingProposal && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs space-y-2">
                    <p className="font-bold text-amber-950">
                      ข้อเสนอแบบแปลน: {data.worldState.homeBlueprint.pendingProposal.proposedRoom.nameTh}
                    </p>
                    <p className="tabular-nums">
                      ขนาด 2D: {data.worldState.homeBlueprint.pendingProposal.proposedRoom.w}m ×{' '}
                      {data.worldState.homeBlueprint.pendingProposal.proposedRoom.h}m · ค่าก่อสร้างสมมติ:{' '}
                      {data.worldState.homeBlueprint.pendingProposal.estimatedCostCoin} เหรียญ
                    </p>
                    <p>วัสดุ: {data.worldState.homeBlueprint.pendingProposal.materials.join(', ')}</p>
                    <button
                      type="button"
                      onClick={handleApproveBuild}
                      className="rounded-lg bg-emerald-700 px-3 py-1.5 font-semibold text-white cursor-pointer"
                    >
                      อนุมัติหักเหรียญสมมติและเริ่มก่อสร้าง
                    </button>
                  </div>
                )}

                {data.worldState.homeBlueprint.previousSnapshot && (
                  <button
                    type="button"
                    onClick={handleRollbackHome}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium hover:bg-stone-100 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> ย้อนกลับผังบ้านเวอร์ชันก่อนหน้า
                  </button>
                )}
              </div>

              <div className="rounded-xl border border-stone-300 bg-white p-5">
                <h3 className="text-sm font-semibold mb-3">แบบแปลน Top-Down 2D ปัจจุบัน</h3>
                <div className="grid grid-cols-2 gap-3 rounded-lg border border-stone-200 bg-[#f6f1e6] p-4">
                  {data.worldState.homeBlueprint.rooms.map((r) => (
                    <div
                      key={r.id}
                      className="flex flex-col justify-between rounded border-2 border-stone-700 bg-white p-3"
                      style={{ minHeight: `${r.h * 20}px` }}
                    >
                      <span className="text-xs font-bold text-stone-900">{r.nameTh}</span>
                      <span className="text-[11px] text-stone-500 tabular-nums">
                        {r.w}m × {r.h}m · {r.style}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'wardrobe' && (
            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-4 rounded-xl border border-stone-300 bg-white p-5">
                <h3 className="text-sm font-semibold">ปรับแต่งลักษณะอวาตาร์</h3>
                <div className="grid gap-3 sm:grid-cols-2 text-xs">
                  <div>
                    <label htmlFor="av-name" className="block font-semibold mb-1">ชื่ออวาตาร์</label>
                    <input
                      id="av-name"
                      value={data.worldState.avatar.name}
                      onChange={(e) => onSaveWorld({ avatar: { ...data.worldState.avatar, name: e.target.value } })}
                      className="w-full rounded-lg border border-stone-300 px-3 py-1.5"
                    />
                  </div>
                  <div>
                    <label htmlFor="av-trait" className="block font-semibold mb-1">ลักษณะแฟนตาซี</label>
                    <select
                      id="av-trait"
                      value={data.worldState.avatar.fantasyTrait}
                      onChange={(e) =>
                        onSaveWorld({
                          avatar: { ...data.worldState.avatar, fantasyTrait: e.target.value as AvatarState['fantasyTrait'] },
                        })
                      }
                      className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5"
                    >
                      <option value="celestial_wings">ปีกนางฟ้า/สวรรค์</option>
                      <option value="elf_ears">หูเอลฟ์</option>
                      <option value="fox_tail">หางจิ้งจอก</option>
                      <option value="crystal_horns">เขาคริสตัล</option>
                      <option value="none">มนุษย์ธรรมดา</option>
                    </select>
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={data.worldState.avatar.outfitLocked}
                    onChange={(e) =>
                      onSaveWorld({ avatar: { ...data.worldState.avatar, outfitLocked: e.target.checked } })
                    }
                  />
                  <span>ล็อกชุดนี้ไว้ (ไม่เปลี่ยนอัตโนมัติตามสภาพอากาศ)</span>
                </label>
              </div>

              <div className="space-y-2.5 rounded-xl border border-stone-300 bg-white p-5">
                <h3 className="text-sm font-semibold">ตู้เสื้อผ้า (ไม่มีกาชาบังคับสุ่ม)</h3>
                {WARDROBE_OUTFITS.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() =>
                      onSaveWorld({ avatar: { ...data.worldState.avatar, outfitId: o.id } })
                    }
                    className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-xs cursor-pointer ${
                      data.worldState.avatar.outfitId === o.id
                        ? 'border-stone-900 bg-stone-900 text-white'
                        : 'border-stone-200 bg-stone-50 hover:bg-stone-100'
                    }`}
                  >
                    <span className="flex items-center gap-2 font-medium">
                      <span className="inline-block h-3.5 w-3.5 rounded-sm border border-black/20" style={{ backgroundColor: o.color }} />
                      {o.nameTh}
                    </span>
                    <span className="opacity-75">{o.category}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === 'pets' && (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-stone-300 bg-white p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-amber-600" />
                    <span>คู่หูเวทมนตร์: {data.worldState.companion.name}</span>
                  </h3>
                  <span className="text-xs text-emerald-700 font-medium">ไม่มีระบบป่วย/ความผูกพันลดลง</span>
                </div>
                <p className="text-xs text-stone-600">
                  สายพันธุ์: {data.worldState.companion.species} · อารมณ์: {data.worldState.companion.mood}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await onSaveWorld({
                        companion: {
                          ...data.worldState.companion,
                          mood: 'มีความสุขมาก (เพิ่งได้รับการลูบหัว)',
                        },
                      });
                      setStatusMsg('คุณลูบหัวและกอด Lumi เบาๆ');
                    }}
                    className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                  >
                    ลูบหัว & กอด
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onSaveWorld({
                        companion: {
                          ...data.worldState.companion,
                          treatsGiven: data.worldState.companion.treatsGiven + 1,
                          mood: 'กำลังเคี้ยวขนมดวงดาวอย่างเอร็ดอร่อย',
                        },
                      });
                      setStatusMsg('ให้ขนมดวงดาวกับ Lumi แล้ว (ไม่บังคับให้อาหารทุกวัน)');
                    }}
                    className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium cursor-pointer"
                  >
                    ให้ขนมเสริม ({data.worldState.companion.treatsGiven})
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-stone-300 bg-white p-5 space-y-2.5">
                <h3 className="text-sm font-semibold">สัตว์เลี้ยงในสวนบ้านส่วนตัว</h3>
                {data.worldState.pets.map((p) => (
                  <div key={p.id} className="rounded-lg border border-stone-200 bg-stone-50 p-3 text-xs">
                    <div className="flex justify-between font-semibold">
                      <span>{p.name} ({p.species})</span>
                      <span className="text-emerald-700 tabular-nums">ผูกพัน {p.bond}%</span>
                    </div>
                    <p className="mt-1 text-stone-600">{p.habitat} · {p.note}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'minigames' && (
            <div className="grid gap-5 md:grid-cols-3">
              {/* Brain Game */}
              <div className="rounded-xl border border-stone-300 bg-white p-4 space-y-3">
                <h3 className="text-sm font-semibold">1. เกมฝึกสมอง: จับคู่สัญลักษณ์</h3>
                <div className="grid grid-cols-4 gap-2">
                  {memoryCards.map((c, idx) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleFlipCard(idx)}
                      className="h-12 rounded-lg border border-stone-300 bg-[#f6f1e6] text-lg font-bold hover:bg-amber-50 cursor-pointer"
                    >
                      {c.flipped || c.matched ? c.icon : '?'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Collection Game */}
              <div className="rounded-xl border border-stone-300 bg-white p-4 space-y-3">
                <h3 className="text-sm font-semibold flex items-center gap-1.5">
                  <Fish className="h-4 w-4 text-sky-700" />
                  <span>2. เกมสะสม: ตกปลาน่านฟ้า</span>
                </h3>
                <p className="text-xs text-stone-600">เหวี่ยงเบ็ดริมท่าเรือเพื่อสะสมสัตว์น้ำลงบันทึก</p>
                <button
                  type="button"
                  onClick={handleFish}
                  className="w-full rounded-lg bg-sky-800 py-2 text-xs font-semibold text-white hover:bg-sky-900 cursor-pointer"
                >
                  เหวี่ยงเบ็ดตกปลา
                </button>
                {fishingResult && <p className="text-xs font-medium text-sky-900">{fishingResult}</p>}
              </div>

              {/* Chance Game with disable toggle */}
              <div className="rounded-xl border border-stone-300 bg-white p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">3. เสี่ยงทายลูกเต๋า</h3>
                  <HelpTooltip tipKey="chance_toggle" />
                </div>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={data.worldState.settings.chanceGamesEnabled}
                    onChange={(e) =>
                      onSaveWorld({
                        settings: { ...data.worldState.settings, chanceGamesEnabled: e.target.checked },
                      })
                    }
                  />
                  <span>เปิดใช้งานหมวดเสี่ยงทาย (เหรียญสมมติเท่านั้น)</span>
                </label>
                {data.worldState.settings.chanceGamesEnabled ? (
                  <>
                    <button
                      type="button"
                      onClick={handleRollDice}
                      className="w-full rounded-lg bg-amber-700 py-2 text-xs font-semibold text-white cursor-pointer"
                    >
                      ทอยลูกเต๋า (จำกัดไม่เกิน 20 เหรียญ)
                    </button>
                    {diceOutcome && <p className="text-xs text-stone-700">{diceOutcome}</p>}
                  </>
                ) : (
                  <p className="text-xs text-stone-500">หมวดเสี่ยงทายถูกปิดใช้งานตามความต้องการของคุณแล้ว</p>
                )}
              </div>
            </div>
          )}

          {tab === 'photos' && (
            <div className="space-y-4">
              <div className="flex flex-col gap-2 sm:flex-row rounded-xl border border-stone-300 bg-white p-4">
                <input
                  value={photoCaption}
                  onChange={(e) => setPhotoCaption(e.target.value)}
                  placeholder="คำบรรยายภาพถ่าย..."
                  className="flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-sm"
                />
                <button
                  type="button"
                  onClick={async () => {
                    await onCapturePhoto(photoCaption);
                    setStatusMsg('บันทึกภาพถ่ายจากแผนที่โลกเข้าสู่อัลบั้มส่วนตัวแล้ว');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>ถ่ายภาพฉากปัจจุบัน</span>
                </button>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {data.worldState.photos.map((ph) => (
                  <figure key={ph.id} className="overflow-hidden rounded-xl border border-stone-300 bg-white">
                    <img src={ph.dataUrl} alt={ph.caption} className="aspect-video w-full object-cover" />
                    <figcaption className="p-3 text-xs">
                      <p className="font-semibold text-stone-900">{ph.caption}</p>
                      <p className="text-stone-500">{ph.islandId} · {ph.weather} · {ph.takenAt.slice(0, 10)}</p>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
