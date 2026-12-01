# qa capability R1.105 — 30 Nov 2026

Run: `/qa capability R1.105`, started by Lead 5 (founder A512). Cloud qa copy, main **d9a950621**, isolated copy `qa105` on :4473 (`PLATFORM_IDENTITY=local`, ttl 40, stopped by trap), live AI off, US$0. Never :4400.

## Verdict

**Partial — parts missing, no verdict (P-606).** R1.105 is not scorable: its checklist row (MVP-CHECKLIST:172) still has unmerged parts. j_105 **17/21, twice, the same four steps** as on 23 Nov (5c9b15ed4) and 30 Nov (0b89f3a17). One thing moved since 23 Nov: PF-21d's eraser merged (parts 2a, 2b-1, 2b-2, R1.85), and it **keeps the floor classes** (money records 7 years, the activity log 7 years) and ends the request HELD/partial, never COMPLETED. That covers part of clause 2, but j_105's W2 cannot see it: its probe is stale (QA-801).

Clauses (`qa/clauses.tsv`): 1 **confirmed** (W1, 7/7, twice) · 2 not · 3 not.

## Parts (checklist row 172 + BACKLOG)

| Part | State on d9a950621 | Clause |
|---|---|---|
| AUD-5 part 1 (#2008) keep periods as data | merged; W1 7/7 | 1 |
| PF-21d erasure (2a, 2b-1, 2b-2) | **merged since 23 Nov**; `check_pf21d_fo_eraser.ts` 48/48 here (floors kept, KEPT named, HELD/partial) | 2 (part) |
| PF-11c part 1 (#3195) day-90 close | merged; closes nothing until AUD-2 + PF-11 exist (raises `firm_closure_blocked`) | 3 |
| PF-11c purge (live data leaves after the archive) | not merged | 2, 3 |
| AUD-2 write-once archive + AUD-2c bucket | not merged; AUD-2c needs the founder's AWS (**outside unblock**) | 3 |
| PF-11 firm data download | not merged (no route: W4 404) | 3 |
| PF-11s Export panel | not merged (waits on PF-11, PF-5s) | 3 |
| AUD-5 "callers" (a refusal inside a keep period) | no row of its own; for floor classes now met by PF-21d's KEPT; closed client files are a **reminder, not a lock** (SA-11-33; CS-D6 part 2) | 2 |

## Walk (j_105, `tests/journeys/j_105.ts`)

Ran twice on the isolated copy (`tsx … j_105.ts qa105 4473`): 17/21 both runs, same failing steps (diffed).

* **W1 keep periods — PASS (7/7).** Every record class has years and a source; the College rule cited with page, quote, url, read date and "Unconfirmed: no counsel"; activity log FLOOR 7 years, closed client files REMINDER "not a lock"; 401 anonymous; 4 years with no reason → 422 on `reason` in words, nothing saved; Case Officer 403; Owner saves 8 and one `platform.setting.change` line.
* **W2 — 1 PASS, 1 FAIL.** PASS: an `audit_event` row cannot be deleted even by the app's role. FAIL: `{"delete":404,"erasure":404}`. Both routes the check calls do not exist: `DELETE /api/front-office/people/:id` (no person delete in Release 1) and `POST /api/platform/erasure/run` (PF-21d's routes are `/api/system/erasure/requests/:id/{approve,cancel}` for our staff, and the run is the daily job). The check expects 409 on a person whose client file closed today, which our own W1 and SA-11-33 call a reminder, not a lock. → **QA-801**.
* **W3 — 2 PASS, 1 FAIL.** Owner sees the hold and "kept until day 90" on Plan and billing; a write is refused 402 in words, nothing stored. FAIL (Conflict, unchanged): reads also answer 402 ("Only billing and your data download are open"). #2992 is closed; the Conflict is not settled (Lead B, SA-02).
* **W4 — FAIL.** `{"read":404,"request":404,"downloadOffered":0}`: PF-11 and PF-11s not built.
* **W5 — 2 PASS, 1 FAIL.** Day 30: not deleted, rows kept; day 91: deletion date passed. FAIL: the closing job runs and the firm stays `PAYMENT_HOLD` (no archive, no export), as designed until AUD-2 and PF-11.
* **W6 — PASS** at 400, 1024, 1440 px: no sideways scroll, axe clean, no page error.

Not walked headed and not at 200% zoom: no verdict is possible (P-606), so I spent the run on the parts list and the underneath check. No new screen merged for R1.105 since 23 Nov.

## Underneath

* `check_pf21d_fo_eraser.ts` on this copy's tree: **48 passed, 0 failed** (KEPT names each kept class with its count; kept rows stay; family member and other firm untouched; second run NOTHING/KEPT, never ERASED).
* Proof runs: no item-proof run names R1.105 since 23 Nov. The walks run on main's head (46381719067, d9a950621) walked j_56 only, and no recorded walk of j_105 exists on main. Suites, graph and c8 not rerun: no Works claim and no R1.105 code merged.
* `audit_event` insert-only: confirmed again (W2 pass).

## Bugs

0 Blocker · 0 Critical · 0 Major · 1 Minor (new **QA-801**, scaffolding: j_105 W2's probe is stale).

## What would make R1.105 scorable

1. AUD-2 + AUD-2c (the founder's AWS for the Object Lock bucket): the only outside unblock.
2. PF-11 (the download), then PF-11s (the panel), then PF-11c's purge.
3. The W3 Conflict settled: "read-only" (SA-02) vs 402 on reads.
4. QA-801 fixed, so W2 measures what PF-21d built.

## Questions for the Lead

1. **W2's meaning.** Release 1 has no "delete a record" action. It has PF-21d's erasure (keeps floors, ends HELD) and CS-D6's reminder for closed files (not a lock). Should clause 2 read "an erasure inside a keep period keeps the floor records and says so" (met by PF-21d's eraser, 48/48)? If not, which action must answer 409? Today the check names a route nobody built.
2. **AUD-5's callers** still has no BACKLOG row. If question 1 is answered as above, it may be done; if not, it needs a Lead's row.
3. **W3 Conflict** (reads 402 vs "read-only"): who settles it now that #2992 is closed?
4. A recorded walk of j_105 on main (walks.yml) needs a gh write I don't make from this lane. Do you want one once QA-801 is fixed?

## Suggestions

* Rewrite j_105 W2 to drive PF-21d's real path (system staff approve → window → daily job) on a person with a money row and an activity line, and assert KEPT + HELD + rows kept. *Needed for the proof* · *Scaffolding*.
* Add a `Completes: R1.105` line to the PF-11, PF-11c-purge and AUD-2 PRs so walks.yml walks j_105 on their merge. *Needed for the proof* · *Scaffolding*.
