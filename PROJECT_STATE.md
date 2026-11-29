# Project State & Implementation Status

Updated 2026-11-30. Branch `claude/beta-improvements` (not yet merged into `main`, not yet accepted by the owner).

## Current Milestone
Beta stabilisation: audit Sprint 0 (security/build) and Sprint 1 (gameplay bugs) implemented. This is still a beta; most Master Prompt systems are prototypes or not built.

## Verified this round
Evidence: `npm run lint`, `npm test` (33 tests), `npm run build`, GitHub Actions CI, and a headless Chromium run on desktop (1366x800) and phone width (390x780).

| Area | Unit/API test | Browser run |
| --- | --- | --- |
| Clean build and production start | CI | yes |
| All private API routes require a session; first-run claim; lockout; logout | yes | unlock + reload asks again |
| Dev server does not serve the database or `data/` | yes | HTTP check |
| External AI off by default; nothing sent without per-request consent | yes | no |
| Restore creates a verified checkpoint first | yes | no |
| Walk boundaries; click-to-walk across bridges; position saved | yes | keyboard edge + one cross-bridge click |
| Real-time / simulated clock | time conversion only | speed and back to real time |
| Memory game replay and input lock | yes | full game + replay |
| Photo mode: setup, preview, confirm, JPEG save | no | yes (96 KB photo) |

## Exists in code, not re-verified this round
Agency command/dispatch/QA/archive flows (beyond the API rules above), characters, memories, romance/family, home blueprint, wardrobe, pets, to-dos, fishing and dice, business simulator, guide drawer, languages, PWA install/offline.

## Not connected
- No live AI provider has been verified. The default model id `gemini-4-hydrogen` is unverified; override with `GEMINI_MODEL`.
- No Google Drive/Docs or other external integration inside the app.
