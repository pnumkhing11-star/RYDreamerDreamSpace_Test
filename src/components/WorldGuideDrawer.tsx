import React, { useState } from 'react';
import { BookMarked, Compass, MoonStar, Music, Search, Volume2, X } from 'lucide-react';
import { ISLANDS } from '../data/worldSeed';
import { FACTUAL_ASTRONOMICAL_CALENDAR_2026 } from '../logic/worldClock';
import type { BootstrapPayload, WorldSettings } from '../types/app';

interface WorldGuideDrawerProps {
  data: BootstrapPayload;
  onGuideTo: (x: number, y: number, label: string) => void;
  onFastTravel: (islandId: string) => void;
  onSaveSettings: (settings: WorldSettings) => Promise<void>;
  onClose: () => void;
}

const VOCAB_SEED = [
  { word: '浮空岛 (Fúkōng dǎo)', lang: 'ZH', meaningTh: 'เกาะลอยฟ้า', island: 'Jade Mist Pavilion' },
  { word: '星空 (Hoshizora)', lang: 'JA', meaningTh: 'ท้องฟ้าที่เต็มไปด้วยดวงดาว', island: 'Nocturne Conservatory' },
  { word: 'Customer Retention', lang: 'EN', meaningTh: 'การรักษาฐานลูกค้าให้กลับมาใช้บริการซ้ำ', island: 'Guild Academy' },
];

