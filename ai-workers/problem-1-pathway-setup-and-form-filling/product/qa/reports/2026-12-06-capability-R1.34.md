# qa capability R1.34 — One person's data as an export, logged (6 Dec 2026)

Cloud qa, Opus 5.5 medium, for Lead 36. Main **fb0f945a2**. Fresh isolated copies :4472, :4473, :4474 (never :4400), live AI off, US$0, no priced button pressed.

## Verdict: Works (P-339)
* The last part, PF-26s part 2 (#5215, "Completes: R1.34"), merged as b47b747bd: More › Export personal data on the client record (`/clients/:id`), and `tests/journeys/j_34.ts`.
* **Recorded walk on GitHub:** walks.yml push run [47600514207](https://github.com/expat-ready/xpatready/actions/runs/47600514207) on main b47b747bd, job 145927486761 "walk j_34": **19 PASS, 0 FAIL**, exit 0; artifact walk-j_34-b47b747bd. item-proof run 47600514195 "prove (R1.34)": PASS.
* The walk ends at the next capability's first step (W6: back on the client's record, the download still offered; the lead's header carries the same action).
* Main since then (b47b747bd → fb0f945a2) changes only the calendar port and FO-3s2's Google adapter. Nothing under person-export, clients or the web export menu changed.
* Data (P-322): j_34 builds its own Sample lead, invoice, prospect and client on a fresh copy. That is the data the verdict counts on.

## Clauses (all confirmed, `qa/clauses.tsv`)
1. **A holder of the key exports one person's data from every module in one file.** The Owner signs in on the card, goes Clients › client › More › Export personal data. The dialog names the person and says the request is logged. An empty Why gives "This is required." on the field, and nothing is stored. A Persian Why is sent. The record shows "Preparing export…", then "Download (expires …)". The file `person-data-<date>.json` holds parts for all six modules (case-side, client-money, front-office.person, .sales, .services, platform.messages) with the person's identity, lead, prospects, client record and invoice. Another person's lead made the same minute is not in it.
2. **Logged with who and why.** The export row keeps the Owner as requester and the Why byte for byte (Persian). The audit lines are requested and downloaded (by the Owner) and ready (by system:person-export). The Activity log screen shows them.
3. **Others refused.** A Billing person sees the client record but no More action. The API answers 403 in words on allowed, request, list and download, and nothing is stored. A second key holder (Case Manager) gets 404 when opening the Owner's download.

## Runs here (fb0f945a2)
| Check | Result |
|---|---|
| `tests/journeys/j_34.ts` (client record, 1440) | 19/19 twice |
| `tests/check_pf26s_export_browser.ts` (fresh copy) | 66/66 twice |
| `tests/qa/qa_r134_walk.ts` (lead and prospect headers, API probes A1–A7) | 26/26 at 400, 1024, 1440, and again at 1440 |
| `check_pf26_person_export` / `_port` / `check_csx1_export` / `check_pf26_services_money_export` | 64/64 · 23/23 · 13/13 · 19/19 |

Note: a first pf26s run on the same database that j_34 had just used failed 3 checks (63/66). j_34 makes the Case Officer a Case Manager, so the Case Officer then rightly holds the key. That is a data clash between two checks, not a product bug. On a fresh copy the pack is 66/66 twice.

## Bugs
* **QA-838 closed** (moved to `history/qa-bugs-closed-2026-12-06-r134.md`).
* No new product bug. 0 Blocker · 0 Critical · 0 Major · 0 Minor.
* Scaffolding fixed: qa's own `tests/qa/qa_r134_walk.ts` line 192 had straight double quotes inside a string. It did not compile (esbuild "Expected ')'"). The inner quotes are now typographic. No assertion changed.

## Could not test
* Headed walk: this cloud container has no display. The walk was replayed headless; screenshots of every step are in `qa/reports/2026-12-06-capability-R1.34/` (gitignored).
* Read-only main path on the shared demo :4400: not reachable from this cloud copy.
* c8 coverage and graph: not rerun for a single-capability round.

## Questions for the Lead
None.

## Suggestions
* *Later · Scaffolding:* `check_pf26s_export_browser` assumes the Case Officer has no export key. Give it its own database name per run (as j_34 does) so it cannot share state with j_34.
