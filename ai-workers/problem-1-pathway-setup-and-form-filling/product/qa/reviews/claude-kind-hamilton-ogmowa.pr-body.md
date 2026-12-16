Title: runtime: NF-1 (R1.52, R1.97) — journeys j_52 and j_97 for the nightly walks ("no journey", P-405)

No migration. No shared contract changed. Two new journey files only: `studio/tests/journeys/j_52.ts`, `studio/tests/journeys/j_97.ts`. No app file changes.

## Explainer
What changed: the 10 Dec nightly (run 48472556068) failed "FAIL j_52: no journey (P-405)" (walks batch 2, job 148900805532) and "FAIL j_97: no journey (P-405)" (walks batch 4, job 148900805431).
Where the list comes from: `nightly.yml` job `walks-plan` runs `studio/tools/walk-plan.mjs --event nightly`, which walks the journey of every row marked Works in `qa/CAPABILITIES.md`; a Works row with no `tests/journeys/j_<n>.ts` is a FAIL entry, unless it is in `NO_JOURNEY_YET` (Lead 26's ruling, frozen, "only shrinks"). R1.52 and R1.97 are both Works (rows at `qa/CAPABILITIES.md` lines 198 and 219) with Done-when clauses a person can walk, so taking them off the list is not allowed and not right: this PR writes their journeys, in the style of their neighbours (`j_53.ts`: an isolated copy, a real browser, W steps, DW judges each with an NR stand-in, axe, step screenshots).
* **j_52** (R1.52 "A connected mailbox sends from the staff address and files replies on the record; no SMS anywhere (WhatsApp: Release 2, P-987)"), cut from qa's walk `tests/qa/check_qa_r152_walk.ts` to the row's clauses: W1 the Owner signs in by the sign-in screen and connects the firm mailbox (Connections › Gmail › Allow on MailboxPort's fake; card masked); W2 a lead's email is filed on the lead by rule and shows under Emails; W3 reply from the lead's thread: From the firm mailbox (masked), an empty reply refused in words, sent To the lead (one outbox row, one `mail.sent` line); W4 the reply is stored as an outbound email filed on the lead and shows in its thread; W5 no SMS: the channel enum is EMAIL,WHATSAPP, and no walked screen (Connections, the lead's page, the reply form, the thread) offers or names SMS or WhatsApp (NR: a stand-in reply form offering "Send as SMS" fails); DW1 the stored reply's mailbox and From are the connected mailbox's (NR: a stand-in From fails).
* **j_97** (R1.97 "Each line holds the hash of the one before; a changed or removed line is detected by the check; the daily export lands in S3 Object Lock in ca-central-1"), on My account › Trust › Verify now (IR-8, P-937), with two firms of our own (a Sample firm gets the Sample-chain words): W1 open Trust from the menu; W2 Verify now: "No break found in n lines read", n = the firm's lines; W3 one line changed underneath (database owner, triggers off) → after the page's own one-minute wait, "Needs attention … from line 2", no line content shown; W4 a second firm, one line removed → "Needs attention … from line 2"; W5 the card's Activity log link opens; DW1 every line's prev_hash = the previous entry_hash (first = zero) and entry_hash = SHA-256(prev_hash || `aud_event_canonical`) (NR: a chain with one line left out fails). Clause 3 (S3 Object Lock) needs AWS: the walk prints a NOTE naming its proofs (`check_qa844_chain_anchor.ts`, qa's evidence files of 5 and 7 Dec); not walked (US$0).
Why: the demo is on 13 Dec; the nightly must be green.
What could break: nothing in the app; the two journeys walk on their own isolated copies (:4552, :4797).

## Plan
1. Find the list's source and the rows (done: `walk-plan.mjs` nightly plan, `qa/CAPABILITIES.md` R1.52, R1.97 Works). 2. Write j_52 (done, 6d7ca5c). 3. Write j_97 (done). 4. Walk each with `walk.mjs`, run the touched suites, a fresh reviewer on the head.

## Done when; stop after 3 tries on any failing step, then "Question for the tech lead"
* `node studio/tests/journeys/walk.mjs j_52` exits 0: **15 PASS, 0 FAIL** at ff5bcb0e7a ("walk j_52: 15 PASS, 0 FAIL; 0 video, 1 trace, 14 step screenshots"; `journey j_52: exit 0`); 14/14 before review round 1.
* `node studio/tests/journeys/walk.mjs j_97` exits 0: **12 PASS, 0 FAIL** at ff5bcb0e7a, three walks in a row, two with `JOURNEY_STRICT=1` as the nightly runs it ("walk j_97: 12 PASS, 0 FAIL; 0 video, 2 trace, 14 step screenshots"; `journey j_97: exit 0`). Try 1 was 11/12: DW1 read psql's base64 output, which wraps lines; fixed by reading hex (a reader fault, not the app's).
* The next nightly's walks list R1.52 and R1.97 as PASS, not "no journey" (after merge).

Mutation: DW1 of each journey runs its judge on a stand-in and must fail there (the NR lines PASS: a stand-in From address; a chain with one line left out). j_97 W3/W4 are themselves the fail side of the chain check (a changed and a removed line are found).

## Checks and results
* Walks above (each on its own isolated copy started and stopped by `walk.mjs`, live AI off, `PLATFORM_IDENTITY=local`). No video locally (Playwright's ffmpeg not installed in this container); trace and step screenshots kept.
* `graph.mjs --check`: exit 0 (G1 0, G2 0, G4 0, G5 0) · `count-any.mjs --against origin/main`: 413, the same as the base · `pr-body-check.py`: exit 0 (its "Completes:" warning: none added on purpose, both rows are already Works; this PR adds their journeys, it completes no item).
* `run-suites.sh --changed origin/main..HEAD` at 997eb4722f selects every suite that reaches a journey file through `walk-plan.mjs` (hundreds), so it ran to the 25-minute cap I gave it (exit 124, no FAIL line before the cap). Per `/next` §4 the suite that uses the two files directly ran: `run-suites.sh --only "check_walk_plan.ts"`: exit 0, 19/19 PASS. The PR's GitHub check runs the rest.

## Review round 1 (a fresh reviewer on 997eb4722f691ab0f0f5e79d68c4402911ecaa03): Changes, 2 Important, 3 Nit, 2 Pre-existing
Record: `screens/J-52/review-nf1.md` (both journeys). The reviewer walked each twice: j_52 14/14 twice; j_97 failed once (9/10, W4 timed out) and passed once.
* **I1 (j_97 W4 flaky), fixed in ff5bcb0e7a:** Verify now was pressed before the Trust page's first live read came back; that read, answered after the press, hid the press's answer (`trust-page.tsx:55`). The journey now waits for the live box and network idle before each press; if the answer is still hidden it presses once more as a person would (the server's 429 makes the page re-read the stored answer), printing a NOTE when it does. After the fix: 3 walks in a row, 12/12 each, no re-press needed.
* **I2 (j_52's SMS 422 proved nothing: any extra key is 422 under `z.strictObject`), fixed in ff5bcb0e7a:** the 422 half is gone; W5 now reads each walked screen's whole text for SMS or WhatsApp, with an NR stand-in, and keeps the enum read.
* **Nits, fixed in ff5bcb0e7a:** the made-up `/front-office/whatsapp` route and its swallowed timeout removed (covered by the screens judge); "one outbox row" now counts the rows to the lead (= 1); the fixed 600 ms wait replaced by a wait on the reply text.
* **Pre-existing, not in this PR (one row each recommended):** P1 `trust-page.tsx:55`, a live read sent before a Verify press and answered after it hides the answer (a person pressing within about a second of opening Trust loses "Needs attention"): recommended a runtime row (compare the read's send time, or re-read after a press). P2 `tests/qa/check_qa_r152_walk.ts:179-180`, the same 422 line: qa's file, for qa.
* **Reviewer's questions:** R1.97 clause 3 (S3 Object Lock) is a NOTE only, so the nightly's PASS covers clauses 1-2: recommended as is (no AWS from a walk, US$0; its proofs are named). The staff member's own mailbox send is proved by `check_r152_send_from_staff.ts`, not walked: recommended as is (the firm mailbox is what a person connects in the walk).

Duplicate check: read origin/main 6076ff2fbb9a614e555e4302b778d32ceaa7e761 at 20:47 IST; searched `studio/tests/journeys/` (no j_52.ts, no j_97.ts), open PRs and `BACKLOG.md` for j_52 / j_97 / NF-1 (none), `qa/CAPABILITIES.md` (R1.97's own note: "no j_97, so the nightly walks list R1.97 as no journey (P-405): question 1 in the report"); none.
Docs read: none (no new library API; Playwright and axe as the neighbouring journeys use them).

On the demo: nothing changes on :4400 (test files only).
Cost: US$0 (live AI off, no paid call, no AWS call). Context share: about 35%.

## Review round 2 (diff only, 997eb4722f..ff5bcb0e7a): Approve, 0 Important
The reviewer re-walked on the head: j_97 12/12 twice (once with `JOURNEY_STRICT=1`, no second press needed), j_52 15/15 with `JOURNEY_STRICT=1`. All round 1 findings fixed; Pre-existing 1 (`trust-page.tsx:55`) stays open for its own row. Journey score 7.5/10, the low criteria from that product race and the 1024 px / keyboard passes a journey file for a Works row does not add (the rows' own packs cover them).
`Reviewer: Approve 93707e4d69b8ac0fed0ed1e500f6d8b7b3ec9183`. Commits after it are records only (this body, `screens/J-52/review-nf1.md`).

## Questions for the tech lead
1. **Records after the Approve:** the head after 93707e4d69 adds only records (this body and the review file). Recommended: `Lead allows round 3:` or accept the Approve on 93707e4d69 as the label guard's line for a records-only change.
2. **Pre-existing `trust-page.tsx:55`** (a Verify now answer hidden by a live read answered after the press): recommended a small runtime row after the demo.
