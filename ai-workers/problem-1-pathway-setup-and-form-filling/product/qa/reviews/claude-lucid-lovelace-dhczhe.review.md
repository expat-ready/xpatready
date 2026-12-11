# Review: PR #6419, CP1-STILLNEEDED (R1.101, the family link) part 1 of 2, round 1

Fresh reviewer (no earlier round), head `f8cbc8a3edcf6410b1cff0c296f174aafc054b11` against origin/main `7af19e53f`. Read REVIEW.md, the judgement rules, the row and the PR body. No `screens/NN/` folder or concept covers this row, so the review is in this file (as the brief says). D1-D20 are not scored here: there is no screen concept to score them against. The BIC (best-in-class case-screen scorecard) checks that apply are in the short table below.

**1 Important, 3 Nit, 2 Pre-existing.** Risky PR (REVIEW.md §5): it adds three read doors with their own authorisation (permissions).

## What I ran (isolated copy `rvcp1` on :4481, AI_LIVE=off, PLATFORM_IDENTITY=local; stopped afterwards; US$0)
* `tsx studio/tests/check_cp1_stillneeded.ts 4481 xr_studio_rvcp1`: **32/32 passed**.
* `tsx studio/tests/check_cp1_stillneeded_browser.ts 4481 xr_studio_rvcp1`: **18/18 passed** (axe 0 violations at 375/1024/1440 px, no page error).
* My own probe on the same fixture (not committed). (a) The spouse uploads on their own link through the tus door: `case_document.uploaded_by = person:<subject>`, the item leaves both lists, and no "Received by your case officer" line appears. (b) The case officer uploads on the spouse's line and the spouse is then marked private: the family's `received_by_staff` holds nothing of the spouse's, the spouse's own link holds it, and the family sees only "Sample Spouse CP1: 18 still needed". (c) `GET /api/runtime/cases/:id/still-needed` as `user-O` gives 200; as `user-S` (another firm) it gives **404**.
* `graph.mjs --check`: exit 0. A walk through the portal's own sign-in screen at 1440, 1024 and 1024 px at 200 % zoom (journey report beside this file).

## Who sees what: checked, holds
* **Portal:** `ClientIdentity.case` (`platform/client-identity/service.ts:144-157`) checks firm and client before the read. Another client's case gives 404, and no session gives 401 (R1, B5).
* **Family link:** `Runtime.reach(..., "read")` (`runtime.ts:186`). Another client's login is refused (R1). Staff of another firm get 404 (probe).
* **Private adult:** the family sees a count only. `clientView` already drops their parts, `need(shown)` drops their lines and `receivedByStaff` reads only `shownPeople` (`still-needed.ts:171-180`). R4/B4 and the probe agree.
* **Own link:** `linkView` is cut to `owner === own`, the shared part included (`still-needed.ts:166-169`). It never shows the principal's or the child's items (R4 fail).
* **Minor:** a minor's items stay the family's (R4, B4).
* **Line states:** match `contracts/documents.ts:5`. Open = Requested and Rejected. Done = Received, Being checked and Approved. Not applicable and Waived leave the list. A line moves to Received only by an upload (`case-checklist.ts:443`), so the received rule cannot miss a staff "mark received" without a file.

## Findings

**I1 (Important): the "received by your case officer" rule's link branch is not proved by any test, and half of it is dead code.** Bug class: test proves nothing (untested branch).
* **Where:** `api/src/still-needed.ts:160-162`. The PR body claims "a done line whose current files no client gave (not a link, not the client login)".
* **Not proved:** both checks upload only through `POST /api/runtime/checklist-lines/:id/documents` as `user-P` or `user-O` (`tests/runtime/cp1-family.ts:53-56`). The `by.startsWith("person:")` branch is never reached. Deleting it would make every upload an adult makes on their own link read "Received by your case officer on …", and both checks would still pass. The probe shows the code is right today; nothing keeps it right.
* **Dead code:** the `personLink.findMany` set of link ids matches no row. The own-link door stores `person:<subject>` (`documents/client-link-door.ts:58`), never a link id. Yet every read runs that query.
* **Fix:** in R4 (after consent), upload on the spouse's line `S1` through `/api/link/files/uploads`, as `tests/check_csd1_part3.ts:127-131` does. Assert that the item leaves both lists and that no `received:<S1.id>` appears on the own read or the family read. Make it a pass/fail pair: a staff upload on another line of the spouse does show the line. Then drop the link-id query, or keep it with a test that needs it.
* This is a root-cause fix: the rule gets a test that fails when the rule is removed.

**N1 (Nit): R2's "second submit changes nothing" proves the answers door's existing lock, not this read.** Bug class: test proves nothing new.
* **Where:** `tests/check_cp1_stillneeded.ts:164-170`. It submits the same answer twice. The row's case is the firm item closing once.
* **Fix:** a second upload on `P1` with the seen version `v1` → 409, and the line's version stays `v1 + 1`.

**N2 (Nit): the received date is the UTC day.** Bug class: time-zone day.
* **Where:** `dayWords` (`engine/runtime/still-needed.ts:26`) uses the UTC day. The rest of the portal page draws dates in the reader's local time (`instantWords`, `case-page.tsx:65`).
* **Effect:** an upload late in the evening in a zone east or west of UTC can read a day off from the "Opened" line.
* **Fix:** send `on` as an ISO instant and draw it with `instantWords`, or state that the day is UTC.

