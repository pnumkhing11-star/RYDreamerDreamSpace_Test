import { apiFetch, setApiToken, setUnauthorizedHandler } from './api';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Briefcase,
  Camera,
  Compass,
  HardDriveDownload,
  Home,
  Navigation,
  Pause,
  Play,
  Shield,
  Sparkles,
  Users,
} from 'lucide-react';
import { ISLANDS, WEATHER_OPTIONS } from './data/worldSeed';
import { TRANSLATIONS, type UILanguage } from './i18n/translations';
import {
  advanceWorldClock,
  formatBangkokRealTime,
  formatSimClock,
  getBangkokMinutes,
  recommendOutfitForWeather,
  type WeatherType,
} from './logic/worldClock';
import type { BootstrapPayload, CharacterRecord, WorldStateData } from './types/app';
import { AgencyPanel } from './components/AgencyPanel';
import { AuthModal } from './components/AuthModal';
import { BackupModal } from './components/BackupModal';
import { BusinessSimulatorPanel } from './components/BusinessSimulatorPanel';
import { CharacterModal } from './components/CharacterModal';
import { HelpTooltip } from './components/HelpTooltip';
import { LifestylePanel } from './components/LifestylePanel';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { PHOTO_LIMIT, PhotoMode } from './components/PhotoMode';
import { TitleScreen } from './components/TitleScreen';
import { WorldCanvas, type WorldCanvasHandle } from './components/WorldCanvas';
import { WorldGuideDrawer } from './components/WorldGuideDrawer';

type ActivePanel =
  | null
  | { kind: 'agency'; subTab?: string }
  | { kind: 'characters'; characterId?: string }
  | { kind: 'lifestyle'; subTab?: string }
  | { kind: 'business'; subTab?: string }
  | { kind: 'backup' }
  | { kind: 'guide' };

