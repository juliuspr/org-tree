# AGENTS.md

## Factory

- **Base branch**: `main`
- **Preflight**: `npm test`
- **Fast check**: `npm test`
- **Full check**: `npm test`
- **Worktree setup**: none (Node ≥22, no dependencies)
- **Flow**: `implement`
- **Guardrails**: the human edits `data/` live in the running app: stage files by path, never `git add -A`, and change `data/` only on `main`, re-reading it just before the edit. Merging into `main` and pushing wait for the human.

## Agent skills

### Issue tracker

Issues live in GitHub Issues for `juliuspr/org-tree` (via the `gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
