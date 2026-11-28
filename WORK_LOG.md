# Work Log

- Designed pure logic modules (`src/logic/`) and verified 14 deterministic unit tests with `node:test`.
- Implemented SQLite persistence (`server/db.ts`), passcode/Bearer auth (`server/security.ts`), free-first AI gateway (`server/aiGateway.ts`), and REST endpoints (`server/routes.ts`).
- Built Thai-default UI components (`TitleScreen`, `WorldCanvas`, `AgencyPanel`, `CharacterModal`, `LifestylePanel`, `BusinessSimulatorPanel`, `WorldGuideDrawer`, `BackupModal`, `AuthModal`) and PWA manifest/icons.
- Completed Round 1 browser checks on Title and World screens, then resolved modal canvas CPU contention (`pausedByModal`), adjusted default archipelago camera framing (`zoom: 0.72`), repositioned NPC anchors off building labels, and added pixel-art sky clouds, trees, and roof accents.
