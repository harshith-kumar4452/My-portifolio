# Portfolio engineering workflow

Before working in this repository, read `ACTIVITY_LOG.md` and `TECHNICAL_RECORD.md`, plus any applicable nested `AGENTS.md` files. Check the current git status and preserve unrelated changes. The deployed source may differ from the local checkout.

- Prefer the private Studio draft/preview/publish workflow for routine portfolio content edits; code is for new functionality or explicit migrations. Don't overwrite marked Studio content with bundled defaults.
- Record each task, files, actual test results, release status, risks and next steps in the activity log and technical record. Never include secrets or private visitor data.
- Run relevant tests; use the isolated local Studio database for mutating tests, not production Supabase. Clearly distinguish code tests, preview, and verified production behavior.
- Keep public descriptions factual, and verify links and deployment status before claiming a release.
