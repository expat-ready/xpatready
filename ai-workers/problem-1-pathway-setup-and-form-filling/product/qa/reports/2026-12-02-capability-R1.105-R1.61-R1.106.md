# qa capability R1.105 · R1.61 · R1.106 — 2 Dec 2026 (qa lane C)

**Run.** Mode `capability`, at the founder's "go full power" (2 Dec ~12:0x IST), with Lead 18 (local_1fa67fc1) as current Lead. Cloud qa, Opus 5.5 medium. Tested on main **e298580f5** (the merge of #4556, FO-6j). Isolated copies only (qa_c106 :4471, qa_c105 :4472, qa_c61 :4473, qa_c61p :4474), each started and stopped in one command. Live AI off, US$0, no processor or vendor call. The shared demo :4400 does not exist in a cloud lane, so the read-only demo walk (QA-13) was not possible. No headed browser either: every "like a person" walk is a headless Playwright browser using only what the page shows, with screenshots.

**Today's merges this round covers:** #4556 FO-6j (R1.61), #3478 AS-1g (R1.106), #4587 AUD-2 part 2 + PF-11c binding (R1.105).

## Verdict (one line each)
| Row | Verdict | Why |
|---|---|---|
| R1.61 Sign and pay | **Partial: one part missing, FO-7c2b** (the card payment recorded from the processor's event). No verdict (P-606) | Sign then pay through one link now works by screens: j_61 W1-W4 pass, and every state on the real door was walked, 20/20 twice. Not done: a card payment is never recorded (W5), so the main journey never reaches "used" (W6/W7 page lines). |
| R1.105 Keep periods | **Partial: parts missing PF-11 (full export), PF-11s (its panel), AUD-2c (the real Object Lock bucket, an outside unblock), PF-11c part 2 (purge).** No verdict | AUD-2 part 2's S3 adapter is on main (34/34 twice), but a copy has no bucket (CLOSURE_ARCHIVE unset) and PF-11 does not exist, so no firm can close. j_105 is 18/21 after the W3 relabel (Lead 1's ruling, 15:4x IST); was 17/21. |
| R1.106 AS-1 scores | **Partial: parts missing AS-1s, AS-1c, FO-15a, FO-15b, FO-15s, CS-106c.** No verdict | AS-1g (the grid tables) is on main, 67/67 twice. No grids are released and no scoring exists, so j_106 stays at 4/10. |

The founder asked for "Works or Partial with the gap". All three rows are Partial, with the gap named. None can be Works, because each has parts not on main (P-606, P-339).

