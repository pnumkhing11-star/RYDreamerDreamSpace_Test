export type TimePhase = 'dawn' | 'morning' | 'afternoon' | 'sunset' | 'twilight' | 'night';

export type WeatherType =
  | 'clear'
  | 'cloudy'
  | 'intense_sun'
  | 'rain'
  | 'thunderstorm'
  | 'snow'
  | 'fog'
  | 'strong_wind'
  | 'petal_rain'
  | 'aurora'
  | 'golden_light';

export interface WorldClockState {
  simMinutes: number; // 0..1439 minutes in simulated day
  dayCount: number;
  timeScale: 0 | 1 | 2 | 4 | 8;
  paused: boolean;
  weather: WeatherType;
  season: string;
}

export interface RealTaskDeadline {
  id: string;
  dueAtIso: string; // Real UTC/Bangkok ISO timestamp, immutable by world speed
}

export interface AstronomicalEvent {
  id: string;
  dateUtc: string;
  bangkokWindow: string;
  titleTh: string;
  titleEn: string;
  type: 'lunar_eclipse' | 'solar_eclipse' | 'meteor_shower' | 'supermoon' | 'alignment' | 'fantasy_celestial';
  visibleFromIsland: string;
  isFactual: boolean;
}

export const FACTUAL_ASTRONOMICAL_CALENDAR_2026: AstronomicalEvent[] = [
  {
    id: 'astro_2026_total_lunar',
    dateUtc: '2026-03-03',
    bangkokWindow: '18:04 - 21:22 (UTC+7)',
    titleTh: 'จันทรุปราคาเต็มดวง (Blood Moon)',
    titleEn: 'Total Lunar Eclipse',
    type: 'lunar_eclipse',
    visibleFromIsland: 'nocturne_conservatory',
    isFactual: true,
  },
  {
    id: 'astro_2026_solar_aug',
    dateUtc: '2026-08-12',
    bangkokWindow: '22:34 - 02:58 (UTC+7, ต่างซีกโลก)',
    titleTh: 'สุริยุปราคาเต็มดวง (ปฏิทินดาราศาสตร์สากล)',
    titleEn: 'Total Solar Eclipse (Global Calendar)',
    type: 'solar_eclipse',
    visibleFromIsland: 'aetherion_citadel',
    isFactual: true,
  },
  {
    id: 'astro_2026_perseids',
    dateUtc: '2026-08-13',
    bangkokWindow: '00:00 - 04:30 (UTC+7)',
    titleTh: 'ฝนดาวตกเพอร์เซอิดส์ (Perseids Peak)',
    titleEn: 'Perseids Meteor Shower Peak',
    type: 'meteor_shower',
    visibleFromIsland: 'dreamers_haven',
    isFactual: true,
  },
  {
    id: 'astro_2026_geminids',
    dateUtc: '2026-12-14',
    bangkokWindow: '21:00 - 05:00 (UTC+7)',
    titleTh: 'ฝนดาวตกเจมินิดส์ (Geminids Peak)',
    titleEn: 'Geminids Meteor Shower Peak',
    type: 'meteor_shower',
    visibleFromIsland: 'nocturne_conservatory',
    isFactual: true,
  },
  {
    id: 'astro_2026_supermoon_dec',
    dateUtc: '2026-12-24',
    bangkokWindow: '18:15 - 05:45 (UTC+7)',
    titleTh: 'ซูเปอร์มูนส่งท้ายปี (Cold Supermoon)',
    titleEn: 'December Supermoon',
    type: 'supermoon',
    visibleFromIsland: 'jade_mist',
    isFactual: true,
  },
  {
    id: 'astro_fantasy_whale_aurora',
    dateUtc: '2026-11-29',
    bangkokWindow: '20:00 - 23:30 (เวลาโลกจินตนาการ)',
    titleTh: 'แสงออโรร่าแห่งวาฬฟ้า (ปรากฏการณ์แฟนตาซี)',
    titleEn: 'Sky-Whale Aurora Resonance (Fantasy)',
    type: 'fantasy_celestial',
    visibleFromIsland: 'aetherion_citadel',
    isFactual: false,
  },
];

export function formatBangkokRealTime(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('th-TH', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function getTimePhase(simMinutes: number): TimePhase {
  const m = ((Math.floor(simMinutes) % 1440) + 1440) % 1440;
  if (m >= 300 && m < 420) return 'dawn'; // 05:00 - 06:59
  if (m >= 420 && m < 720) return 'morning'; // 07:00 - 11:59
  if (m >= 720 && m < 990) return 'afternoon'; // 12:00 - 16:29
  if (m >= 990 && m < 1110) return 'sunset'; // 16:30 - 18:29
  if (m >= 1110 && m < 1200) return 'twilight'; // 18:30 - 19:59
  return 'night'; // 20:00 - 04:59
}

/** Current Bangkok wall-clock time as minutes since midnight (seconds kept as a fraction). */
export function getBangkokMinutes(date: Date = new Date()): number {
  const minutes = date.getTime() / 60000 + 7 * 60; // Thailand is UTC+7 all year
  return ((minutes % 1440) + 1440) % 1440;
}

export function formatSimClock(simMinutes: number): string {
  const m = ((Math.floor(simMinutes) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function advanceWorldClock(
  clock: WorldClockState,
  elapsedRealSeconds: number,
  deadlines: RealTaskDeadline[] = []
): { nextClock: WorldClockState; untouchedDeadlines: RealTaskDeadline[] } {
  // Visual clock pause or 2x/4x/8x acceleration NEVER alters real deadlines
  const untouchedDeadlines = deadlines.map((d) => ({ ...d }));
  if (clock.paused || clock.timeScale === 0) {
    return { nextClock: { ...clock }, untouchedDeadlines };
  }
  const deltaSimMinutes = elapsedRealSeconds * 0.5 * clock.timeScale;
  const raw = clock.simMinutes + deltaSimMinutes;
  const extraDays = Math.floor(raw / 1440);
  const simMinutes = ((raw % 1440) + 1440) % 1440;
  return {
    nextClock: {
      ...clock,
      simMinutes,
      dayCount: clock.dayCount + extraDays,
    },
    untouchedDeadlines,
  };
}

export function recommendOutfitForWeather(
  weather: WeatherType,
  manualLock: boolean,
  currentOutfitId: string
): string {
  if (manualLock) return currentOutfitId;
  switch (weather) {
    case 'rain':
    case 'thunderstorm':
      return 'raincoat_celestial';
    case 'snow':
    case 'aurora':
      return 'winter_fur_cloak';
    case 'intense_sun':
      return 'sunhat_linen';
    case 'petal_rain':
    case 'golden_light':
      return 'festival_silk';
    default:
      return 'traveler_tunic';
  }
}

export function shouldStreetLampsBeLit(simMinutes: number, weather: WeatherType): boolean {
  const phase = getTimePhase(simMinutes);
  return phase === 'twilight' || phase === 'night' || phase === 'sunset' || weather === 'fog' || weather === 'thunderstorm';
}
