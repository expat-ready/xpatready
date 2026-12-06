# FO-15s review, round 1 (fresh reviewer, 5 Dec; head 89970405a01b269578b530cb34185eb2cbc54738)

**1 Important, 3 Nit, 2 Pre-existing.** Ship after fixes (Changes): the screen does what the concept says and I could not
break it, but three of the challenge fixes the builder marks "fixed" have no test that fails without them.
Scope read: `git diff origin/main...89970405a0` (15 files), concept.md, challenge.md, task spec, STANDARDS, EXPERIENCE, QUALITY.
Ran: the builder's check on my own copy (`rev_fo15s`, :4563): **45/45 passed** (59 s); my own walk and break-it pass
(Playwright, scratch script, not committed) with the database read underneath. Live AI off, US$0.

## Findings
1. **Important: tests do not prove three claimed fixes (bug class: test proves nothing).** challenge.md "Lead response"
   says B1, M1 and M2 are fixed; `tests/check_fo15s_assessment_browser.ts` has no check that fails if any is undone:
   * M2 (an emptied answer is cleared): no check clears an answered fact. I walked it by hand and it works (stored row
     removed, the card names the fact as missing), but removing the null-send at `run-sheet.tsx:73-74` fails nothing.
   * M1 (cards from `current`, not from the page): the walk has 3 runs and the panel asks for `limit=50`; reading cards
     from `items` again (`assessment-panel.tsx:46`) passes every check.
   * B1 (no request per card): the J5 line at `:203` says "one answer for the whole list, B1" but counts no requests for
     a reader who holds the key; only the no-key reader's count (`:213-216`) is checked.
   Fix: add (a) answer a fact, run, empty it, run with a reason → fact row gone and the "Answer:" link present;
   (b) `GET history?limit=1` after two programs → `current.length === 2` while `items.length === 1`; (c) on the
   Owner's board load, zero requests to `/assessment/`. STANDARDS §5 "[M] a rule's test fails when the rule is removed".
2. **Nit: a non-number in a number field is dropped silently (silent input loss).** `run-sheet.tsx:22` and `:142`: an
   `<input type=number>` reports "" for "7e" or "7,5", so the stored answer is sent as null (cleared) with no word at the
   field; reproduced (typed "7e", stored CLB answer gone). The challenge's M3 asked "non-numeric refused at the field".
   Fix: read `validity.badInput` and show "Enter a number" at the field before saving.
3. **Nit: unbounded board read (silent truncation).** `service.ts:114` reads every run, full result JSON, of up to 500
   people on each board load, capped at `take: 20000` (beyond it older people show "Not assessed"); `:116` copies the
   array per row. Fix: select only `result`'s outcome fields per person's newest run per program, or a per-person cap.
4. **Nit: stale field note.** `run-sheet.tsx:148` keeps "Not answered yet" beside a value just typed (see
   screenshots/assess-1440.png). Fix: base the note on the field's current text.
5. **Pre-existing: score lines carry keys only.** `ports/eligibility.port.ts:55-57` has no factor label, so real FSW/CRS
   grids (AS-1c) will show keys such as `fsw.language` (AG-3-21 asks for a human-readable breakdown). For AS-1c's row.
6. **Pre-existing: graph blind spot.** `graph.mjs` lists all nine FO-15b routes under G3 (no test reaches) because it
   cannot read paths built by `base(personId)` (`contract.ts:8`); FO-15b's API test and this browser test do reach them.

## Concept fit (BR-1..BR-10)
BR-1 programs from `assessable`, "Assessment only" pill: met. BR-2 union form, Principal then Spouse (Spouse only when
asked), prefill, merged-record note, typed values (DB: `true`, `2`, `7` stored as JSON booleans/numbers): met. BR-3 save
then one run, reason refused at "Why run it again?": met. BR-4 card: outcome, reasons, missing links focusing the field,
rules with official URL and read date, grid with "—", release and day, out-of-date notice: met (FSW gap to pass not
shown; accepted, no pass mark in the port, concept Q1). BR-5 disclaimer in every card, no close, "Sample wording": met.
BR-6 override, reason at the field, engine's word beside; Case Officer API override 403: met. BR-7 review with name: met.
BR-8 history newest first, "Show older", reason shown: met. BR-9 word only on panel, board card, List row: met.
BR-10 no view key → no panel, no badge, no request (Billing and finance, 0 requests): met.

