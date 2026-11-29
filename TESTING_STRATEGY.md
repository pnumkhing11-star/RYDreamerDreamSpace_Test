# Testing Strategy

1. **Pure Domain Unit Tests (`npm test`)**:
   - `worldClock.test.ts`: Hybrid clock isolation (simulation speed never alters real deadline), streetlamp dusk lighting, and weather outfit recommendations.
   - `agencyRules.test.ts`: 4-layer QA non-auto-approval, classification boundary checks, and Master Control stop enforcement.
   - `economyAndSim.test.ts`: Ledger separation (`personal_coin` vs `agency_resource`), art/writing verification rules, and Marketing ROI / Recovery grading.
   - `characterMemory.test.ts`: 3-layer memory separation, provenance/approval enforcement, and Fandom Studio import validation.
   - `worldGeometry.test.ts`, `memoryGame.test.ts`: walk boundaries/paths and memory game rules.
   - `server/api.test.ts`, `server/devServer.test.ts`: authentication on every route, consent, restore checkpoint, and no database download from the dev server.
2. **Type Check & Production Build (`npm run build` + `npm run lint`, also in CI)**: Full Vite production bundle + TypeScript `tsc --noEmit` verification.
3. **Headless Browser Verification (`playwright-cli`)**: Desktop (`1440x900`) and mobile (`390x844`) layout checks, console/network error checks, interactive auth/agency/character/business flows, and reload persistence.
