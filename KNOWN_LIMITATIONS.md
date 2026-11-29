# Known Limitations

## Data and recovery
- Restore replaces **world state only** (avatar, home, pets, photos, settings, clock). Agency work, characters, to-dos and ledgers are not restored.
- `src/data/worldSeed.ts` was reconstructed because the original was never pushed. Names, coordinates and story text may differ. Fandom canon entries are minimal and unverified. Two portrait images that do not match their characters are left unassigned.
- Single-player local SQLite (`data/rydreamer.db`). The album keeps 12 photos; saving a 13th removes the oldest after a warning.

## Security
- On a new, publicly reachable server, whoever visits first can claim the passcode. Set `AGENCY_ADMIN_PASSCODE` or claim immediately. `HOST=127.0.0.1` limits access to the local machine.
- The session token is kept in memory only, so reloading asks for the passcode again.
- No built-in HTTPS.
- The master prompt text under `public/assets/aistudio/` is publicly served.
- Business-case option quality is sent to the browser, so answers can be inspected.
- Anyone who reached a `dev` server from before 2026-11-30 could download the database without a passcode.

## Gameplay
- No collision with buildings, trees or characters. The guide line is straight and does not follow bridges.
- In real-time mode the day counter is hidden and does not advance.
- Photos capture the canvas (map) only.
- Music and ambience are not full audio tracks.

## AI and integrations
- No live AI provider is verified. Without `GEMINI_API_KEY`, use Manual Prompt Handoff.
- Two departments (`creative_media`, `video_editing`) are unstaffed placeholders.
