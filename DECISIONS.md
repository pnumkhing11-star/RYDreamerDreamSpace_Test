# Architectural Decisions & Logs

- **Database Engine**: Chose Node v22 built-in `node:sqlite` (`DatabaseSync`) over external paid cloud DBs so the user incurs zero unexpected hosting fees while retaining real transactional SQLite persistence and verified JSON snapshot backups.
- **2.5D Rendering**: Used HTML5 Canvas2D with isometric/2.5D depth layering and zero-GC particle ring buffers; strictly zero 3D scenes or 3D characters.
- **Security**: Bearer tokens held strictly in React state memory (never `localStorage`/`sessionStorage`); admin passcode hashed with `crypto.scryptSync`.
- **Work Log**: Initial full-stack build completed and verified across unit tests (`src/logic/*.test.ts`), TypeScript compilation, Vite build, and headless Chromium browser inspection.
