# Recovery Log

- **Database Recovery**: `data/rydreamer.db` runs in SQLite WAL mode with automatic verified JSON snapshots stored in `data/backups/` via the Backup & Recovery modal (`POST /api/backups/create` and `POST /api/backups/restore`).
- **Session Recovery**: In-memory Bearer tokens clear safely on page reload; re-entering the admin passcode issues a fresh session without touching stored world or agency data.
- **Master Control Safe Mode**: Enabling `dbMutationsHalted` or `agencyHalted` from the Master Control Center freezes mutating agency operations while leaving the Recovery & Observatory controls accessible with a valid admin session.
- **Pre-restore checkpoint**: every restore first creates a verified backup and aborts if that fails.
- **Forgotten passcode**: on the server machine run `npm run reset-passcode -- --confirm` (backs up the database, removes only the passcode hash), then restart. If `AGENCY_ADMIN_PASSCODE` is set, change that value instead.
- **Code rollback**: `main` was left unchanged; all 2026-11-29/30 work is on `claude/beta-improvements`.
