# System Architecture

- **Frontend**: React 19 + TypeScript + Vite (`src/`), Tailwind CSS v4 (`src/index.css`), and `vite-plugin-pwa` (offline manifest & service worker).
- **2.5D Rendering**: Isolated `WorldCanvas.tsx` Canvas2D renderer with pre-allocated particle buffer and modal pause control (`pausedByModal`) so UI overlays do not compete with 60Hz canvas frames.
- **Pure Domain Logic (`src/logic/`)**:
  - `worldClock.ts`: Hybrid clock math, phase/lamp transitions, weather-aware auto-outfit selection, and 2026 astronomy lookup.
  - `agencyRules.ts`: Data classification, department routing, 4-layer QA sign-off rules, and emergency stop guards.
  - `economyAndSim.ts`: Separate ledgers, Personal To-Do verification rules, Marketing ROI/P&L math, and Customer Recovery grading.
  - `characterMemory.ts`: 3-layer memory separation (`canon`, `adaptation`, `in_world`), consent rules, and Fandom Character Studio import validation.
- **Backend (`server.ts` & `server/`)**: Express server wrapping `vite.middlewares` on port 3000 with Node.js built-in `node:sqlite` (`data/rydreamer.db`), `scryptSync` + Bearer session auth (`server/security.ts`), and free-first `@google/genai` gateway (`server/aiGateway.ts`).
