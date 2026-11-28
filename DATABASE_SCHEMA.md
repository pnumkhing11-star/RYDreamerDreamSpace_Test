# Database Schema (`data/rydreamer.db` via `node:sqlite`)

- `system_meta`: Stores `master_control` emergency switches, `ai_cost_policy` (free-first default), and `admin_passcode_hash`.
- `audit_logs`: Append-only security, auth, export, backup, and task audit records.
- `agency_departments`: 14 operational & structural departments mapped to islands and leads.
- `agency_tasks`: Real agency tasks with classification, execution mode, 4-layer QA stage, `user_accepted` (never auto-true), prompt bundle, result text, and real deadline.
- `archive_files`: Versioned files (`version`, `is_original`)—revisions always create a new version row and never overwrite originals.
- `characters` & `character_memories`: Seeded and custom characters plus provenance-tagged memories (`canon`, `adaptation`, `in_world`) with `approved` flag.
- `personal_todos`: Personal tasks (`art_warmup`, `finished_art`, `writing`, `habit`, `study`) with baseline/current word counts and evidence notes.
- `ledgers` & `ledger_transactions`: Separate fictional (`personal_coin`, `federation_treasury`, `business_ledger`) and real (`agency_resource`) balances.
- `business_cases`: Marketing/CRM/Customer Recovery scenarios, submitted decisions, mentor feedback, financial results, and `locked` completion state.
- `world_state`: Single active world save (time, weather, island, avatar, companion, pets, 2D home blueprint, photos, settings).
- `backups`: Metadata for verified JSON snapshots written under `data/backups/`.
