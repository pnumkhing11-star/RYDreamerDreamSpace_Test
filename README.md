# RYDreamer's Dream Spaces

A private, single-player, persistent 2.5D fantasy archipelago, personal AI Agency, life & relationship simulation, and marketing/CRM training platform.

## Architecture Overview
- **Frontend**: React 19 + TypeScript + Tailwind CSS v4 + HTML5 Canvas2D (2.5D pixel-art floating islands, ZERO 3D) + `vite-plugin-pwa`.
- **Backend**: Express + TypeScript (`server.ts`) + Node.js built-in SQLite (`node:sqlite` `DatabaseSync` stored in `data/rydreamer.db`).
- **AI Integration**: Free-First AI Gateway (`server/aiGateway.ts`) using `@google/genai` (`gemini-4-hydrogen`) strictly server-side when `GEMINI_API_KEY` is present and authorized, with automatic fallback to Manual Prompt Handoff bundles.
- **Security**: `scrypt` hashed admin passcode (via `AGENCY_ADMIN_PASSCODE` or inline first-run claim), memory-only Bearer session tokens, Master Control emergency halts, and strict ledger/memory isolation.

## Running & Testing
- Unit tests: `npm test` (`npx --yes tsx --test src/logic/*.test.ts`)
- Type check: `npm run lint` (`tsc --noEmit`)
- Build: `npm run build` (`vite build`)
- Dev/Prod server: `npm run dev` (Express + Vite middlewares on port 3000)
