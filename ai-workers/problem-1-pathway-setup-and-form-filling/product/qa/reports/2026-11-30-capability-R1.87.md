# qa capability R1.87 — 30 Nov 2026 (main d9a950621)

**Run:** `/qa capability R1.87`, started by Lead 5 (founder A512). Cloud qa copy, Opus 5.5 medium (P-788), isolated copies only (:4476-:4478), live AI off, US$0. Last verdict was 25 Nov on main e0be451c4.

## Verdict: Partial, parts missing — no Works verdict (P-606)
* **Missing part: AUD-3b part 1** (a read-only support session with its reason), PR [#3675](https://github.com/expat-ready/xpatready/pull/3675), open, no label (round 8, Changes; the migration needs the Lead's read). The Lead ruled R1.87's parts on 25 Nov: AUD-3 part 2 (#3491), AUD-3 part 3 (#3657), the breach-read line (#3660), AUD-3b part 1 (#3675). The first three are merged; #3675 is not.
* **No `j_87` journey exists** (`studio/tests/journeys/j_87.ts`), so item-proof has nothing to walk for R1.87 even once #3675 merges, and #3675 cannot carry `Completes: R1.87` (its own author's question on #3675, 25 Nov 06:06Z). Works needs it (P-339: a pack green on GitHub's runners). See Suggestions.
* item-proof on main d9a950621: run [46381719057](https://github.com/expat-ready/xpatready/actions/runs/46381719057) — `detect` success, `prove` skipped (no item completed by that merge). No item-proof run names R1.87.

## Clauses (row's Done when)
| # | Clause | On main d9a950621 | Evidence |
|---|---|---|---|
| 1 | Every read of a firm's data by our staff writes who, when and why | **not**: who and when, yes; the "why" comes only from a support session (the tech lead's ruling on #3675, QA-776), which is #3675 | probe P1, P6 pass; P7 fails 404 |
| 2 | the firm sees those lines | confirmed | probe P2; `j_93` W3 on the Activity log page |
| 3 | nobody can remove one | confirmed | probe P3 (trigger `aud_event_no_change` refuses delete and update) |

## What I ran
**Probe `tests/qa/probe_r187_firm_sees_our_read.ts`** (aligned in this PR, see below):
* main d9a950621, one copy, twice on the same database: **10/13, 10/13**, the same three FAILs, all P7 = AUD-3b part 1 (start → 404; so no in-session read; so firm A sees no in-session line).
* #3675's head 4a0070a3c merged locally with main d9a950621 (merge 196041187, clean): **13/13 twice**, exit 0. P7: the session starts (201, READ); a read of firm A with `X-Support-Session` writes a `platform.system.firm_read` line carrying `support_session_id` and `detail.supportReason` exactly as entered; firm A's Owner sees it under "ExpatReady staff access" (ours=1).

Passing on main (P1-P6):
* P1: our Platform Owner opens firm A's health (200): one `platform.system.firm_read` and its `platform.bypass` line, one correlation id, `ourstaff:<id>`, on firm A's trail; none on firm B's.
* P2: firm A's Owner sees the line under ExpatReady staff access; firm B's Owner does not.
* P3: delete and update of the line refused at the database.
* P4: our firms list writes one `cross_tenant.access` line, nothing on any firm's trail.
* P5: our access report for firm A (200) lists firm A's lines and never firm B's; its read writes one more line; the CSV (text/csv) holds the line and writes one `audit.exported` line; a firm session gets 403; our audit search answers 200.
* P6: our read of a breach naming firm A writes one OUR_STAFF line on firm A's trail (#3660, P-834).

**`j_93` on main d9a950621** (isolated copy :4476): **26/26**, exit 0 — W3 is R1.87's screen half: opening firm A in our console writes the two lines, firm A's Owner sees them on Settings › Activity log under "ExpatReady staff access" (1440 px), firm B's Owner sees none.

## Probe changes (this PR)
* **Re-run defect fixed:** P1 counted every OUR_STAFF line on firm A's trail, so a second run on the same copy failed P1 (`a: [9,11]`, kinds listed run 1's lines). It now counts only lines written at or after its own read (`clock_timestamp()`).
* **The "why" moved to P7**, per the tech lead's ruling on #3675 ("the probe change goes to qa"): the reason is checked on a read made inside a support session; the old P2 "why" step (a reason on a read with no session) is removed. QA-776's question is answered by that ruling.
* Labels: "part missing" removed from the parts now merged (#3491, #3657, #3660); P7 names #3675.

## Bugs
No new bug. **0 Blocker · 0 Critical · 0 Major · 0 Minor new.** QA-776 (Ambiguity, Minor): answered by the ruling; closes when P7 passes on main (#3675's merge).

## Could not test
* The shared demo (:4400): this is a cloud copy; the demo runs on the Mac (QA-13 walk not done).
* Headed walk: R1.87 has no screen of its own beyond the firm's Activity log page (walked by `j_93`); our console has no support-session screen (PF-6sb, not built, outside R1.87's ruled parts).
* Coverage (c8) and the full suites: not rerun; this round is one capability with no Works claim. The CI run of main's merge is the suite record.
* 400/1024 px and axe for the Activity log page: covered by R1.88/R1.93's rows, not redone.

## Questions for the tech lead
1. **Part list:** `MVP-CHECKLIST.md` line 292 still says "R1.87: AUD-3 parts 1-3, AUD-3b parts 1-3"; #3675's body says later AUD-3b parts come "after R1.87 is Works" (your 25 Nov ruling). Should line 292 read "AUD-3 parts 1-3, the breach-read line (#3660), AUD-3b part 1"? I scored by your ruling.
2. **Duplicate row (done):** BACKLOG row **AUD-3r** (added 56d3dc361) asked for the breach-read line #3660 merged on 25 Nov (P6 passes on main); this PR marks it done by #3660. Revert that line if you meant something more.
3. **`j_87`:** shall qa write it now from this probe (API steps P1-P7 plus the firm's Activity log page), so #3675 (or a records PR) can carry `Completes: R1.87` and item-proof proves it on merge?

## Suggestions
* Write `tests/journeys/j_87.ts` from the probe, ending at the next capability's first step (R1.88, the firm's Activity log) — *Needed for the proof*, *Capability*.
