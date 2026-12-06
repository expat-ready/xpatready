Title: screens: R1.54 — FO-6ds addendum r154 part 1: Sign for the firm, Signed copy and Evidence, "Sent" words

**FO-6ds addendum r154 part 1, screens lane (R1.54, e-signature with evidence; QA-888; closes row FO-5s's W6).** The retainer's representative can now sign last for the firm from the retainer page. Anyone who may download a retainer can open its signed copy and its signing evidence from the retainer page and from the prospect's Retainer card. The Signature requests section stops saying "no one is emailed": the door emails each signer, so a request reads "Sent". Web only, on existing routes: no schema, no migration, no API change, no shared contract changed. Live AI off, US$0.

Brief: `product/design/briefs/FO-6ds-r154.md` part 1. Concept: `screens/FO-6ds/concept-addendum-r154-draft.md` r2, now also in `concept.md` as "Addendum r154" (Lead 39's answer 5). Approved by Lead 39 on #3220 (6 Dec 10:41 UTC: Q1 (a), Q2 split, Q3 FO-5s closes here) and confirmed by Lead 42 on #3220 (6 Dec 18:02 UTC: build part 1, not the #3367 concept).

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (FO-6ds, FO-5s, QA-888), open PRs (search "FO-6ds", "FO-5s", "QA-888": only #3220, the concept record), main's code at 02534afd6 (`grep -rn firm-signing-link web/src` → none; no "Signed copy"/"Evidence" in retainers/), qa/BUGS.md (QA-888 Open); found #3367 (FO-6ds's original concept, merged 24 Nov), which this PR does not repeat (Lead 42 on #3220); none for part 1.

## Explainer
What changed: one new file, `web/src/modules/front-office/retainers/firm-sign.tsx`, with two parts.
* `FirmSignCard` (S1) sits on the retainer page in Client signed. The representative ticks "I agree to sign this agreement electronically." and clicks **Sign for the firm**. The firm signer's link (FO-6 part 4c) then opens in a frame titled "Signing page", with Cancel and a new-tab link. The frame closes as soon as the firm's signature is recorded, and the page then reads Signed.
* `SignedFiles` (S2) shows **Signed copy** and **Evidence** (FO-6 part 4d's download link). They appear on the prospect's card, after "Signed by <client> and <representative> on <date>.", and in the retainer page's "has already signed" notice.

Smaller changes: `retainer-page.tsx` and `retainer-card.tsx` place the two parts; `retainers/contract.ts` adds the signing state's shape and the consent words; `sign/contract.ts` and `sign/signature-requests.tsx` change the words (C-1) and hide the firm-signer select (D-0).
Why: R1.54 W3 and W6 by screens. QA-888: the representative could only sign by API. FO-5s W6: the card had no signed copy. The old words said "no one is emailed", which is no longer true.
What could break: the Signature requests panel loses its "Firm signer (optional)" select. The API still accepts a firm signer, and PR 2 brings the select back under its own guard. Requests made earlier keep their firm signer and their words.

## What and why
* **A-1:** the card shows only in Client signed. Only the retainer's representative (`representativeStaffId === me.staffId`) gets the checkbox and the button. Anyone else reads "Waiting for <representative> to sign for the firm.". Between the firm's signature and Signed, everyone sees "… signed. Filing the signed copy…" and no button (challenge M1).
* **A-2:** the button stays disabled until the box is ticked. The words are the door's own (`CONSENT_TEXT`), pinned beside their version in `retainers/contract.ts`, because no staff route returns them. The API records consent once.
* **A-3:** the frame shows "Loading the signing page…" until it loads. A fresh link is asked for 30 s before the link ends, but only while the frame has not loaded.
* **A-4:** while the retainer is Client signed and its request has not ended, the page re-reads `GET retainers/:id/signing` every 10 s, doubling after a failure up to 60 s, and pausing while the tab is hidden (breaker m1, m2: not only while the frame is open). It closes the frame when the FIRM signer's `signedAt` is set or the request ends. When the request ends, it reads the retainer again; on Signed it shows "Signed. The signed copy is filed on <client>." and the focus moves there.
* **A-5:** every refusal is shown in the API's own words. A stale wording (409 CONSENT_CHANGED, or the 422 field) reads "The consent wording changed. Open the agreement again to read it.", unticks the box and reloads. CHANGED, CLIENTS_FIRST, SIGNED_ALREADY, NO_LIVE_REQUEST and NOT_THE_REPRESENTATIVE reload the page. A lost connection reads "We could not open the signing page. Try again.".
* **B-1 / B-2:** Signed copy and Evidence show only when the request is Signed with evidence and the person has `agent/retainer:download`. Each downloads through a short-lived link with the staff token. A 410 reads "This download link has expired. Try again."; a 409 shows the API's words.
* **C-1:** SENT reads "Sent", with the tip "Waiting for the signers to open the emailed link.". The row reads "Sent <date>", the toast "Sent for signature: <title>.", and the button "Sending…" while it sends. The BR-10 notice is gone. **D-0:** the firm-signer select is hidden.
* Lost prospects keep no Send button (BR-1, Lead 18's Q2, unchanged).

## Plan
1. Duplicate check (above). 2. S1-S3 + D-0 (done). 3. `tests/check_fo6ds_r154_browser.ts` (new), and `check_fo6ds_send_browser.ts` with its BR-10 and BR-5 lines turned into C-1 and D-0 (done). 4. J-54 on a fresh copy. 5. Mutations. 6. A fresh Opus reviewer and a breaker on the exact head (breaker: yes, signing for the firm). 7. `Reviewer: Approve <full head sha>` staged for the Lead; this lane does not label, mark ready or merge (the Lead's brief).

## Done when; stop after 3 tries on the same test
Done when (Lead 42 on #3220): the new `tests/check_fo6ds_r154_browser.ts` has one pass and one fail for each of S1-S3; j_54 W3 and W6 pass on this lane's own isolated copy; a fresh Opus reviewer posts "Reviewer: Approve <full head sha>"; the breaker passes. Stop after 3 tries on the same test and ask as a "Question for the tech lead" PR comment.
* **S1** pass: the representative signs from the page and the retainer turns Signed (J-54 W3 by screens); consent recorded once with one audit line after two opens. Fail: another Owner sees the waiting line and no button (forced POST → 403); unticked → disabled; a stale wording → the words; CLIENTS_FIRST in words with no frame; a reload in the filing gap shows no button (M1).
* **S2** pass: the page's and the card's Signed copy hash equals `evidence.sealedSha256`, and Evidence equals `auditSha256` (J-54 W6, FO-5s). Fail: no buttons before signing, none on paper (the API answers 409 NO_E_SIGNED_COPY), and firm B gets 404 and "Retainer not found".
* **S3** pass: the toast reads "Sent for signature: <title>." and the row "Sent". Fail: no text on the section matches /no one is emailed|Recorded/. D-0: the panel has no firm-signer select.
* Keyboard only through S1 (Tab, Space, Tab, Enter opens the frame) and S2 (Enter on Signed copy downloads; Tab reaches Evidence). axe-core is clean and nothing scrolls sideways at 375, 1024 and 1440 (Client signed and the signed card). The button is at least 44 px tall at 375.

Mutation: firm-sign.tsx `mine` always true (every viewer the representative) -> S1 A-1 fail step stops the run: the other Owner's waiting line never shows (TimeoutError, exit 1)
Mutation: sign/contract.ts SENT label back to "Recorded" -> S3 C-1 pass and C-1 fail both fail (exit 1)
Mutation: firm-sign.tsx the frame not closed on the firm's signature (`!firmSigned` dropped from `framed` and the "Filing" branch made `firmSigned && !framed`) -> S1 A-4 pass "M1, forced read, frame open" fails (exit 1). Dropping `!firmSigned` from `framed` alone survives (41/41): the render already shows "Filing" before the frame when the firm has signed, so that guard only stops the renew timer (said in review round 1's answer).

## Checks
* `tsx tests/check_fo6ds_r154_browser.ts 4441 xr_studio_screens_r154` on an isolated copy (`PLATFORM_IDENTITY=local`, stand-in rail, never :4400): **37 passed, 0 failed (exit 0)** at 0d4a9b1fb. After review round 1's fixes and the breaker's, on a fresh copy (`isolated.sh r2 4444`): **43 passed, 0 failed (exit 0)**; on the same copy `check_fo6ds_send_browser` 51/51, `check_fo5s3_end_panels_browser` 23/23, `check_fo5s_retainer_screens_browser` 66/66 (exit 0 each).
* Neighbouring retainer suites, each on a fresh copy (`isolated.sh nb 4443`): `check_fo5sd_declined_browser` 20/20, `check_fo5s3_end_panels_browser` 23/23, `check_fo5s_retainer_screens_browser` 66/66 (exit 0 each). On the shared copy, run while the reviewer and breaker used it, they timed out: the reviewer saw 401 "You signed in on another device" there (one session per person), not a code cause.
* `run-suites.sh --changed origin/main..HEAD` picks every suite (new web files map to no known route); per `/next` §4 I ran the suites of the files I touched (above), and the PR's checks run the rest.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* `tsx tests/check_fo6ds_send_browser.ts 4441 xr_studio_screens_r154`: **51 passed, 0 failed (exit 0)**.
* `tsc -p web/tsconfig.json --noEmit`: no errors. `eslint` on `retainers/` and `sign/`: clean.
* J-54 on a fresh isolated copy (`isolated.sh j54r154 4442 start --ttl 60 PLATFORM_IDENTITY=local`, then `tsx studio/tests/journeys/j_54.ts j54r154 4442`, stand-in rail): **22 passed, 0 failed (exit 0)**. W3 passes, and so does W6, including "the prospect's card offers the signed copy" (PASS, was HELD). On the breaker-fix head (456b3cb) one run held that line: j_54 counts the buttons as soon as the card says Signed, while the buttons waited for the signing state. Fix: a Signed retainer's card stays "Loading the retainer…" until that read is done, so the line and the buttons appear together (no layout shift). After it, on two fresh copies (`isolated.sh j54g1 4445`, `j54g2 4445`): **22/22 each (exit 0)**, W3 and W6 with the card's button PASS; `check_fo6ds_r154_browser` 43/43, `check_fo5s_retainer_screens_browser` 66/66, `check_fo5sd_declined_browser` 20/20 on `r2`.
* Each mutation above was run on the same copy after a web rebuild, caught (exit 1), then reverted and rebuilt.

## Review rounds
* **Round 1 on 0d4a9b1fbaacc22e734bec6aab28a19cb287fdf7:** fresh Opus reviewer, verdict Changes: 2 Important, 3 Nit, 1 Pre-existing; journey score 8.5/10 (`screens/FO-6ds/review.md`, `journey-test-reviewer-2026-12-06.md`). Answers:
  * **Important 1** (LINK_LOST said "Send it again"; LINK_ENDED/LINK_LOST left a dead, ticked button): fixed. LINK_LOST now has its own words pointing to Withdraw or Signed offline. Both codes untick the box and read the retainer and its state again. There is a forced-answer fail line for each code.
  * **Important 2** (M1's frame close unproven): fixed with a fail line that forces "firm signed, still Client signed" while the frame is open. The mutation is above.
  * **Nit 3** (consent words not pinned): fixed. The check imports `door.ts`'s words and version and compares them with the web's.
  * **Nit 4** (a new `onChanged` on every render): fixed with `useCallback`.
  * **Nit 5** (no error line when the signed-files read fails): fixed with "Could not load the signed copy." and Try again.
  * **Pre-existing 6** (graph.mjs misses `${…}` paths): left for a tools row.
* **Breaker, round 1 on 0d4a9b1fb: Pass** (no Blocker or Major; 5 Minors, `screens/FO-6ds/break-report.md`), all fixed:
  * **m1** (a request withdrawn while the frame was open left it open, polling): the page now reads the state while the retainer is Client signed and its request has not ended; an ended request (Signed, Cancelled, Expired, Declined) closes the frame and reads the retainer again. Fail line added (forced read CANCELLED).
  * **m2** (a signature in a new tab after Cancel was missed): the same polling covers it.
  * **m3** ("Failed to fetch" on a lost download): our words now. Fail line added.
  * **m4** (focus lost when the frame closes): the focus moves to the card's heading, then to the success line.
  * **m5** (the new-tab link 20 px at 375): now at least 44 px.

* **Round 2 on 456b3cb44a:** the reviewer re-checked the fixes: Approve 456b3cb44a44868b73938fda1afbce268d69b572 (PR comment). The J-54 race fix above came after it, so the new head gets a fresh reviewer's whole-head review (REVIEW.md §6).

## Questions for the tech lead
* Requests sent before this PR with a firm signer stay "Client signed" until part 2 (the reviewer's note; G4 in the concept). Recommendation: part 2 next, as Lead 39 ordered.
* `tests/journeys/j_54.ts` (qa's journey) is not in this PR's touch list, so it stays unchanged. Its W3 still asks for the firm's link by API; the screen path is proven by `check_fo6ds_r154_browser.ts`'s A-4 line. Its W6 card step counts the card's Signed copy button, which now exists (PASS instead of HELD). Recommendation: qa switches W3 to the screen in its next journey PR.

## Size
Code and tests: see the diff. This body file is read by the PR opener.

Cost: US$0, no model call, no vendor call, no live email. Docs read: none (no new library API; react-query's `refetchInterval` function and Playwright's `route.fetch`/`fulfill` are already used in this app and its checks). Context: about 45% of this session.
On the demo: :4400 after merge. Open a retainer in Client signed as its representative to see Sign for the firm, then the prospect's Retainer card for Signed copy and Evidence.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowpEwGxqpvE9vN7QUU