## Evidence
| What | Where | Result |
|---|---|---|
| j_61 on main's head, GitHub's runners | walks [46823240917](https://github.com/expat-ready/xpatready/actions/runs/46823240917), job 143261994713 | **17/20** (was 14/20 on 1 Dec) |
| j_61 locally, qa_c61 :4473 | twice | 17/20 both runs, the same 3 FAIL (W5, W6 page, W7 page) |
| R1.61 every payment state, real door, no stubs | new `prototype/studio/tests/qa/check_r161_pay_states.ts`, qa_c61p :4474 | **20/20 twice**; screenshots are not committed (`.gitignore` keeps `qa/**/*.png` out): the script writes them again when given a folder as its 4th argument. j_61's own step screenshots, video and trace are in the walk artifact `walk-j_61-e298580f5…` of run 46823240917 |
| FO-6j / FO-7c suites | `check_fo6j_sign_then_pay` 41/41 · `check_fo7c_pay_link` 52/52 · `check_fo7c_card_payments` 43/43 | each twice, exit 0 |
| j_105 at AUD-2 part 2's merge, GitHub | walks [46811081262](https://github.com/expat-ready/xpatready/actions/runs/46811081262), job 143221270187 | 17/21 |
| j_105 locally on e298580f5, qa_c105 :4472 | twice | 17/21 both runs, the same 4 FAIL (W2, W3, W4, W5) |
| j_105 after the W3 relabel, e298580f5, qa_c105 :4472 (`PLATFORM_IDENTITY=local`) | twice | **18/21 both runs**; W3's three steps pass (Plan and billing 200 with "kept until 31 Jan 2027"; write 402; Leads read 402, "Your firm's subscription is on hold. Only billing and your data download are open…"); the same 3 FAIL (W2, W4, W5) |
| AUD-2 / PF-11c suites | `check_aud2_s3_archive` 34/34 · `check_pf11c_close` 47/47 | twice, exit 0 |
| AS-1g suite, qa_c106 :4471 | `check_as1g_score_grids` | 67/67 twice |
| j_106 locally, qa_c106 :4471 | twice, after fixing the journey (see QA-815 below) | 4/10 both runs, the same 6 FAIL. No push walk ran j_106 for #3478. |

## R1.61: every payment state, walked
Done on the real door. The shot names below are those the script writes; I looked at each one while walking (`GET/POST /api/public/sign/:token[/pay]`) and the page `/sign/:token`, 1024 px (one at 400 px). Underneath, it reads `money_invoice`, `money_payment` and the `audit_event` count.

| State | Page (screenshot) | API underneath | Result |
|---|---|---|---|
| S1 not signed yet | asks to sign, no Pay (`s1-waiting.png`) | door `WAITING`; Pay → 409 `NOT_SIGNED` | pass |
| S2 signed, nothing to pay | "This agreement has been signed.", nothing to press (`s2-…`) | `SIGNED`; Pay → 409 `NOTHING_TO_PAY` | pass |
| S3 signed, invoice due | "1. Sign (done) 2. Pay", INV number, CAD 250.00, one button (`s3-to-pay.png`); Pay shows the offline words with "Reference: INV-…" (`s3-pay-offline-words.png`) | `TO_PAY`; Pay → 409 `CARD_NOT_OFFERED` with offline details; nothing bound; no audit line; a wrong invoice number is refused | pass |
| S9 two Pay at once | — | same answer twice, nothing written twice | pass |
| S4 part paid (100 of 250, by hand) | asks for **CAD 150.00**, never the total (`s4-part-paid.png`) | `TO_PAY` 150.00 | pass |
| S5 paid in full | nothing to press (`s5-used.png`); forwarded copy in a fresh browser at 400 px shows no invoice number and no personal data (`s5-forwarded-400px.png`) | door `SIGNED` (not `USED`: only a card Pay binds the link); Pay → 409 `NOTHING_TO_PAY` | pass; see the note on words |
| S6 extra payment on the settled invoice | — | stored whole (amendment 1: never refused); the link still asks for nothing | pass |
| S7 expired while due | "This link has expired. Ask Sample immigration firm how to pay." (`s7-expired.png`) | `EXPIRED`; Pay → 409 `LINK_EXPIRED` | pass |
| S8 another firm's or a malformed token | — | the one 404 (door and Pay) | pass |
| S10 an unbound link, two invoices due, the oldest paid by hand | — | the link then offers the **next** invoice | **finding QA-816** |
| Card paid via the processor's event | — | not built (FO-7c2b) | **cannot test**: j_61 W5 |

The FO-6j suite proves `USED` and `REPLACED` with a bound invoice. A lane copy never offers the card, so on a copy every paid link reads `SIGNED`. That is honest, but the client never sees "used".

## Bugs (new): 0 Blocker · 0 Critical · 1 Major · 1 Minor
* **QA-815 · Bug · Minor (scaffolding):** j_106 W1 crashed on AS-1g's tables. `source_ref` is `Json`, so the journey's `coalesce(source_ref, '')` is invalid SQL, and the walk stopped at 3/4 instead of scoring 10 steps. Fixed in this PR (tests only: `source_ref is null`/`::text`). Lane: qa (done here).
* **QA-816 · UX/Ambiguity · Major (money):** a signing link that was never bound keeps asking for money after its invoice is paid by hand. This is the only path on a firm without the card, and it is the path the offline words point to. Detail in BUGS.md.

## R1.105 notes
* W5's label is now stale. AUD-2's S3 adapter merged; what still blocks closing is AUD-2c (a real bucket: outside unblock, staging keys answer `InvalidAccessKeyId` per #4587) and PF-11's full export (parked stack #3411/#3650/#3686). The W5 label should name those two parts (a small j_105 edit, next round).
* W2 stays **QA-801** (j_105 probes routes nobody built). W3's Conflict is **settled** (Lead 1, 13:4x IST 2 Dec, on #4616 and #2992, from SA-02 v2.24 SA-2-6: "staff can log in but only the payment screens and the data download work; all other staff requests are refused"; "read-only" in SA-02 is about support sessions and the client portal). j_105 W3 relabelled to that (desk relay of Lead 1, 15:3x IST): 402 with the on-hold words on the Leads read, 200 on Plan and billing; the Conflict tag is dropped. The data download's 200 on hold is W4's step (PF-11, not built). Clause 3 stays `not`: export and close are missing.

## R1.106 notes
AS-1g gives the four tables, empty on the six. W1's second line now reads `gridTables: all 4, uncited 0, grids none`. W1-W5 wait on AS-1c (the cited FSW/CRS grids), AS-1s (the engine), FO-15a/b/s and CS-106c. None of them has a PR.

## Not tested
* No headed walk (cloud). No shared demo (cloud). No c8 coverage or graph rerun this round (capability mode, three rows). Suites were run per part, not `run-suites.sh` in full.
* The card payment (FO-7c2b, not on main). Keyboard, 200% zoom and axe on the Pay step are covered by `check_fo6j_pay_step_browser` (FO-6j's own suite). I did not run it here.

## Questions for the Lead
1. **QA-816:** should an unbound signing link stop at the invoice it first showed (bind on first view rather than first card Pay), or say "signed; nothing more to pay through this link"? Recommendation: bind on the first `TO_PAY` answer. Then "works once" holds with or without the card, and `USED` shows after an offline payment too.
2. R1.61's last part is FO-7c2b (drafted in #4560). Can it be shaped as ready so j_61 W5-W7 can close?

## Suggestions
* Bind the link to its invoice on first show (QA-816). *Needed for the proof* · *Capability*.
* j_105 W5 label: name AUD-2c and PF-11 instead of "CLOSURE_ARCHIVE unset". *Later* · *Scaffolding*.

## Verdict change and Done when (2 Dec 15:4x IST)
* **Verdict change:** none to the three rows; all stay Partial. R1.105's W3 now passes by Lead 1's ruling: j_105 18/21 twice (was 17/21). R1.61 waits on the QA-816 fix (runtime lane 'QA-816 fix and FO-7c2b'); R1.106 unchanged.
* **Done when:** each row scored with evidence linked (above); `python3 P/tools/clauses.py check` exits 0 and the `ci` and `pr-rules` checks are green on the head. Labelled `review: approved` (records only). *PR #4616's description still has the old "Done when" (pr-rules: names no test, check or exit code); this lane's edit of the description was refused. Lead 1 decides about it.*

Hand-over: qa lane C, branch claude/charming-keller-qxxdb0, PR #4616. Done: j_105 W3 relabelled per Lead 1's SA-2-6 ruling, 18/21 twice on e298580f5; records updated. Open: pr-rules red on the PR description (edit refused; Lead 1's call); the head needs a "Reviewer: Approve <sha>" line before the label. Next: re-walk R1.61 (j_61 and `tests/qa/check_r161_pay_states.ts` S10) once the QA-816 fix merges; start the copy with `PLATFORM_IDENTITY=local`.
