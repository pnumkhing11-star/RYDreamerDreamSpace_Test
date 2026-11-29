# Changelog

## Unreleased — beta stabilisation (2026-11-30)
- Fixed: missing world seed module, clean build, `npm start`.
- Security: passcode required for all private data; dev server no longer serves the database; external AI opt-in with consent; checkpoint before restore; passcode reset script.
- Gameplay: walk boundaries and cross-bridge walking, real-time clock, replayable memory game, clearer treat counter, photo mode with preview, correct lifestyle tab.
- Honesty: removed the offline-sync claim; restore scope is stated.

The 1.0.0 entry below overstated completeness; see PROJECT_STATE.md.

## 1.0.0 — Initial Complete Build & Visual Refinements
- Implemented full 2.5D floating-island archipelago (`WorldCanvas.tsx`) with 6 islands, 4 passenger whales, cargo fish/jellyfish, Free/Avatar modes, Hybrid World Clock (`Asia/Bangkok` + sim multiplier), 11 weather modes, and Photography Mode.
- Built Express + `node:sqlite` backend (`server/`) with passcode auth, Master Control emergency switches, versioned Federal Archive, 4-layer QA Receiving Hall, and free-first `@google/genai` (`gemini-4-hydrogen`) + Manual Prompt Handoff gateway.
- Added Fandom NPC 3-layer memory & romance/marriage/children modals, Personal RPG To-Dos + 2D Home Blueprint designer + Minigames, and Marketing/CRM/Customer Recovery simulator.
- Visual polish pass: paused background canvas loop when modals open (`pausedByModal`), adjusted default archipelago zoom (`0.72`) and NPC coordinates so sprites never overlap building captions, and added drifting sky clouds, perimeter trees, bridge lanterns, and island roof silhouettes.