**N3 (Nit): private counts use the person's name as their React key.** Bug class: non-unique key.
* **Where:** `web/src/runtime/still-needed.tsx:38` keys each count by its label.
* **Effect:** two private adults with the same display name collide.
* **Fix:** key by position, or carry an opaque key in the contract.

**X1 (Pre-existing): the questionnaire's own `missing` list asks things that do not fit the person.** This PR now shows that list to the client.
* **Seen on the walk** (`studio/var/rv/walk-1024-z1.png`, git-ignored): a 10-year-old child gets "Statutory declaration of common-law union: 4 answers to give" and "Signature: May IRCC … contact them". Every person gets "Request for a change of sex or gender identifier: 4 answers to give".
* **Source:** this comes from `caseView`'s missing rule (engine), not from this PR. For a qa row.

**X2 (Pre-existing): a GET writes rows.** `CaseChecklists.stored` (`case-checklist.ts:210-211`) runs `createMany(skipDuplicates)` on every read. This was already true of `GET /api/link/documents`. The portal now reaches it on every window focus. The write is harmless (it creates the same rows once), but a GET writes. For a later row.

## Questions for the tech lead (left-out work, REVIEW.md §1)
* **Q1: "Forms to sign" are absent (PR Q1).** The row's Done-when names "one form to sign" among the three items. The checks use a sent-back document in its place. The PR's evidence holds: no case-side state means "waits for the client's signature". The Lead should decide where that item goes (the builder recommends CP1-PORTAL-TODO).
* **Q2: the family link's page (PR Q2) and part 2 (`link-page.tsx`, after CP1-UPLOAD-STATE).** Part 2 should be named in the row's touch list.
* **Q3: the client sees a long list.** A fresh family case shows 59 items in a list 4,834 px tall, and "Updates on this case" sits below it. For the founder (P-473: UX improvements go to the founder first). Two possible fixes: collapse each person's group, or show documents first and put the answer parts behind a count. Not a defect against the row.

## BIC scorecard (applicable checks, 1024 px walk)
| Check | Result | Evidence |
|---|---|---|
| BIC-11 One primary action per panel | Met | No buttons in the section; no dead links (B1 fail) |
| BIC-14 Help in place | Met | "Show the questions" is a titled Details, reached by keyboard |
| BIC-18 States drawn | Met | Skeleton while loading; a "Try again" box for this section only; the empty line (B6) |
| BIC-19 Low cognitive load | Partly | One heading and three type sizes; but the count "19 still needed" counts parts, not answers, and the list is 59 items long (Q3) |
| BIC-20 Accessible, keyboard | Met | axe 0 at 375/1024/1440; 200 % zoom with no sideways scroll; 30 Tabs to pass the list |

**Journey score (reviewer, the one score for this check): 8.5 / 10, pass** (`claude-lucid-lovelace-dhczhe.journey-test-reviewer-2026-12-11.md`).

**Could not check:** a real screen reader; an intended client's unaided walk (D17 and D20 stay with the founder); PLATFORM_IDENTITY=platform client sign-ins.

**Verdict: Changes.** To fix: I1 (a risky PR: it must be fixed, or resolved with a one-line reason I accept).

Reviewer: Changes f8cbc8a3edcf6410b1cff0c296f174aafc054b11

## Round 2 (diff only: `f8cbc8a3e..3e3f38b5a`, head `3e3f38b5a6fd7537f7a536b74acd239c76be1610`)

**0 Important, 0 Nit, 0 Pre-existing (new).** I read only the round-2 diff (REVIEW.md §6).

Runs, on copy `rvcp2` :4482 (AI_LIVE=off, PLATFORM_IDENTITY=local; stopped afterwards):
* `check_cp1_stillneeded.ts`: **37/37 passed**.
* `check_cp1_stillneeded_browser.ts`: **18/18 passed** on the changed fixture.
* **Mutation:** I dropped `|| by.startsWith("person:")` from `isClientUpload` (`engine/runtime/still-needed.ts:26`) and restarted the server. P9 pass and R6 pass then fail (35/37). File restored.

Status of the round-1 findings:
* **I1: fixed (root cause).**
  * The rule is now `isClientUpload` in the engine, tested pure by P9 (a pass and a fail).
  * New R6 (`tests/check_cp1_stillneeded.ts`, R6 block) uploads on the spouse's own link through `/api/link/files/uploads`. The stored uploader is `person:<subject>`. The line leaves their list, and no "received by your case officer" line appears. In the fail case, a case officer's upload on the spouse's line does read "Received by your case officer" on their own link, and does not reach the family while they are private.
  * The dead `personLink` lookup and its `Db` injection are gone (`api/src/still-needed.ts`).
* **N1: fixed.** A second upload on P1 with the same seen version gets 409, and the line's version moved only once.
* **N2: not taken.** The reason is in the PR body: the firm's time zone is not available to the engine's caller yet; part 2 touches the same words. I accept that for a Nit; it does not block.
* **N3: fixed.** The key is now `${n}:${label}`.
* **X1, X2:** passed to qa, as the PR body says.

**Verdict: Approve.** No Important finding is open; this is a risky PR, and I1 is fixed.

Reviewer: Approve 3e3f38b5a6fd7537f7a536b74acd239c76be1610
