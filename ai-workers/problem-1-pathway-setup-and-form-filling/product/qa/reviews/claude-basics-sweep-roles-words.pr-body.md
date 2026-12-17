Title: screens: R1.80 BASICS-SWEEP-ROLES R-4, R-5, R-6 — no page lead-in names the wrong place

Changed shared contract: none. No migration.

## What and why
Lane BASICS-SWEEP-ROLES (qa, item: none) walked the merged app as every staff role on an isolated copy. Three pages open with words that name the wrong place for every role (all Minor; the full list is `product/qa/basics-sweep/BASICS-SWEEP-ROLES.md`, on the menu PR's branch `claude/basics-sweep-roles-menu`):
* **R-4** Settings › Advanced said "In My account: Advanced." It is in Settings (hub group Firm details).
* **R-5** My account › Help & support said "In Settings: Help & support." It is in My account since QA-1315 (already listed in `screens/UI-SHELL-POLISH/copy-audit.md` row 3, not fixed on main).
* **R-6** Settings › Offices said "In Settings: Advanced → Offices." It is in Firm details, not under Advanced.

Fix: the wrong place words are dropped; the crumb trail already names the place ("Settings › Advanced", "My account › Help & support", "Settings › Offices"), as copy-audit row 3 recommended. The rest of each sentence is unchanged.

Duplicate check: searched `BACKLOG.md`, `qa/BUGS.md`, open PRs (copy, polish, shell, words), `screens/UI-SHELL-POLISH/copy-audit.md` (row 3 names R-5; no row or PR builds it); none in flight.

## Checks and results
* New `tests/check_basics_roles_words.ts` (pure Node): every page under `web/src/modules/platform` whose lead-in reads "In <Settings | My account>: [<group> →] <page>." must name the page's real place, read from `account-sections.ts` and `settings/hub-sections.ts`. **Fails on main** (2/6: the three pages named), **passes here** (6/6); its own fail line proves it catches the three old sentences.
* `bash product/tools/run-suites.sh --changed origin/main..HEAD --direct`: check_basics_roles_words 6/6, check_engine 44/44, check_ir12_claims 9/9, check_w1_start_setup 26/26, check_w1_structure 81/81, check_dv_backbone_browser 8/8, check_case_engine 86/86; check_screen01_api skipped (quarantined, P-205). Exit 0. No suite asserts the removed words (`grep -rn` over `tests/`).

## Screenshots
Before (main) and after (this branch), Owner, isolated copy:
![before: Advanced](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-sweep-roles-shots/ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/basics-sweep/shots/W-before-advanced.png)
![after: Advanced](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-sweep-roles-shots/ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/basics-sweep/shots/W-after-advanced.png)
![before: Help & support](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-sweep-roles-shots/ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/basics-sweep/shots/W-before-support.png)
![after: Help & support](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-sweep-roles-shots/ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/basics-sweep/shots/W-after-support.png)
![before: Offices](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-sweep-roles-shots/ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/basics-sweep/shots/W-before-offices.png)
![after: Offices](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-sweep-roles-shots/ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/basics-sweep/shots/W-after-offices.png)

(Screenshots sit on the evidence-only branch `claude/basics-sweep-roles-shots`, which has no PR: `.gitignore` keeps images out of `product/qa/` on main.)

On the demo: http://localhost:4400/platform/advanced, /platform/support and /platform/offices as the Owner: each opens with its own sentence, no place words.
Cost: US$0. Card unchanged: `web/src/MODULE.md` (copy only).
Docs read: none.

## Questions
* Question for the tech lead: fresh reviewer please.

Hand-over: state — draft, fix and test pushed; what ran — the walk that found it, the new check (fails on main, passes here), the direct suite selection above; next step — a fresh reviewer's Approve on the head, then the ready opener.
