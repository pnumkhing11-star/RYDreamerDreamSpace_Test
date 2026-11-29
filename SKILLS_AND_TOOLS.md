# Skills, Tools & Documentation Index

## Installed & Used Packages
- `vite-plugin-pwa` (devDependency): Offline service worker and Web App Manifest generation.
- `@google/genai` (existing): Server-side Free-First Gemini API (`gemini-4-hydrogen`) gateway.
- `node:sqlite` (Node v22 built-in): Zero-cost persistent local SQLite database (`DatabaseSync`) with zero native build dependencies.
- `playwright-cli` (container pre-installed): Real headless Chromium verification.

- 2026-11-30: no new runtime packages or third-party skills installed; `tsx` moved to runtime dependencies for `npm start`.

## Core Architecture & Spec Notes
- **Database**: See `server/db.ts` for normalized tables separating `ledgers` (`personal_coin`, `federation_treasury`, `business_ledger` vs `agency_resource`) and `character_memories` (`canon`, `adaptation`, `personal`, `relationship`, `work_log`).
- **Known Limitations**:
  - Background simulation when the browser/host computer is completely turned off is not claimed when running purely on a local host without an always-on cloud worker.
  - External Google Workspace (Drive/Docs) OAuth is not provisioned until explicitly authorized by the user.
  - Only free/local models or `GEMINI_API_KEY` (server-side) are wired; consumer web chats (ChatGPT Free / Claude Free) use the built-in Manual Prompt Handoff & Result Import workflow in compliance with service terms.
