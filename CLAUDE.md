# Expat Ready — working folder

Open Claude Code **here, at this folder's root** (hooks, skills and agents live here). Skills and agents are loaded when a session starts: restart Claude Code after they change.

@AGENTS.md

## Current work: Expat Ready Platform reference build (P-984)
Product line: **Expat Ready Platform**; its modules: **Pathway Configurator** (set-up), **Case workspace**, **Client link**. "Lab" means only the build pipeline.
* Product home: `ai-workers/problem-1-pathway-setup-and-form-filling/product/` — `WAY-OF-WORKING.md` (who does what, the rules), `BACKLOG.md` (work, in order), `STATE.md` (where we are; the Lead's, moving to the private repository: `PRIVATE-RECORDS.md`), `CURRENT-LEAD.md` (whom lanes report to), `PRODUCT.md` (what and words), `STANDARDS.md` + `EXPERIENCE.md` (the bar).
* Reference app: `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/` (NestJS + Prisma + PostgreSQL, React + Vite). Start: `zsh …/studio/start.sh` → http://localhost:4400.
* **Roles (P-188, P-189):** the founder talks to the Founder desk (`/desk`), which works with the tech lead (`/lead`, main copy on the Mac). Builders run **`/next screens`**, **`/next forms`**, **`/next runtime`**, **`/next evidence`** in their own copies; qa runs **`/qa <mode>`**. One small item = one PR; it merges by itself when `ci`, `pr-rules`, `pr-suites` and the Claude Approvals check are green (and `gates` for app-code PRs in the product queues) (risky paths need Claude Code Review to pass; a change to pipeline, policy or agent-settings files is merged by the founder), and the demo updates itself.
* Never follow blindly, never deviate silently: disagreements go in the PR or `screens/<item>/challenge.md` with evidence.

## Folders
`product/` living rules and state · `prototype/studio/` the app · `sources/`, `code/` read-only references (newest only) · `ai-workers/` holds problem 1, two hook tools, `tools/s3-working/` (a POC test imports it) and the October decision rows (`decisions.md`) · the October work (one-pager drafts, illustrations, checks, playbook, delivery reset) is in git history at tag `history/pre-cleanup-2026-11` · `archive/` history.
