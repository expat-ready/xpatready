Title: screens: R1.107 — AS-2cs Share with client dialog (PDF preview, review state, Share) on the Assessment panel

Three additive GET routes beside AS-2c's share route (`assessment/share.ts`); no migration, no shared contract file changed.

Depends-On: #5263

**What and why.** AS-2cs, the last part of R1.107 (pathway assessment AS-2: five provincial streams, client copy). AS-2c (merged) made the client copy as an API only; j_107's W5 says "AS-2cs, the Share dialog on the panel, walks the same copy by screens". Built to its BACKLOG row (`task-spec.py AS-2cs`) on FO-15s's panel (#5263, in flight: this branch starts from its head f17faf2b1a and is rebased on main once #5263 merges). Concept first: `product/screens/AS-2cs/concept.md` (addendum to FO-15s), challenged by an independent challenger (`challenge.md`: "Build after these changes", 1 Blocker and 6 Majors; how each was taken is under Review rounds; no board, so no founder look, P-223 (4)).

**What a person can now do** (lead page and prospect page, Assessment section):
* **Share with client** (key `agent/assessment:share`: Owner, Admin, Case Manager) on each result card. On a **neutral lead** there is no button and the panel says "Engage the lead to share an assessment". A Case Officer (no share key) sees neither, and the screen asks for no preview.
* **The dialog** (right-side panel): the **review state**: "Reviewed by <name> on <day>", or, while the firm setting "Review before sharing" is on (P-607 (6), default on), "Review first", with Share disabled and **Mark reviewed** (with an optional note, AG-3-34) inside the dialog; with the setting off: "Not reviewed. Your firm allows sharing before review; the copy says so." **The preview** is the PDF itself, the exact copy the server would store, in a frame with "Open the preview in a new tab"; a Word copy (no PDF converter) is a download link, never a frame. **Share** stores and attaches the file (AS-2c's route): "Client copy stored on <name>'s documents. Nothing was sent.", and focus returns to the card's button.
* **Documents: client copies (n)** on the panel, newest first: program, shared on <day> by <name>, PDF or Word, **Open** (the stored file in a new tab). A copy of an erased assessment is listed as "Erased assessment (copy kept)".
* **"Send by email"** (PF-19s's composer) is not drawn: PF-19s has not landed (the row says so).

**Who may see the result (AG02-D9(3), AG-03 v1.5 §3.11; Lead 33's answer (a)):** "The result is never shown to a lead or prospect (web form, booking page, automatic message). A consultant's reviewed share with the client stays open (AG02-P78)." AG-3-38 asks for the client-facing artifact, reviewed and audited. So Share is only a consultant's deliberate, reviewed share after Engage (the person is then a client): never automatic, never on a form, booking page or message. Fail tests: S1 (no button on a neutral lead) and "AG02-D9(3) fail" (no message sent by any share; without a staff sign-in the copies, a stored copy and a preview are refused, 401).

**Touch list additions (Lead 33's answer (b): recorded here, not split).** Added to the row's Touch list: `api/src/front-office/assessment/share.ts` (three reads, below) and FO-15s's `web/src/modules/front-office/assessment/assessment-panel.tsx` (the button, the line, the list). Reason: the row's preview and "see the file on the person's documents" have no route on main, and the button belongs on FO-15s's cards. `assessment/share.ts` adds three reads, each through `Assessments.person` (firm, merge chain, the leads the reader may see; anything else the one 404):
* `GET …/assessment/shares` (`:view`): `can_share` (the share's own prospect-or-client test), `review_before_sharing` (the firm setting) and the copies. The screen invents neither rule.
* `GET …/assessment/:aid/share/preview` (`:share`): the same render as the share; nothing stored; one audit line `assessment.previewed` (ids only, challenge M1, AG-3-41); the engage rule holds, the review rule does not (a consultant reads the copy before reviewing).
* `GET …/assessment/shares/:sid/file` (`:view`): one stored copy of the person's chain, inline, no-store, nosniff, sandboxed.
The share itself is unchanged in behaviour (its body moved into `make()` and `standing()`, shared with the preview and the list).

**Plan:** concept → challenge → routes → dialog, documents list → browser check → mutation → reviewer and breaker → fixes.

**Checks** (isolated copies, never :4400; live AI off; US$0):
* `tests/check_as2cs_share_browser.ts`: **50/50, exit 0** on 22436dc85a (`run-suites.sh --only`, its own fresh copy), after round 3's and the fresh reviewer's fixes; **47/47** on b580a3714b; **46/46** after Lead 33's answer (the AG02-D9(3) fail test added); **45/45, exit 0** on the approved head be96116d38, twice, each on a fresh isolated copy (`isolated.sh screens_as2cs 4563 start`, then `run-suites.sh --only`, its own fresh copy); the round-2 reviewer's own copy 45/45 too. Round 1's head badaa7dd0f: 37/37 twice (the first run 36/37: the test's sign-in script threw inside the blob: PDF pages, test only).
* **j_107 W5 by screen**: the check's S3 walks W5 for the Ontario stream's two profiles by clicks (engage, review in the dialog, preview, Share, Open): the copy names the verdict ("Likely eligible", "Not eligible" with its failed rule "Not met"), the reviewer, each rule's official page and the disclaimer; nothing sent. `j_107` (isolated j107 :4477): **23/23, exit 0**.
* Related suites, `run-suites.sh --only` on be96116d38: `check_as2c_client_copy` 39/39, `check_fo15b_assessment_api` 40/40 (exit 0); `check_fo15s_assessment_browser` 56/56 run directly on a fresh copy (its usage line has `--tsconfig`, which run-suites cannot read: Question 3).
* `typecheck.mjs`: PASS (no new errors, 15 known). eslint on the changed files: clean. `graph.mjs --check`: exit 0. `count-any.mjs`: 413 → 413.

**Done when** (the row's lines, each a pass and a fail in `check_as2cs_share_browser.ts`):
* Review: S2 fail (setting on, not reviewed: Share disabled, a forced click stores nothing) | pass (Mark reviewed in the dialog with a note → "Reviewed by … on …: <note>", Share enabled).
* Preview: S3 fail side (the frame holds the PDF naming the verdict and the disclaimer, nothing stored, audited) | pass (after review the preview is read again).
* Share, and see the file on the person's documents: S3 pass (one copy, the toast, the Documents list, Open shows the stored PDF; both profiles) | S4 fail (an override after the preview: nothing stored, "This assessment changed since the preview.") then pass; S6 fail (a double click stores one copy) | pass (setting off: an unreviewed run is shared).
* On a neutral lead no button and the line: S1 fail | pass after Engage.
* A role without the share key sees no button: S5 fail (Case Officer: no button, no line, no preview request) | pass (the Owner's button, S1).
* Routes: S7 another person's copy under this person's path 404, a neutral lead's preview 409 ENGAGE_FIRST, a Case Officer's preview 403 | the person's own file is the PDF.
* Breaker M1: a preview answering 500 holds Share (disabled, a forced click stores nothing) | Try again loads it and Share is enabled. Breaker M2: a newer run while the dialog is open → it stays open, "This run is no longer the current one.", Share held | the current card's button opens on the newer run. Review I1: with the setting off, the preview's text is the stored copy's text.
* Keyboard-only, axe-core, 375/1024/1440: keyboard walks at 1024 and 1440 (Enter opens, Tab to Mark reviewed, Tab to Share, focus back to the card's button); axe-core (WCAG 2.2 AA) clean on every state; no sideways scroll on the page or in the dialog at 375, 1024, 1440; no PDF frame below 640 px (the link instead).

Mutation: the engage rule taken out of `make()` in `assessment/share.ts` -> check_as2cs_share_browser fails S7 (a neutral lead's preview answers 200: 36 passed, 1 failed, exit 1); restored -> 37/37. Also the round-1 code (badaa7dd0f's share.ts, share-dialog.tsx, assessment-panel.tsx) under the new check fails review I1 and breaker M1 (exit 1); M2's step was not reached there (the old dialog had closed after M1's forced share).

Completes: R1.107

Stop after 3 tries on the same test, then ask the tech lead.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("AS-2cs", "Share with client"), main's `web/src` (no `share` under modules/front-office/assessment), `api/src` (no read of `fo_assessment_share` but the export and the eraser), qa/BUGS.md; none.

Docs read: none (no new library API: React Query useQuery/useMutation, the app's Panel, Playwright popup and route events, Prisma relation filters, Express Response headers, as already used in this app).

Card: `api/src/front-office/MODULE.rows/AS-2cs.md`, `web/src/MODULE.rows/AS-2cs.md` (P-712).

Checks changed: one new check (`check_as2cs_share_browser.ts`). No suite left the run.

On the demo: http://localhost:4400 › Front office › Leads › a lead with an assessment › Engage › the lead page › Assessment › Share with client (needs a released assessable program: Demo › Reset to the six, then the provincial streams' loader).

Cost: US$0 (live AI off). Context: about 45% of this session's window.

**Explainer**
What changed: staff can preview the client's copy of an assessment, review it, share it and open it again from the person's record, all on screen.
Why: R1.107's client copy was an API only; AG-3-34, AG-3-38 and AG-3-41 ask for a reviewed, audited copy a consultant can share.
What could break: the Assessment panel does one more read per person (`GET shares`); each preview writes one audit line.

**Size (P-610; Lead 36's ask):** code and tests of AS-2cs are **687 changed lines**, under 800: `share.ts` 140, `share-dialog.tsx` 120, `documents.tsx` 41, `share/contract.ts` 29, `assessment-panel.tsx` 34, `check_as2cs_share_browser.ts` 323 (`git diff --numstat b631c448ca..HEAD`, FO-15s's head to this head); plus 4 lines of module card rows and 618 lines of records (concept, challenge, reviews, break report, this body), outside the count. GitHub shows about 2,830 because #5263 (FO-15s, 1,535 lines against main) is stacked under this PR until it merges; after the merge of main the PR shows only AS-2cs's 1,309. Nothing to split.

**Decisions** (recorded here; builders never edit DECISIONS.md, the tech lead records them):
* **Client copy words after P-236 (Lead ruling, Lead 35 on #5282, 6 Dec; P-294):** the client copy keeps its plain template words ("Likely eligible", "Possibly eligible", "Not eligible", `client-copy-template.ts`); P-236's case-check words are for staff screens. The dialog names no outcome word itself (round 3's fix), so the client's word is read only in the PDF preview.
* **Who may see the result:** AG02-D9(3) (Lead 33, above).
* **The firm setting in the preview's re-check (fresh reviewer's question):** a follow-up in AS-2s-f2 (Lead 35), not this PR.

**Deviations, said plainly:**
1. Touch list additions, recorded above (Lead 33 (b)).
2. "Journeys on the fake": the walk runs on the real routes with a cited provincial stream (as FO-15s, the reviewer there agreed).
3. "The person's documents": the front office has no documents tab for a lead or prospect, so the copies are listed on the Assessment panel as "Documents: client copies".
4. Each preview is audited (challenge M1), beyond the row's text.

**Questions for the tech lead: answered by Lead 33 (6 Dec).**
1. AG-3-38 and sharing after Engage: settled by the source, AG02-D9(3) (above); a fail test kept. Not a founder question (P-797).
2. The three routes: recorded as Touch list additions (above); not split.
3. FO-15s's usage line: fixed on #5263's head b631c448ca; re-checked after the rebase.
4. The lost prospect's line: follow-up row AS-2cs-f1 (the Lead's), not in this PR.
5. Repeat shares, an override just before Share, merged records: follow-up row AS-2s-f2 (the Lead's), not in this PR.
6. Test follow-ups (B1's other-firm and hidden-lead checks, round 2's Nit): with the follow-up rows.

**Review rounds** (newest first)
* Fresh reviewer, whole head b580a3714b (REVIEW.md §6): **Changes**, 2 Important (no loading or error state for the client copies read; a failed fetch on Open was a page error), both fixed in 22436dc85a with fail steps; journey score 8.5/10 (`review-fresh.md`). Round 4 (diff only, b580a3714b..22436dc85a plus records) allowed by Lead 35 on #5282 ("Lead allows round 4", and "Lead allows round 3" recorded for round 3).
* Round 3, diff only, on a4f900c049 (the merge of #5263's head b631c448ca, and the AG02-D9(3) test): **Changes**, 1 Important (after FO-15s's P-236 words came in, the dialog's line named the staff word, not the client copy's), fixed in b580a3714b: the line names no outcome; a check step fails on the old dialog.
* #5263's head b631c448ca merged in (a4f900c049, no rebase, no force push): `check_fo15s_assessment_browser` now runs under `run-suites.sh` (56/56), Lead 33's (c).
* Challenge (concept): Build after these changes. B1 met by design (every route through `Assessments.person`; tested in S7); M1 fixed (preview audited); M2 fixed (the run is read again before Share; S4); M3 fixed (bytes with the token, object URLs); M4 fixed (Word: a link, no frame); m1 (note), m2 (one click), m6 (loading, error, Try again), m8 (button variants) fixed; M5, M6, m3 are Questions 1, 2, 4; m4 answered in the list's wording; m7 met (Mark reviewed is offered whenever the run is unreviewed and the reader may review).
* Round 1 on badaa7dd0f: reviewer **Changes** (1 Important: with the setting off the preview's footer differed from the stored copy; 2 Nit; 1 Pre-existing in AS-2c's template wording), journey score 8/10 (`review.md`, `journey-test-reviewer-2026-12-05.md`). Breaker: 0 Blocker, 3 Major (M1 Share before a loaded preview, M2 silent close when the run stops being current, M3 = I1), 7 Minor (`break-report.md`). Fixed in 244b911c19 (I1, outline button) and be96116d38 (M1, M2, m4, m6, m7, m8), each Major with a fail test; m3, m9, m10 and Nit 2 are Questions 4-6.
* Round 2 on be96116d38 (diff only): reviewer **Approve**, 0 Important, 1 Nit (two notices together, left for a follow-up so the approved code head does not change), journey score 9/10. Commits after be96116d38 are records only (this file, the comments file, `review.md`).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSfR8Y14b7SPN1TXPT
