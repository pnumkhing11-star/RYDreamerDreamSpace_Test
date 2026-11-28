# Security and Permissions

- **Passcode Authentication (`server/security.ts`)**: Admin operations (Master Control emergency switches, Fandom imports, memory approval/rejection, agency file export/backup creation, task dispatch/acceptance) require a Bearer session token obtained after claiming or verifying the admin passcode (`scryptSync` + `timingSafeEqual`).
- **Session Storage**: Bearer tokens live strictly in React memory (`useState`), never in `localStorage` or `sessionStorage`.
- **Input & Query Safety**: Express routes validate required inputs, return structured JSON errors, and execute parameterized `node:sqlite` queries exclusively.
- **Emergency Master Control Switches**:
  - `agencyHalted`: Stops new agency dispatch/AI execution immediately.
  - `externalAiDisabled`: Blocks server-side Gemini calls.
  - `exportsHalted`: Blocks archive export actions.
  - `dbMutationsHalted`: Places mutating routes in safe read-only protection (except `/api/master-control` unlock/toggle with valid admin token).
  - `recoveryMode`: Flags observatory & security recovery posture.
