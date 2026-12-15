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

## Where things are

- **Model**: `app/model/index.js` is the public interface, one file per concern, no DOM. `TYPE_LISTS` in `type-lists.js` holds what varies per type.
- **Validation rules**: `docs/data-format.md` under Rules; code in `app/model/validate.js`.
- **UI text**: `app/strings.js`.
- **Node panel**: `app/views/node-panel.js`, one module per field kind. The presentation card's lists: `cardOf` in `app/model/card.js`.
- **Checking UI in a real browser** (behaviour the fake DOM can't reach: `<dialog>`, focus, drag, layout that breaks function): `docs/agents/browser-check.md`.
