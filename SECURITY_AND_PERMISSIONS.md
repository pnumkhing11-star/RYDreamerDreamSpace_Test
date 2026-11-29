# Security and Permissions

- **Passcode Authentication (`server/security.ts`)**: every API route except `auth/status`, `auth/claim` and `auth/login` requires a Bearer session. New passcodes need 8+ characters; 5 failures lock login for 5 minutes; hashing uses `scryptSync` + `timingSafeEqual`.
- **Files**: production serves only `dist/`. The dev server denies `data/`, database files and `.env` (see `vite.config.ts`).
- **Session Storage**: Bearer tokens live strictly in React memory (`useState`), never in `localStorage` or `sessionStorage`.
- **Input & Query Safety**: Express routes validate required inputs, return structured JSON errors, and execute parameterized `node:sqlite` queries exclusively.
- **Emergency Master Control Switches**:
  - `agencyHalted`: Stops new agency dispatch/AI execution immediately.
  - `externalAiDisabled`: Blocks server-side Gemini calls.
  - `exportsHalted`: Blocks archive export actions.
  - `dbMutationsHalted`: Places mutating routes in safe read-only protection (except `/api/master-control` unlock/toggle with valid admin token).
  - `recoveryMode`: Flags observatory & security recovery posture.
