import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceWorldClock, getTimePhase, recommendOutfitForWeather, shouldStreetLampsBeLit, FACTUAL_ASTRONOMICAL_CALENDAR_2026, formatSimClock, getBangkokMinutes } from './worldClock';

test('paused or accelerated visual world clock never modifies real task deadlines', () => {
  const realDeadlines = [{ id: 'task-1', dueAtIso: '2026-12-01T17:00:00+07:00' }];
  const pausedClock = {
    simMinutes: 600,
    dayCount: 1,
    timeScale: 0 as const,
    paused: true,
    weather: 'clear' as const,
    season: 'spring',
  };

  const pausedRes = advanceWorldClock(pausedClock, 120, realDeadlines);
  assert.equal(pausedRes.nextClock.simMinutes, 600);
  assert.equal(pausedRes.untouchedDeadlines[0].dueAtIso, '2026-12-01T17:00:00+07:00');

  const fastClock = { ...pausedClock, paused: false, timeScale: 8 as const };
  const fastRes = advanceWorldClock(fastClock, 3600, realDeadlines);
  assert.ok(fastRes.nextClock.dayCount > 1);
  assert.equal(fastRes.untouchedDeadlines[0].dueAtIso, '2026-12-01T17:00:00+07:00');
});

test('time-of-day phases and night streetlamps respond accurately', () => {
  assert.equal(getTimePhase(330), 'dawn');
  assert.equal(getTimePhase(540), 'morning');
  assert.equal(getTimePhase(840), 'afternoon');
  assert.equal(getTimePhase(1050), 'sunset');
  assert.equal(getTimePhase(1140), 'twilight');
  assert.equal(getTimePhase(1320), 'night');
  assert.equal(shouldStreetLampsBeLit(1320, 'clear'), true);
  assert.equal(shouldStreetLampsBeLit(600, 'clear'), false);
  assert.equal(shouldStreetLampsBeLit(600, 'thunderstorm'), true);
});

test('avatar outfit adapts to weather unless manually locked', () => {
  assert.equal(recommendOutfitForWeather('rain', false, 'traveler_tunic'), 'raincoat_celestial');
  assert.equal(recommendOutfitForWeather('rain', true, 'traveler_tunic'), 'traveler_tunic');
  assert.equal(recommendOutfitForWeather('aurora', false, 'traveler_tunic'), 'winter_fur_cloak');
});

test('astronomical calendar includes factual 2026 events separated from fantasy phenomena', () => {
  const factual = FACTUAL_ASTRONOMICAL_CALENDAR_2026.filter((e) => e.isFactual);
  const fantasy = FACTUAL_ASTRONOMICAL_CALENDAR_2026.filter((e) => !e.isFactual);
  assert.ok(factual.length >= 4);
  assert.ok(fantasy.length >= 1);
});

test('real-time mode follows Bangkok time regardless of the machine timezone', () => {
  assert.equal(formatSimClock(getBangkokMinutes(new Date('2026-11-29T13:30:00Z'))), '20:30');
  assert.equal(formatSimClock(getBangkokMinutes(new Date('2026-11-29T18:05:00Z'))), '01:05');
});
