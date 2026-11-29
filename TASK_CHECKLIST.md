# Task Checklist

An item is checked only when it is committed, works through the real UI/API, persists, handles errors and has passing checks. The earlier "all phases complete" list was overstated.

## Sprint 0 — foundation
- [x] Restore missing `src/data/worldSeed.ts` (reconstructed) and fix `.gitignore`
- [x] Clean install, type check, tests, build, `npm start`, CI
- [x] Passcode required for private data (API and dev-server files)
- [x] Passcode help and reset script (script and help text added; reset script not exercised by an automated test)
- [x] External AI disabled by default with per-request consent

## Sprint 1 — gameplay bugs
- [x] Island/bridge walk boundaries
- [x] Real-time clock mode and persisted simulated clock
- [x] Memory game completion and replay
- [x] Companion treat counter labelled correctly
- [x] Photo mode with preview before saving
- [x] Lifestyle panel opens the requested tab
- [ ] Building/tree collision

## Master Prompt systems still open
- [ ] Art direction vertical slice (locked style: handcrafted pixel-art 2.5D oblique) and owner approval gate. No mass asset production before it.
- [ ] Event engine, NPC schedules and routines
- [ ] Companion commands
- [ ] Minimap and indoor scenes
- [ ] Real audio (music/ambience/SFX)
- [ ] Verified AI provider connection
- [ ] Full-database restore (current restore covers world state only)
- [ ] Review of every "exists in code" system in PROJECT_STATE.md
- [ ] Owner acceptance of Sprint 0 and 1