export default function App() {
  const autostart =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('autostart') === '1';

  const [screenState, setScreenState] = useState<'title' | 'playing'>('title');
  // ?autostart=1 skips the title screen, but only after the passcode is verified.
  const enterAfterAuth = useRef(autostart);
  const [titleLanguage, setTitleLanguage] = useState<UILanguage>('th');
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loadError, setLoadError] = useState<string>('');
  const [exploreMode, setExploreMode] = useState<'free' | 'avatar'>('free');
  const [activePanel, setActivePanel] = useState<ActivePanel>(null);
  const [guidedTarget, setGuidedTarget] = useState<{ x: number; y: number; label: string } | null>(null);
  const [bangkokNow, setBangkokNow] = useState<string>(() => formatBangkokRealTime());

  // Security Auth state (Bearer token stored strictly in React memory, never localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<{ claimed: boolean; configuredViaEnv: boolean }>({
    claimed: false,
    configuredViaEnv: false,
  });
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Local smooth world clock state
  const [simMinutes, setSimMinutes] = useState<number>(540);
  const [dayCount, setDayCount] = useState<number>(1);
  const [timeScale, setTimeScale] = useState<0 | 1 | 2 | 4 | 8>(1);
  const [paused, setPaused] = useState<boolean>(false);
  const [bangkokMinutes, setBangkokMinutes] = useState<number>(() => getBangkokMinutes());
  // The saved clock is read once per load (and again after a restore). Later refreshes must
  // not rewind the running clock to the last saved value.
  const clockLoaded = useRef(false);

  const [photoMode, setPhotoMode] = useState(false);
  const [hidePhotoLabels, setHidePhotoLabels] = useState(true);
  const [saveError, setSaveError] = useState('');

  const canvasRef = useRef<WorldCanvasHandle | null>(null);

  const refreshData = useCallback(async () => {
    try {
      const bootRes = await apiFetch('/api/bootstrap');
      if (bootRes.status === 401) return;
      if (!bootRes.ok) throw new Error('ไม่สามารถโหลดข้อมูลโลกได้');
      const boot = (await bootRes.json()) as BootstrapPayload;
      setLoadError('');
      setData(boot);
      if (!clockLoaded.current) {
        clockLoaded.current = true;
        setSimMinutes(boot.worldState.simMinutes);
        setDayCount(boot.worldState.dayCount);
        setTimeScale(boot.worldState.timeScale || 1);
        setPaused(boot.worldState.paused);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Load failed');
    }
  }, []);

  // Only the passcode status is public. World data loads after the passcode is verified.
  const loadAuthStatus = useCallback(async () => {
    try {
      const res = await apiFetch('/api/auth/status');
      if (!res.ok) throw new Error('ไม่สามารถติดต่อเซิร์ฟเวอร์ได้');
      setAuthStatus((await res.json()) as { claimed: boolean; configuredViaEnv: boolean });
      setLoadError('');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Load failed');
    }
  }, []);

  useEffect(() => {
    loadAuthStatus();
  }, [loadAuthStatus]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      // Session expired or the server restarted: ask for the passcode again.
      setApiToken(null);
      setAuthToken(null);
      setShowAuthModal(true);
    });
  }, []);

  const handleAuthSuccess = async (token: string) => {
    setApiToken(token);
    setAuthToken(token);
    setAuthStatus((s) => ({ ...s, claimed: true }));
    setShowAuthModal(false);
    await refreshData();
    if (enterAfterAuth.current) {
      enterAfterAuth.current = false;
      setScreenState('playing');
    }
  };

  const handleStart = () => {
    if (authToken && data) {
      setScreenState('playing');
      return;
    }
    enterAfterAuth.current = true;
    setShowAuthModal(true);
  };

  const authModal = showAuthModal && (
    <AuthModal
      claimed={authStatus.claimed}
      configuredViaEnv={authStatus.configuredViaEnv}
      onSuccess={handleAuthSuccess}
      onClose={() => setShowAuthModal(false)}
    />
  );

  useEffect(() => {
    document.body.dataset.state = screenState;
  }, [screenState]);

  // Real Bangkok clock & hybrid simulated world clock ticker
  useEffect(() => {
    const id = setInterval(() => {
      setBangkokNow(formatBangkokRealTime());
      setBangkokMinutes(getBangkokMinutes());
      if (screenState !== 'playing' || !data || data.worldState.settings.clockMode !== 'simulated') return;
      setSimMinutes((prevMin) => {
        const res = advanceWorldClock(
          {
            simMinutes: prevMin,
            dayCount,
            timeScale,
            paused,
            weather: data.worldState.weather,
            season: data.worldState.season,
          },
          1
        );
        if (res.nextClock.dayCount !== dayCount) setDayCount(res.nextClock.dayCount);
        return res.nextClock.simMinutes;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [screenState, data, dayCount, timeScale, paused]);

  /** Saves part of the world. Resolves to an error message, or null on success. */
  const putWorldPatch = useCallback(async (patch: Partial<WorldStateData>): Promise<string | null> => {
    try {
      const res = await apiFetch('/api/world/state', { method: 'PUT', body: JSON.stringify(patch) });
      if (res.ok) return null;
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      return body.error || `บันทึกไม่สำเร็จ (${res.status})`;
    } catch {
      return 'ติดต่อเซิร์ฟเวอร์ไม่ได้';
    }
  }, []);

  const saveWorldPatch = useCallback(
    async (patch: Partial<WorldStateData>) => {
      setData((prev) => (prev ? { ...prev, worldState: { ...prev.worldState, ...patch } } : prev));
      const error = await putWorldPatch(patch);
      setSaveError(error ? `การเปลี่ยนแปลงล่าสุดยังไม่ถูกบันทึก: ${error}` : '');
    },
    [putWorldPatch]
  );

  const clockMode = data?.worldState.settings.clockMode ?? 'realtime';
  const shownMinutes = clockMode === 'realtime' ? bangkokMinutes : simMinutes;

  // Persist the simulated clock now and then, and when the tab is hidden.
  const clockRef = useRef({ simMinutes, dayCount, timeScale, paused });
  clockRef.current = { simMinutes, dayCount, timeScale, paused };
  useEffect(() => {
    if (screenState !== 'playing' || !authToken || clockMode !== 'simulated') return;
    const persist = () => {
      if (clockLoaded.current) putWorldPatch(clockRef.current);
    };
    const id = setInterval(persist, 15000);
    const onHide = () => {
      if (document.visibilityState === 'hidden') persist();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [screenState, authToken, clockMode, putWorldPatch]);

  /** Choosing a speed or pausing switches to the simulated clock, starting from what is on screen. */
  const applySimClock = (next: { timeScale: 0 | 1 | 2 | 4 | 8; paused: boolean }) => {
    if (!data) return;
    const minutes = shownMinutes;
    setSimMinutes(minutes);
    setTimeScale(next.timeScale);
    setPaused(next.paused);
    saveWorldPatch({
      ...next,
      simMinutes: minutes,
      dayCount,
      settings: { ...data.worldState.settings, clockMode: 'simulated' },
    });
  };

  const followRealTime = () => {
    if (!data) return;
    saveWorldPatch({
      ...clockRef.current,
      settings: { ...data.worldState.settings, clockMode: 'realtime' },
    });
  };

  const reloadAfterRestore = async () => {
    clockLoaded.current = false;
    await refreshData();
  };

  const openPhotoMode = () => {
    setActivePanel(null);
    setPhotoMode(true);
  };

  const exitPhotoMode = useCallback(() => setPhotoMode(false), []);

  const handleWeatherChange = async (weather: WeatherType) => {
    if (!data) return;
    const nextOutfit = recommendOutfitForWeather(
      weather,
      data.worldState.avatar.outfitLocked,
      data.worldState.avatar.outfitId
    );
    await saveWorldPatch({
      weather,
      avatar: { ...data.worldState.avatar, outfitId: nextOutfit },
    });
  };

  const handleFastTravel = async (islandId: string) => {
    const isl = ISLANDS.find((i) => i.id === islandId);
    if (!isl || !data) return;
    canvasRef.current?.focusIsland(islandId);
    await saveWorldPatch({
      activeIslandId: islandId,
      avatar: { ...data.worldState.avatar, x: isl.x, y: isl.y + 12 },
    });
  };

  /** The photo only appears in the album after the server has accepted it. */
  const handleSavePhoto = async (dataUrl: string, caption: string): Promise<string | null> => {
    if (!data) return 'ยังโหลดข้อมูลไม่เสร็จ';
    const photos = [
      {
        id: `photo_${Date.now()}`,
        caption,
        islandId: data.worldState.activeIslandId,
        weather: data.worldState.weather,
        dataUrl,
        takenAt: new Date().toISOString(),
      },
      ...data.worldState.photos,
    ].slice(0, PHOTO_LIMIT);
    const error = await putWorldPatch({ photos });
    if (!error) {
      setData((prev) => (prev ? { ...prev, worldState: { ...prev.worldState, photos } } : prev));
    }
    return error;
  };

  const language: UILanguage = data?.worldState.settings.language || titleLanguage;
  const t = TRANSLATIONS[language];

  if (loadError) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#faf6ee] p-6 text-stone-900">
        <p className="text-base font-semibold">{loadError}</p>
        <button
          type="button"
          onClick={() => (authToken ? refreshData() : loadAuthStatus())}
          className="mt-3 rounded-lg bg-stone-900 px-4 py-2 text-sm text-white cursor-pointer"
        >
          ลองใหม่อีกครั้ง
        </button>
      </div>
    );
  }

  if (screenState === 'title' || !data) {
    return (
      <>
        <TitleScreen
          language={language}
          onChangeLanguage={(lang) => {
            setTitleLanguage(lang);
            if (data) saveWorldPatch({ settings: { ...data.worldState.settings, language: lang } });
          }}
          onStart={handleStart}
          authClaimed={authStatus.claimed}
          authenticated={Boolean(authToken)}
          onOpenAuth={() => setShowAuthModal(true)}
        />
        {authModal}
        <OfflineIndicator />
      </>
    );
  }

  const personalCoin = data.ledgers.find((l) => l.id === 'personal_coin')?.balance ?? 0;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#2b3f5c] select-none">
      {/* Isolated full-bleed 2.5D Pixel Canvas */}
      <WorldCanvas
        ref={canvasRef}
        mode={photoMode ? 'free' : exploreMode}
        photoMode={photoMode}
        hideLabels={photoMode && hidePhotoLabels}
        activeIslandId={data.worldState.activeIslandId}
        simMinutes={shownMinutes}
        weather={data.worldState.weather}
        avatar={data.worldState.avatar}
        companion={data.worldState.companion}
        characters={data.characters}
        guidedTarget={guidedTarget}
        pausedByModal={activePanel !== null || showAuthModal}
        onSelectBuilding={(panel, subTab) => {
          if (panel === 'agency') setActivePanel({ kind: 'agency', subTab });
          else if (panel === 'lifestyle') setActivePanel({ kind: 'lifestyle', subTab });
          else if (panel === 'business') setActivePanel({ kind: 'business', subTab });
          else if (panel === 'characters') setActivePanel({ kind: 'characters' });
          else if (panel === 'backup') setActivePanel({ kind: 'backup' });
        }}
        onSelectCharacter={(ch: CharacterRecord) => setActivePanel({ kind: 'characters', characterId: ch.id })}
        onBoardWhale={handleFastTravel}
        onAvatarMoveEnd={(x, y, isl) => saveWorldPatch({ activeIslandId: isl, avatar: { ...data.worldState.avatar, x, y } })}
      />

      {/* World-Matched Perimeter HUD Overlay (pointer-events-none wrapper) */}
      <div
        className={`pointer-events-none fixed inset-0 z-20 flex-col justify-between p-3 md:p-4 ${photoMode ? 'hidden' : 'flex'}`}
      >
        {/* Top Row: Left Island & Avatar Cluster + Right Clock/Weather Cluster */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          {/* Top-Left Cluster */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-xl border border-stone-400/80 bg-[#faf6ee]/95 px-3 py-2 text-xs text-stone-900 shadow-md">
            <label htmlFor="hud-island-select" className="sr-only">
              {t.fastTravel}
            </label>
            <select
              id="hud-island-select"
              value={data.worldState.activeIslandId}
              onChange={(e) => handleFastTravel(e.target.value)}
              className="rounded-md border border-stone-300 bg-white px-2 py-1 text-xs font-semibold text-stone-900 cursor-pointer"
            >
              {ISLANDS.map((isl) => (
                <option key={isl.id} value={isl.id}>
                  {isl.nameTh}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => canvasRef.current?.resetOverview()}
              className="rounded-md border border-stone-300 bg-white px-2 py-1 text-[11px] font-medium text-stone-800 hover:bg-stone-100 whitespace-nowrap cursor-pointer"
            >
              ภาพรวมหมู่เกาะ
            </button>

            <div className="flex rounded-md bg-stone-200 p-0.5">
              <button
                type="button"
                onClick={() => setExploreMode('free')}
                className={`rounded px-2 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                  exploreMode === 'free' ? 'bg-stone-900 text-white' : 'text-stone-700'
                }`}
              >
                {t.freeExploreMode}
              </button>
              <button
                type="button"
                onClick={() => setExploreMode('avatar')}
                className={`rounded px-2 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                  exploreMode === 'avatar' ? 'bg-stone-900 text-white' : 'text-stone-700'
                }`}
              >
                {t.avatarMode}
              </button>
            </div>

            <span className="hidden sm:inline text-stone-700 tabular-nums font-medium">
              Lv.{data.worldState.avatar.level} · {personalCoin.toLocaleString()} Coin ({t.simTag})
            </span>
          </div>

          {/* Top-Right Cluster: Hybrid Clock + Weather + Language + PWA */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-xl border border-stone-400/80 bg-[#faf6ee]/95 px-3 py-2 text-xs text-stone-900 shadow-md">
            <div className="hidden lg:flex items-center gap-1.5 text-stone-700 tabular-nums">
              <span>{t.bangkokTimeLabel}:</span>
              <strong className="text-stone-900">{bangkokNow}</strong>
              <span aria-hidden="true">·</span>
            </div>

            <span className="font-mono font-semibold tabular-nums">
              {clockMode === 'realtime' ? 'เวลาจริง' : `Day ${dayCount}`} {formatSimClock(shownMinutes)}
            </span>

            <button
              type="button"
              onClick={() => applySimClock({ timeScale, paused: clockMode === 'realtime' ? true : !paused })}
              aria-label={paused && clockMode === 'simulated' ? t.playWorld : t.pauseWorld}
              className="rounded border border-stone-300 bg-white p-1 hover:bg-stone-100 cursor-pointer"
            >
              {paused && clockMode === 'simulated' ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>

            <select
              aria-label="ความเร็วเวลาโลก"
              value={clockMode === 'realtime' ? 'realtime' : timeScale}
              onChange={(e) =>
                e.target.value === 'realtime'
                  ? followRealTime()
                  : applySimClock({ timeScale: Number(e.target.value) as 1 | 2 | 4 | 8, paused: false })
              }
              className="rounded border border-stone-300 bg-white px-1.5 py-1 text-[11px] font-medium tabular-nums cursor-pointer"
            >
              <option value="realtime">เวลาจริง</option>
              <option value={1}>จำลอง 1x</option>
              <option value={2}>จำลอง 2x</option>
              <option value={4}>จำลอง 4x</option>
              <option value={8}>จำลอง 8x</option>
            </select>

            <select
              aria-label="สภาพอากาศโลกจำลอง"
              value={data.worldState.weather}
              onChange={(e) => handleWeatherChange(e.target.value as WeatherType)}
              className="rounded border border-stone-300 bg-white px-2 py-1 text-[11px] font-medium cursor-pointer"
            >
              {WEATHER_OPTIONS.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.labelTh}
                </option>
              ))}
            </select>

            <HelpTooltip tipKey="hybrid_clock" />

            <select
              aria-label={t.languageLabel}
              value={language}
              onChange={(e) =>
                saveWorldPatch({ settings: { ...data.worldState.settings, language: e.target.value as UILanguage } })
              }
              className="rounded border border-stone-300 bg-white px-1.5 py-1 text-[11px] font-medium cursor-pointer"
            >
              <option value="th">TH</option>
              <option value="en">EN</option>
              <option value="zh">ZH</option>
              <option value="ja">JA</option>
            </select>

            <PWAInstallButton />
          </div>
        </div>

        {/* Bottom Dock: Compact single-row workspace launcher */}
        <div className="flex justify-center">
          <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto rounded-xl border border-stone-400/85 bg-[#faf6ee]/95 px-2.5 py-2 text-xs text-stone-900 shadow-lg max-w-full">
            <button
              type="button"
              onClick={() => setActivePanel({ kind: 'agency', subTab: 'command' })}
              className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-2 font-semibold text-[#faf6ee] hover:bg-stone-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Shield className="h-3.5 w-3.5 text-amber-400" />
              <span>{t.agencyButton}</span>
            </button>

            <button
              type="button"
              onClick={() => setActivePanel({ kind: 'characters' })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 font-medium hover:bg-stone-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Users className="h-3.5 w-3.5 text-rose-700" />
              <span>{t.charactersButton}</span>
            </button>

            <button
              type="button"
              onClick={() => setActivePanel({ kind: 'lifestyle', subTab: 'todos' })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 font-medium hover:bg-stone-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Home className="h-3.5 w-3.5 text-emerald-700" />
              <span>{t.lifestyleButton}</span>
            </button>

            <button
              type="button"
              onClick={() => setActivePanel({ kind: 'business', subTab: 'marketing' })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 font-medium hover:bg-stone-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Briefcase className="h-3.5 w-3.5 text-sky-700" />
              <span>{t.businessButton}</span>
            </button>

            <button
              type="button"
              onClick={() => setActivePanel({ kind: 'guide' })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2.5 py-2 font-medium hover:bg-stone-100 whitespace-nowrap shrink-0 cursor-pointer"
              aria-label="ค้นหา นำทาง ดาราศาสตร์ และดนตรี"
            >
              <Compass className="h-3.5 w-3.5 text-amber-700" />
              <span className="hidden md:inline">นำทาง & ดาราศาสตร์</span>
            </button>

            <button
              type="button"
              onClick={() => canvasRef.current?.warpCompanionToAvatar()}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-2 font-medium hover:bg-stone-100 whitespace-nowrap shrink-0 cursor-pointer"
              aria-label={t.companionCall}
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-600" />
              <span className="hidden lg:inline">{t.companionCall}</span>
            </button>

            <button
              type="button"
              onClick={openPhotoMode}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-2 font-medium hover:bg-stone-100 whitespace-nowrap shrink-0 cursor-pointer"
              aria-label={t.takePhoto}
            >
              <Camera className="h-3.5 w-3.5 text-stone-700" />
            </button>

            <button
              type="button"
              onClick={() => setActivePanel({ kind: 'backup' })}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-2 font-medium hover:bg-stone-100 whitespace-nowrap shrink-0 cursor-pointer"
              aria-label={t.backupButton}
            >
              <HardDriveDownload className="h-3.5 w-3.5 text-stone-700" />
            </button>

            {guidedTarget && (
              <button
                type="button"
                onClick={() => setGuidedTarget(null)}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-2 text-[11px] font-semibold text-amber-950 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Navigation className="h-3 w-3" />
                <span>กำลังนำทาง: {guidedTarget.label} (ปิด)</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Active Domain Modals */}
      {activePanel?.kind === 'agency' && (
        <AgencyPanel
          data={data}
          initialTab={activePanel.subTab}
          authToken={authToken}
          onRequireAuth={() => setShowAuthModal(true)}
          onRefresh={refreshData}
          onClose={() => setActivePanel(null)}
        />
      )}

      {activePanel?.kind === 'characters' && (
        <CharacterModal
          data={data}
          initialCharacterId={activePanel.characterId}
          authToken={authToken}
          onRequireAuth={() => setShowAuthModal(true)}
          onRefresh={refreshData}
          onClose={() => setActivePanel(null)}
        />
      )}

      {activePanel?.kind === 'lifestyle' && (
        <LifestylePanel
          data={data}
          initialTab={activePanel.subTab}
          onSaveWorld={saveWorldPatch}
          onRefresh={refreshData}
          onOpenPhotoMode={openPhotoMode}
          onClose={() => setActivePanel(null)}
        />
      )}

      {activePanel?.kind === 'business' && (
        <BusinessSimulatorPanel
          data={data}
          initialTab={activePanel.subTab}
          onRefresh={refreshData}
          onClose={() => setActivePanel(null)}
        />
      )}

      {activePanel?.kind === 'backup' && (
        <BackupModal
          data={data}
          authToken={authToken}
          onRequireAuth={() => setShowAuthModal(true)}
          onRefresh={refreshData}
          onRestored={reloadAfterRestore}
          onClose={() => setActivePanel(null)}
        />
      )}

      {activePanel?.kind === 'guide' && (
        <WorldGuideDrawer
          data={data}
          onGuideTo={(x, y, label) => setGuidedTarget({ x, y, label })}
          onFastTravel={handleFastTravel}
          onSaveSettings={(settings) => saveWorldPatch({ settings })}
          onClose={() => setActivePanel(null)}
        />
      )}

      {photoMode && (
        <PhotoMode
          canvasRef={canvasRef}
          photoCount={data.worldState.photos.length}
          hideLabels={hidePhotoLabels}
          onHideLabelsChange={setHidePhotoLabels}
          onSave={handleSavePhoto}
          onExit={exitPhotoMode}
        />
      )}

      {saveError && (
        <div role="alert" className="fixed left-1/2 top-24 z-50 flex max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-lg bg-rose-800 px-4 py-2 text-xs text-white shadow-lg">
          <span>{saveError}</span>
          <button type="button" onClick={() => setSaveError('')} className="font-bold underline cursor-pointer">
            ปิด
          </button>
        </div>
      )}

      {authModal}

      <OfflineIndicator />
    </div>
  );
}
