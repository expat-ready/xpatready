# qa capability R1.34 — one person's data as an export, logged (5 Dec 2026)

Run: `/qa capability R1.34`, Lead 30's ask via the desk; cloud qa, Opus 5.5 medium. Main **25531258a** (the merge of #5197; includes #5039, #4937, #4934, #4936). Fresh isolated copies `qa134b` :4472 and `qa134c` :4473 (one exploratory `qa134a` :4471 before them), each started and stopped in the same command; live AI off; US$0; :4400 not touched (no demo runs in this cloud container, so the read-only demo walk was not possible).

## Verdict
**Partial** (was Partial). All three clauses are now confirmed on the lead and prospect headers. Parts missing, each without a backlog row (QA-838, updated):
1. **"More › Export personal data" on the client and past-client record.** PF-26s's own scope says "a lead, prospect, client or past-client record"; #5039 built leads and prospects and named the client record as a gap because "main has no client record page". Main has had a staff client page at `/clients/:id` since CS-K1s (`web/src/runtime/clients.tsx`), and it carries no export action (`ExportMoreMenu` is used only in `lead-page.tsx` and `prospect-page.tsx`). A client whose lead and prospect are closed is still reachable from those pages, but j_34 step 1 opens "Client B's record".
2. **Journey `tests/journeys/j_34.ts` and its recorded walk** (gate A, P-700): the file does not exist; no Works without a walks run id (P-339).

## The parts Lead 30 asked about
| Part | On main? | Where |
|---|---|---|
| PF-26s (the screen) | **Yes for leads and prospects**; not for client and past-client records | #5039, merged 09:11Z 5 Dec (47a69af50) |
| CS-X1 (the case side's section) | **Yes** | #4936, merged 14:20Z 4 Dec (d5a80a5d8) |
| front-office.services exporter | **Yes** | #4936 |
| client-money exporter | **Yes** | #4936 |
| PF-26u (unfiled mail by address), PF-21m | Yes | #4937 (365e4b91f), #4934 (a93e463b4) |

All six `REQUIRED_MODULES` register; `exports/allowed` answers the Owner 200, so the 503 "Not available yet" gate is open.

## Walked like a person (`tests/qa/qa_r134_walk.ts`, new): 26/26 at 400, 1024 and 1440 px on each copy (6 runs, 0 failures)
* W1 The Owner (Representative (Sample)) signs in on the staff sign-in card (Firm, Work email, Sign in) and opens the lead from Leads.
* W2 The header's "More" is named for the person; More › Export personal data opens a dialog naming the person: "The file holds every part of the product's data about this one person. Asking for it is logged." Send with an empty Why: "This is required." on the field, nothing stored. A Persian Why is sent; "Preparing export…", then "Download (expires Dec 12, 2026, …)"; Download saves `person-data-2026-12-05.json`. axe-core on the open dialog: 0 serious.
* W3 The file holds one part per module: case-side, client-money, front-office.person, front-office.sales, front-office.services, platform.messages, each a list of titled sections. The person's identity, the lead, the prospect and the issued CAD invoice are in it; another person's lead made the same minute is not.
* W4 Logged with who and why: `platform_person_export` keeps the Owner as requester and the Persian Why byte for byte; audit lines `requested` and `downloaded` by `staff:<Owner>`, `ready` by `system:person-export`; the Activity log screen shows them with the Owner's name.
* W5 The prospect's header carries the same More and shows the ready download.
* W6 The Billing person (BILLING_FINANCE, set through the API by the Owner) signs in on the card, opens the same lead: no "More", no "Export personal data". The API refuses in words, 403 "Not allowed" — "Your roles do not include the permission this needs (agent/data-export:request)." — on allowed, request, list and download; nothing stored.
* API probes: no sign-in 401; blank Why 422 "Check the details … reason: This is required. Nothing was saved."; 301-character Why 422; unknown person 404 in words; two requests at once 201 + 201, each with its own requested line, never 500; the Case Officer (no key) 403.
Screenshots: taken at each step (run c) but not committed (`qa/**/*.png` is ignored by `.gitignore`); the walk script re-makes them.

## Underneath
* `check_pf26s_export_browser.ts` 60/60 on both copies (keyboard, axe, 375/1024/1440, stubs for the closed gate, seeded states).
* Twice each on scratch databases: `check_pf26_person_export` 64/64, `check_pf26_person_export_port` 23/23, `check_csx1_export` 13/13, `check_pf26_services_money_export` 19/19.
* Not done: c8 coverage, graph.mjs and run-suites (one capability; no Works claim, so no GitHub run id is needed this round).

## Findings
* **QA-838** (Gap · Major) reshaped: the two missing parts above; the exporters and the screen for leads and prospects are done.
* Not a new row (noted, UX, API only): the 403 detail names the key `agent/data-export:request`, jargon to a person; the screen never shows it, since the action is hidden.
* Script note: my first W5 failed once (asked before the line had loaded); fixed in the script by waiting for the line, not a product fault. A screen sign-in ends that person's earlier API session ("Sign in again — You signed in on another device"), by design; the script signs in again before the probes.

## Questions for the Lead
1. Who takes the client and past-client record's action (a PF-26s part 2 row on `/clients/:id`), and who writes `j_34` (the screens lane with that row, or qa)? Until both merge, R1.34 cannot move to Works.

## Suggestions
* Add `j_34` to `tests/journeys/` with the walk above as its spine, ending at the next capability's first step — *Needed for the proof*, *Capability*.
* Say the refusal without the key name in the 403 detail ("Your role cannot export a person's data") — *Later*, *Capability*.
