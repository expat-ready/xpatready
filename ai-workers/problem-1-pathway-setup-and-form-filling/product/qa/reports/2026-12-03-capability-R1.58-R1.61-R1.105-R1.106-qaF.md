# qa capability R1.58 · R1.61 · R1.105 · R1.106 — 3 Dec 2026 (qa lane F)

**Run.** Mode `capability`. Started by Lead 4 (3 Dec 07:0x IST) on the founder's word (A581: "I want this proven number to be increased"); current Lead by `current-lead.sh`: Lead 5 (local_0ffc7378). Cloud qa, Opus 5.5 medium (P-788). Live AI off, fake rail, US$0, no priced or vendor call. Main tested: **c4f09d6d2** (R1.105, R1.106), **01435a706** (R1.58, after #4659), **2ceaf53b5** (R1.61, after #4662). Isolated copies only (qaf105 :4475, qaf106 :4476, qaf58 :4477, qaf58p :4478, qaf61p :4474, qaf61 :4473), each started and stopped in one command, `PLATFORM_IDENTITY=local`. No headed browser and no shared demo in a cloud lane: every "like a person" walk is a headless Playwright browser using only what the page shows.

## Verdict (one line each)
| Row | Verdict | Why |
|---|---|---|
| R1.58 Trust or operating | **Partial (re-walked on e04d2d8dd after #4711): parts missing FO-7s3b part 1d (the issue dialog's pay-from-trust tick), 2 (To move: list, "I moved these", Undo), 3 (picking another case's money), FO-7m (monthly trust check).** No verdict (P-606) | #4659 (part 1b) gives Pay from trust by screens, 35/35 twice; #4711 (part 1c) gives Refund to client by screens, 33/33 twice. The "to move" clause has no part on main. |
| R1.61 Sign and pay | **Partial: one part missing, FO-7c2b** (the card payment recorded from the processor's event; a drafted BACKLOG row, no PR). No verdict | QA-816 is fixed and closed (S10 passes twice). Every offline state passes, 22/22 twice. The card path (j_61 W5-W7) cannot run without FO-7c2b. |
| R1.105 Keep periods | **Partial: parts missing PF-11 part 2 (the front office's sections, the release after closure), PF-11s (Export and the hold page's Download your data), PF-11c part 2 (the export into the write-once archive, then the purge), AUD-2c (the Object Lock bucket: an outside unblock).** No verdict | PF-11 part 1 (#3411) merged: a held firm's Owner requests and downloads its data (201 → READY → zip). Nothing offers it on screen, and the close still runs with `fullExport: null`. |
| R1.106 AS-1 scores | **Partial (unchanged): parts missing AS-1c, AS-1s, FO-15a, FO-15b, FO-15s, CS-106c.** No verdict | Nothing merged since #4616, and none of the six parts has an open PR. |

None of the four can move to Works this round: each still has a part that is not on main (P-606, P-339). What this round adds to the proven count: R1.61 clauses 2 and 3 are confirmed (offline path), QA-816 is closed, and R1.58's Pay from trust and R1.105's export download are proven.

## Evidence
| What | Where | Result |
|---|---|---|
| j_105, c4f09d6d2, as qa C left it | `2026-12-03-qaF/j105_run{1,2}.txt` | 18/21 twice. W4's API probe posted `{}` and got 422, a journey bug (PF-11 needs `operationId`). |
| j_105 with W4 fixed and split (this PR) | `j105_fix_run{1,2}.txt` | **19/22 twice**. W4 API: request 201, READY, a zip of ~4.9 KB downloaded on hold. W4 screen: nothing offered (PF-11s). W2 is QA-801. W5: the closing job ran and the firm stays PAYMENT_HOLD. |
| `check_pf11_firm_export` | `check_pf11_run{1,2}.txt` | 46/46 twice, exit 0 |
| j_106, c4f09d6d2 | `j106_run{1,2}.txt` | 4/10 twice, the same 6 FAIL, each naming its part |
| j_58, 01435a706 | `j58_run{1,2}.txt` | 24/24 twice |
| `check_fo7s3b_pay_browser` (#4659's browser check) | `check_fo7s3b_pay_run{1,2}.txt` | **35/35 twice**: only on an owing invoice with trust for it; prefilled at the lower of available and due; over the limit refused on the panel with nothing written; two browsers at once give one withdrawal and "Only CAD 130.00 is available."; a repeat or uncleared money asks first; keyboard, axe, 375/1024/1440 px |
| j_58, e04d2d8dd (after #4711) | `j58_after4711_run{1,2}.txt` | 24/24 twice |
| `check_fo7s3c_refund_browser` (#4711's browser check), e04d2d8dd | `check_fo7s3c_refund_run{1,2}.txt` | **33/33 twice**: Refund to client… only for a holder with agent/refund:create (Case Officer 403); over the held amount refused on the panel, nothing written; two browsers at once: one refund, the other "Only CAD 100.00 is available."; a repeated reference or an uncleared cheque asks first; case money and before-a-case money never counted twice; a lost answer never says "Not refunded"; Refund is the only way out of trust on the page (P-603); keyboard, axe 0 serious, 375/1024/1440 px |
| `tests/qa/check_r161_pay_states.ts`, 2ceaf53b5 | `check_r161_pay_states_run{1,2}.txt` | **22/22 twice**. S10 (QA-816): the oldest invoice is offered first; once it is paid by hand the link is USED and never offers the next. S5: USED, Pay 409 LINK_USED; forwarded after use, fresh browser at 400 px: "This link has been used…", no invoice number, no personal data. S7: EXPIRED in words. Screenshots are written to `2026-12-03-qaF/r161-shots{1,2}/` locally (gitignored). |
| j_61 on GitHub's runners | walks [47021714006](https://github.com/expat-ready/xpatready/actions/runs/47021714006), job 143964927711, on 0745536b8 | 17 PASS, 3 FAIL (W5, W6 page, W7 page: FO-7c2b) |
| j_61 here, 2ceaf53b5 | `j61_run{1,2}.txt` | 17/20 twice, the same three |
| main's health | walks on 2ceaf53b5 and 0745536b8 green | No red on main. `product-brake` reads failure on main's heads, but that is the approve-to-merge brake (P-863), not a test. |

## R1.105: what PF-11 part 1 changed, and what blocks Works
* **Works now (API):** `POST /api/platform/firm-export {operationId}` 201 on PAYMENT_HOLD (`@HoldOpen`), the build job makes it READY, and `GET :id/download` returns a zip. Only the platform's sections are in it: `features/platform-firm-export.ts` says "part 2: case side, client money"; BACKLOG PF-11 is "2 PRs (… the release after closure and the front office's sections)".
* **Screen:** neither Plan and billing on hold nor Settings offers a download. This is PF-11s (waits on PF-11, PF-5s).
* **Close at 90 days:** `features/platform-firm-closure.ts` still builds FirmClosure with `fullExport: null` and no archive. PF-11c's own Done when (2) requires the firm's full export in the write-once archive, so wiring PF-11's export into the close belongs to PF-11c's next part (with the purge). AUD-2c (the real bucket) is an outside unblock.
* j_105 changes (tests only): W4 is split into its API half and its screen half, and W5's label names AUD-2c, PF-11 part 2 and PF-11c part 2 (qa C's suggestion).

## Bugs: 0 new · 0 Blocker · 0 Critical · 0 Major · 0 Minor. Closed: QA-816 (Major) → `qa/BUGS-CLOSED.md`
The j_105 W4 probe sending `{}` was qa's own journey bug, fixed here (scaffolding, no row).

## Not tested
* No headed walk and no shared demo (cloud). No c8 coverage, no graph rerun, no `run-suites.sh` in full: capability mode, four rows, suites run per part.
* R1.61's card path (FO-7c2b not on main). R1.58's refund, To move and monthly check (not built).
* No gate-A recorded walk for R1.58 on GitHub (`walks.yml` with j_58 on main): a cloud lane asks the Lead.

## Questions for the Lead
1. **R1.61 clauses 2-3:** I confirmed them on the offline path (S5, S7, S10 on the real door, by screens), because that is the only path a copy has. The row stays Partial until FO-7c2b. Do you accept that, or should they wait for the card path too?
2. **FO-7c2b** is the one part between R1.61 and Works. It is drafted, with no PR. Can it be put first for the runtime lane?
3. **R1.105:** should wiring PF-11's export into FirmClosure (`fullExport`) be its own BACKLOG line under PF-11c part 2? Today it is implied by PF-11c's Done when (2), not named.

## Suggestions
* FO-7c2b next on runtime: R1.61 goes to Works with it. *Needed for the proof* · *Capability*.
* FO-7s3b part 2 (To move) before 1c/1d: it confirms R1.58's last clause. *Needed for the proof* · *Capability*.
* PF-11s is small (one panel on pages that exist) and turns R1.105's W4 green. *Needed for the proof* · *Capability*.
* j_106 W1's label still names AS-1g as missing, but it merged. *Later* · *Scaffolding*.

## Done when
Each of the four rows scored in `qa/CAPABILITIES.md` with evidence above; `python3 P/tools/clauses.py check` exits 0 with no problems; `ci` and `pr-rules` green on the head; records and tests only.

Hand-over (3 Dec ~09:5x IST, qa lane F, near 50% context): branch `claude/qa-f-capability`. **Done:** all four rows scored Partial with gaps named; QA-816 closed into `qa/BUGS-CLOSED.md`; j_105 W4 split and W5 relabelled; clauses check 0 problems. **Lead's rulings (Lead 5, 09:0x IST):** R1.61 clauses 2-3 count on the offline path, and the row stays Partial until FO-7c2b's card path is walked. FO-7c2b goes first on runtime. The export-to-closure link becomes its own line under PF-11c part 2 (the Lead adds it to BACKLOG). **Open:** the qa-pr-opener bot did not open this PR, because the newest commit's subject started "qa F:" and the bot needs "qa:". This commit fixes that. **Next (whoever resumes):** (1) once #4711 (FO-7s3b part 1c, refund to client) merges, re-walk R1.58 on main: j_58 twice plus that PR's browser check twice on isolated copies (`PLATFORM_IDENTITY=local`); gate A by screens should then pass W2's refund half and stop at W4 (To move, FO-7s3b part 2). (2) once FO-7c2b part 1 merges, re-walk R1.61: j_61 twice and `tests/qa/check_r161_pay_states.ts` twice; W5-W7 are the card path. Commands are in each journey's header.

Re-walk (3 Dec ~11:0x IST, for Lead 6): #4711 merged 05:19Z; R1.58 re-walked on main e04d2d8dd (rows above): still Partial, Refund to client proven by screens; remaining parts FO-7s3b 1d, 2, 3 and FO-7m. qa PR: #4712 (opened by the bot). **Next (whoever resumes):** once FO-7c2b part 1 merges, re-walk R1.61: j_61 twice and `tests/qa/check_r161_pay_states.ts` twice on isolated copies; W5-W7 are the card path. In a fresh cloud container start the database first (`pg_ctl -D .tools/solution-1-prototype/pg18-data -l …/server.log -w start`, as `studio/start.sh` does), never the demo on :4400.

Final hand-over (3 Dec 13:1x IST, qa lane F, stopped at Lead 7's word; polling stopped, nothing running). **Walked:** R1.105 and R1.106 on c4f09d6d2; R1.58 on 01435a706 (after #4659) and again on e04d2d8dd (after #4711: refund 33/33 twice, j_58 24/24 twice); R1.61 on 2ceaf53b5 (after #4662: offline path 22/22 twice, clauses 2-3 confirmed, QA-816 closed). All four rows Partial, every gap named in `qa/CAPABILITIES.md` and the table above. **Left:** (1) R1.61 re-walk once #4722 (FO-7c2b part 1, the card payment recorded from the provider event) merges; #4722 waits on #4757 (approvals policy, the founder merges). A fresh qa lane: from `prototype/`, start the database if `pg_isready -h 127.0.0.1 -p 54329` fails (`pg_ctl -D <repo>/.tools/solution-1-prototype/pg18-data -l <that dir>/server.log -w start`, never the demo on :4400); then twice each, on isolated copies: `zsh studio/tools/isolated.sh qa61 4473 start --ttl 30 PLATFORM_IDENTITY=local AI_LIVE=off && trap 'zsh studio/tools/isolated.sh qa61 4473 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_61.ts qa61 4473`, and the same with `studio/tests/qa/check_r161_pay_states.ts <port> xr_studio_<name>`. W5-W7 of j_61 are the card path (17/20 before). Also look at #4722's own browser check. If W5-W7 and the card path pass and no Major is open, R1.61 can go to Works only on a green walks run on GitHub's runners on main's head (P-339): ask the Lead to dispatch `walks.yml` with j_61. Then update the R1.61 row; its three clauses in `qa/clauses.tsv` are already confirmed (2-3 on the offline path, by Lead 5's ruling), so cite the card-path walk beside them. (2) R1.58 waits on FO-7s3b 1d, 2, 3 and FO-7m; R1.105 on PF-11 part 2, PF-11s, PF-11c part 2 and AUD-2c; R1.106 on AS-1c, AS-1s, FO-15a, FO-15b, FO-15s and CS-106c: each re-walk when its part merges. qa PR: #4712 (open).
