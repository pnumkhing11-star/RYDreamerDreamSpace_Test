# Known Limitations

1. **Optional Server-Side Gemini Key**: Automated server-side Gemini responses (`gemini-4-hydrogen`) require `GEMINI_API_KEY` in the runtime environment. Without it, the app uses Manual Prompt Handoff (copy prompt -> run in free web AI -> paste result) and deterministic local workflows at zero cost.
2. **Audio Synthesis**: Ambient music/SFX controls in `WorldGuideDrawer` store and persist user preferences cleanly; rich WebAudio/instrumental track files are represented as island acoustic profiles rather than bundled MP3 audio files.
3. **Single-Player Local SQLite**: Persistence is designed for private single-player use via `data/rydreamer.db` plus exportable JSON backups (`data/backups/`).
4. **Structural Departments**: Two departments (`creative_media` and `video_editing`) are intentionally seeded as unstaffed structural placeholders for future expansion.