## Known choices judged
* Real routes with two provincial streams instead of "the fake": right; stronger proof than the row asked, and the real
  `run` refuses the fake's release ids (challenge m1).
* Score table on a Sample grid injected at the browser edge: acceptable scaffolding (P-33) because no release carries a
  grid yet; the rendering code is the product's own and the stand-in is named in concept §6b with its end (AS-1c).
* FSW gap not shown: right; inventing 67 would break AGENTS rule 4.
* `assessmentBadge` on `GET prospects` outside the Touch list: needed by STANDARDS §2 "[M] one request per screen view,
  not per row"; additive, key-gated on the server (`prospects.ts:230`). Accepted; the Lead records it (Questions).

## D1–D20 (simulated walk)
D1 1: BR-1..10 met · D2 1: double-click Run gave 1 run, typed values exact · D3 1: facts asked once across programs ·
D4 N/A · D5 1: reopen, double click, 400 keeps the sheet (reload not walked) · D6 ½: rule read dates shown, no overdue cue · D7 N/A (no AI) ·
D8 1: section on lead/prospect · D9 1: one primary (Assess/Run) · D10 ½: door wording carries "Sample wording of the
fact; … quoted on its source" (challenge m6, Not built) · D11 ½: Nit 4 · D12 1 · D13 1: axe clean, keyboard, 200 % at
1024 no sideways scroll · D14 1: Panel/Pill/Table/Notice · D15 1: lead 0.58 s, board 0.98 s, run 0.15 s · D16 ½:
Finding 1 · D17 simulated only · D18 1: source URL, read date, Sample labels · D19 1: lead → prospect → board badge ·
D20 simulated only.

## BIC scorecard (EXPERIENCE §6)
Met: 01 (asked once for all chosen programs), 02 ("Asked for: <programs>"), 04 ("Not answered yet", never "no"),
11, 14 (badge pill title), 18 (empty, loading, failed + Try again), 19, 20 (screenshots lead-1024, lead-1440, my 200 %).
Partly: 13 (error at the field; no top summary: one or two fields per sheet, Assess sheet errors are programs/reason
only; a Should), 03 (changing an answer does not flag the earlier run beyond "replaced"; Should).
N/A: 05, 06, 07, 08, 09, 10, 12, 15, 16, 17 (no documents, case structure, signing or filing on this screen).

## Journey test (reviewer, 5 Dec): 9/10, pass
Journeys (RCIC/Owner unless named): J1 assess two streams; J2 follow a missing link; J3 override with/without reason;
J4 Case Officer read-only buttons, API 403 on override/review; J5 badge on board and List; J6 score table; J7 run again;
my own: clear an answer and re-run (works); double-click Run (1 run); long Cyrillic/Japanese run reason (accepted, run stored);
whitespace-only override reason (400); 200 % at 1024; board request list (no per-card request seen; one `/prospects`).
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | all journeys end on the card/badge |
| Next step obvious | 1 | one primary, "Answer:" links |
| Plain words | ½ | door wording with "Sample wording of the fact" in labels |
| Feedback and state | ½ | Nit 4; Nit 2 silent drop |
| Correct data | 1 | DB rows exact, one run per click, override stored once |
| Error recovery | 1 | reason refused at field, sheet kept, Try again |
| Accessibility and sizes | 1 | axe 0 serious, keyboard path, 375/1024/1440, 200 % |
| Speed | 1 | under 1 s every view |
| Visual quality | 1 | lead-1024.png, cards-1440.png |
| Trust and sources | 1 | URL + read date per rule, disclaimer, Sample marks |
Could not test: a real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); real grids.

## Questions (left-out work, for the Lead)
* challenge.md "Agreement" is empty: the tech lead's approval under P-223 (4) is not recorded; concept §2 still says
  `personId` where the build ships `assessmentBadge`.
* Rows to name: FSW gap to pass with a cited `pass_mark` (AS-1c), factor labels (Finding 5), badge on the Leads list
  (concept Q2), founder question 2 (Sample disclaimer wording) as a records item.

Verdict: Changes 89970405a01b269578b530cb34185eb2cbc54738
