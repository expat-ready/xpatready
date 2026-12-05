# PF-119 part 2 (R1.119: the read-only Integrations status page in our staff console): review round 1

Reviewer: fresh context that did not build it (screen-review + journey-test, reviewer role). Head reviewed:
`db997df22f858fc086ad93fcdaadcb1fd8bd9870` (branch `claude/screens-pf119-page`). Diff: `git diff origin/main...db997df22f`.
Spec: the BACKLOG row's Part 2 text and its Part 2 tests (task-spec.py PF-119); no concept file (the brief says build as the row says).

**0 Important, 3 Nit, 2 Pre-existing**

Risky (REVIEW.md §5)? The diff only names the key on the menu entry (`placeholders/sections.tsx:15`); the server already
enforces `system/integration:view` (part 1, `routes.ts:9`). No money, schema, migration, CI or merge rules. Not risky.

## What I ran
* `tests/check_pf119_integrations_browser.ts` on my own isolated copy (pf119r, :4486, live AI off): **15/15 PASS**
  (I1 words, icons, last error, what to do; I2 no input; I3 Refresh = one more GET, no write, no other row's checked time
  moves; I4 Support 200, Billing operations no menu entry, no-key words, API 403; I5 keyboard, axe 0 at 1440 and 1024).
* My own walk (Playwright, owner, same copy): 400, 1024, 1440 px and 720 px at 200 % zoom: no sideways scroll
  (`scrollWidth == innerWidth` each), no console error. Refresh with the API answering 500: the 10 rows stay, the
  status line and a danger notice say "Could not read the list again…". First load failing: the Retry notice. Empty
  list: "No outside services are listed on this server." Double click on Refresh: 2 GETs, no other method.
* Accessibility tree: one `list`, each `listitem` named by its `h3` (service name), the state as text, facts as
  term/definition pairs, `time` elements; h1 Integrations > h2 Services > h3 per service; `role=status` line reads
  "Read at …" / "List read again at …".
* Graph (`graph.mjs`): no G-gap names an integrations file or route.

## Checks the brief asked for
| Check | Result | Evidence |
|---|---|---|
| Never colour alone | Met | Each pill: lucide icon (aria-hidden) + the API's `stateWords`; icon differs per state (check, x, flask, minus, clock) `integrations-contract.ts:26-30`; I1 counts icon per row |
| Every state's words | Met | Working, Not working, Stand-in on this copy, Not set up, Not checked yet, and stale (Not working + out-of-date words) all shown; I1 |
| What to do on every not-Working row | Met | `integrations-page.tsx:51` renders the API's `whatToDo`; part 1 `checks.ts:87-97` gives one for every non-Working state incl. not-checked and stale; I1 fail half counts rows lacking it (0) |
| Refresh only GETs | Met | `q.refetch()` of the one GET query (`:63`, `:70-73`); no mutation anywhere; I3 records every `/api/` request method; my double click: GET, GET |
| Key gating | Met | Menu: `sections.tsx:15`; page: `me.keys.includes(INTEGRATIONS_KEY)` and no request without it (`:62-63`); server 403 words shown if refused (`:86-87`); I4 both sides |
| Headings, list semantics, status line | Met | See accessibility tree above |
| A test that could pass silently | One weak step (Nit 3); the rest fail when the rule is removed (reasoned: dropping the what-to-do block, the icon, the key, or adding a POST each breaks a named assertion) |

## D1-D20 (one line each)
D1 Met: every Part 2 clause has a behaviour and a test. D2 N/A: read-only, no writes. D3 Met: words in one contract
module, reused by the test. D4 N/A. D5 Met: reload, double click, failed refresh keep the last list. D6 Met: last
checked, last success, error time per row. D7 N/A: no AI output. D8 Met: crumbs Console > Integrations, menu item marked.
D9 Met: one action (Refresh); what to do on every row needing one. D10 Partly: plain words; fact order varies by row
(Nit 1) and "pg-boss" is jargon (Pre-existing 2). D11 Met: status line on read, refresh and failure. D12 Met: team
Pill, Notice, Button; aligned three columns. D13 Met: keyboard, axe 0, 400/1024 px, 200 % zoom. D14 Met: same shape as
Maintenance and Security settings. D15 Met: one request for the whole list, no per-row request. D16 Met: pass and fail
per test, rerun by me on the exact head. D17 simulated only. D18 Met: state from the API's own words, time of each
read. D19 N/A (console page, no case path). D20 simulated only.

BIC-01-BIC-20 (`EXPERIENCE.md` §6): N/A, this is our staff console, not a case-side screen (§6 scope).

## Findings
**Nit 1** `integrations-page.tsx:31` (inconsistent order, from jsonb). `Object.entries(i.facts)` shows facts in the
store's order; PostgreSQL jsonb sorts keys by length, so Email reads Region before Adapter and Background jobs reads
"Jobs failed, Adapter, Jobs waiting" (my 1440 px shot). Fix: order by `FACT_NAMES`' keys first, then any others.

**Nit 2** `integrations-page.tsx:73` with `:97` (repeated message). A failed Refresh shows "Could not read the list
again…" twice: in the status line and in the danger notice. Fix: keep one (the notice), let the status line keep the
last "Read at …".

**Nit 3** `tests/check_pf119_integrations_browser.ts:149-155` (assertion proves less than its name). The files row is
set back to NOT_WORKING and the page reloaded before Enter, so `keyed` is already true without Enter; only the GET
count (`g1 === g0 + 1`) proves Enter worked. Fix: change the store between the reload and Enter (as I3 does).

**Pre-existing 1** `api/src/platform/integrations/checks.ts:92` (machine time in words): the stale row's error reads
"Not checked since 2026-12-05T13:40:20.429Z." The PR names it under Questions; for a later part 1 row.

**Pre-existing 2** `api/src/platform/integrations/adapters.ts:100` (jargon, rule 99): the jobs adapter fact reads
"pg-boss (in our database)". Fix later: "Job queue (in our database)".

## Questions (left-out work, P-582)
* The PR body at this head still holds `MUTATIONS_PLACEHOLDER` and `CHECKS_PLACEHOLDER`
  (`qa/reviews/claude-screens-pf119-page.pr-body.md`); fill them before the PR is opened for merge.
* No `j_119` journey in the qa set yet (`qa/built/R1.119.md` says so): for the qa lane.

## Could not check
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); a real outside service
failing (Sample states written into the store, as the builder's check does).
Journey score: 9/10 (`journey-test-reviewer-2026-12-05.md`).

**Verdict: Approve** (no open Important).

Reviewer: Approve db997df22f858fc086ad93fcdaadcb1fd8bd9870