export const WorldGuideDrawer: React.FC<WorldGuideDrawerProps> = ({
  data,
  onGuideTo,
  onFastTravel,
  onSaveSettings,
  onClose,
}) => {
  const [tab, setTab] = useState<'search' | 'astro' | 'music' | 'learning'>('search');
  const [query, setQuery] = useState('');
  const [vocabList, setVocabList] = useState(VOCAB_SEED);
  const [newWord, setNewWord] = useState('');
  const [newMeaning, setNewMeaning] = useState('');
  const [synthPlaying, setSynthPlaying] = useState(false);

  const q = query.trim().toLowerCase();
  const matchedIslands = ISLANDS.filter(
    (i) => !q || i.nameTh.toLowerCase().includes(q) || i.nameEn.toLowerCase().includes(q)
  );
  const matchedChars = data.characters.filter(
    (c) => !q || c.name_th.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)
  );

  const playGentleChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const notes = [523.25, 659.25, 783.99, 1046.5];
      const vol = Math.max(0.02, data.worldState.settings.musicVolume * 0.12);
      setSynthPlaying(true);
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(vol, ctx.currentTime + idx * 0.18);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.18 + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.18);
        osc.stop(ctx.currentTime + idx * 0.18 + 0.6);
      });
      setTimeout(() => setSynthPlaying(false), 900);
    } catch {
      setSynthPlaying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-3 md:p-6" role="dialog" aria-modal="true" aria-label="แผนที่นำทาง ดาราศาสตร์ ดนตรี และการเรียนรู้">
      <div className="flex h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-stone-300 bg-[#faf6ee] text-stone-900 shadow-2xl">
        <header className="flex items-center justify-between border-b border-stone-300 bg-[#f2eadb] px-5 py-3.5">
          <h2 className="font-display text-lg font-bold">นำทางหมู่เกาะ, ดาราศาสตร์ 2026, เสียงดนตรี & คลังศัพท์</h2>
          <button type="button" onClick={onClose} aria-label="ปิดคู่มือโลก" className="rounded-lg border border-stone-300 bg-white p-1.5 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </header>

        <nav className="flex items-center gap-1 overflow-x-auto border-b border-stone-300 bg-[#f7f1e5] px-5 py-2">
          {(
            [
              ['search', 'ค้นหาและนำทาง', Compass],
              ['astro', 'ปฏิทินดาราศาสตร์ 2026', MoonStar],
              ['music', 'ดนตรีและเสียงบรรยากาศ', Music],
              ['learning', 'สมุดคำศัพท์ภาษา', BookMarked],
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
          {tab === 'search' && (
            <div className="space-y-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-500" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="ค้นหาชื่อเกาะ อาคาร หรือตัวละคร (เช่น อุตะ, เอเธเรียน)..."
                  aria-label="ค้นหาสถานที่หรือตัวละคร"
                  className="w-full rounded-lg border border-stone-300 bg-white py-2 pl-9 pr-3 text-sm"
                />
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {matchedIslands.map((isl) => (
                  <div key={isl.id} className="rounded-xl border border-stone-300 bg-white p-3.5 text-xs space-y-1.5">
                    <div className="flex items-center justify-between font-bold text-stone-900">
                      <span>{isl.nameTh}</span>
                      <button
                        type="button"
                        onClick={() => {
                          onFastTravel(isl.id);
                          onClose();
                        }}
                        className="rounded bg-stone-900 px-2.5 py-1 text-[11px] font-medium text-white cursor-pointer"
                      >
                        วาร์ปทันที
                      </button>
                    </div>
                    <p className="text-stone-600">{isl.theme} · การปกครอง: {isl.governance}</p>
                    <p className="text-stone-500">ดนตรีประจำเกาะ: {isl.musicIdentity}</p>
                  </div>
                ))}
              </div>

              <h3 className="text-xs font-bold text-stone-700">ตัวละคร ({matchedChars.length})</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {matchedChars.map((ch) => (
                  <div key={ch.id} className="flex items-center justify-between rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs">
                    <div>
                      <span className="font-semibold">{ch.name_th}</span>
                      <span className="text-stone-500"> · {ch.island_id}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onGuideTo(ch.x, ch.y, ch.name_th);
                        onClose();
                      }}
                      className="rounded border border-amber-700 px-2 py-1 text-[11px] font-medium text-amber-900 hover:bg-amber-50 cursor-pointer"
                    >
                      ปักหมุดนำทาง
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'astro' && (
            <div className="space-y-3">
              <p className="text-xs text-stone-600">
                อ้างอิงปฏิทินดาราศาสตร์จริงปี 2026 (เวลาไทย UTC+7) แยกชัดเจนจากปรากฏการณ์แฟนตาซี
              </p>
              {FACTUAL_ASTRONOMICAL_CALENDAR_2026.map((ev) => (
                <div key={ev.id} className="rounded-xl border border-stone-300 bg-white p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-stone-900">{ev.titleTh}</span>
                    <span className={ev.isFactual ? 'font-semibold text-emerald-800' : 'font-semibold text-purple-800'}>
                      {ev.isFactual ? 'เหตุการณ์ดาราศาสตร์จริง' : 'ปรากฏการณ์แฟนตาซีในเกม'}
                    </span>
                  </div>
                  <p className="mt-1 text-stone-600 tabular-nums">
                    วันที่ {ev.dateUtc} · ช่วงเวลา {ev.bangkokWindow} · จุดชมชัด: {ev.visibleFromIsland}
                  </p>
                </div>
              ))}
            </div>
          )}

          {tab === 'music' && (
            <div className="space-y-4 rounded-xl border border-stone-300 bg-white p-5 text-xs">
              <p className="text-stone-700">
                ควบคุมระดับเสียงแยกอิสระ (บทสนทนาตัวละครเป็นข้อความล้วน ไม่มีเสียงสังเคราะห์พูด)
              </p>
              {(
                [
                  ['musicVolume', 'ระดับเสียงดนตรีประจำเกาะ'],
                  ['ambienceVolume', 'ระดับเสียงบรรยากาศและสภาพอากาศ'],
                  ['sfxVolume', 'ระดับเสียงเอฟเฟกต์การกด'],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="space-y-1">
                  <div className="flex justify-between font-semibold">
                    <span>{label}</span>
                    <span className="tabular-nums">{Math.round(data.worldState.settings[key] * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={data.worldState.settings[key]}
                    onChange={(e) =>
                      onSaveSettings({ ...data.worldState.settings, [key]: Number(e.target.value) })
                    }
                    className="w-full"
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={playGentleChime}
                className="inline-flex items-center gap-2 rounded-lg bg-stone-900 px-4 py-2 font-semibold text-white cursor-pointer"
              >
                <Volume2 className="h-4 w-4" />
                <span>{synthPlaying ? 'กำลังเล่นทำนองกล่องดนตรี...' : 'ทดลองเล่นทำนองกล่องดนตรีต้นฉบับ (Web Audio)'}</span>
              </button>
            </div>
          )}

          {tab === 'learning' && (
            <div className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newWord.trim() || !newMeaning.trim()) return;
                  setVocabList([{ word: newWord.trim(), lang: 'CUSTOM', meaningTh: newMeaning.trim(), island: 'Personal Notebook' }, ...vocabList]);
                  setNewWord('');
                  setNewMeaning('');
                }}
                className="flex flex-col gap-2 sm:flex-row rounded-xl border border-stone-300 bg-white p-4"
              >
                <input value={newWord} onChange={(e) => setNewWord(e.target.value)} placeholder="คำศัพท์ (ไทย/อังกฤษ/จีน/ญี่ปุ่น)" className="flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs" />
                <input value={newMeaning} onChange={(e) => setNewMeaning(e.target.value)} placeholder="ความหมายภาษาไทย" className="flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs" />
                <button type="submit" className="rounded-lg bg-stone-900 px-4 py-1.5 text-xs font-semibold text-white cursor-pointer">เพิ่มคำศัพท์</button>
              </form>

              <div className="divide-y divide-stone-200 rounded-xl border border-stone-300 bg-white">
                {vocabList.map((v, idx) => (
                  <div key={idx} className="flex items-center justify-between px-4 py-3 text-xs">
                    <div>
                      <span className="font-bold text-stone-900">{v.word}</span>
                      <span className="text-stone-600"> — {v.meaningTh}</span>
                    </div>
                    <span className="text-stone-500">{v.lang} · {v.island}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
