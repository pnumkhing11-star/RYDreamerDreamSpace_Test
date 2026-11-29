# RYDreamer's Dream Spaces

A private, single-player, persistent 2.5D fantasy archipelago, personal AI Agency, life & relationship simulation, and marketing/CRM training platform.

## Architecture Overview
- **Frontend**: React 19 + TypeScript + Tailwind CSS v4 + HTML5 Canvas2D (2.5D pixel-art floating islands, ZERO 3D) + `vite-plugin-pwa`.
- **Backend**: Express + TypeScript (`server.ts`) + Node.js built-in SQLite (`node:sqlite` `DatabaseSync` stored in `data/rydreamer.db`).
- **AI Integration**: Free-First AI Gateway (`server/aiGateway.ts`) using `@google/genai` (`gemini-4-hydrogen`) strictly server-side when `GEMINI_API_KEY` is present and authorized, with automatic fallback to Manual Prompt Handoff bundles.
- **Security**: a passcode (claimed on first run, or `AGENCY_ADMIN_PASSCODE`) protects all private data. This is a beta; read PROJECT_STATE.md and KNOWN_LIMITATIONS.md.

## Running & Testing
Requires Node 22.13+.
- Install: `bun install`
- Development: `npm run dev` (port 3000; set `PORT` / `HOST=127.0.0.1` if needed)
- Production: `npm run build` then `npm start`
- Checks: `npm run lint`, `npm test`
- Forgot the passcode: `npm run reset-passcode -- --confirm`, then restart
