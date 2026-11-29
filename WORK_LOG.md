# Work Log

- Designed pure logic modules (`src/logic/`) and verified 14 deterministic unit tests with `node:test`.
- Implemented SQLite persistence (`server/db.ts`), passcode/Bearer auth (`server/security.ts`), free-first AI gateway (`server/aiGateway.ts`), and REST endpoints (`server/routes.ts`).
- Built Thai-default UI components (`TitleScreen`, `WorldCanvas`, `AgencyPanel`, `CharacterModal`, `LifestylePanel`, `BusinessSimulatorPanel`, `WorldGuideDrawer`, `BackupModal`, `AuthModal`) and PWA manifest/icons.
- Completed Round 1 browser checks on Title and World screens, then resolved modal canvas CPU contention (`pausedByModal`), adjusted default archipelago camera framing (`zoom: 0.72`), repositioned NPC anchors off building labels, and added pixel-art sky clouds, trees, and roof accents.
- 2026-11-29/30: Fixed clean build, secured API and dev-server file access, added consent and restore checkpoint (Sprint 0); fixed walking, clock, memory game, treat label, photo flow (Sprint 1); added API, dev-server, geometry and game tests plus CI; browser-checked desktop and phone widths.
