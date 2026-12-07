# qa capability R1.54 — Works: j_54 green on the BoldSign sandbox on main, 7 Dec 2026

Asked by Lead 52 (brief Q-54) and Lead 53/54, via Founder desks 3 and 4. Cloud qa, Opus 5.5 medium. Main **ba9befcf5** (#5804, FO-6jb-f3, merged 20:35 IST). Live AI off, US$0, the BoldSign sandbox only (no priced call), no priced button pressed.

## Verdict
**Works (P-339).** The pack is green on main's head on GitHub's runners, on the data its verdict counts on (the BoldSign sandbox rail):
**walks-boldsign [47851161044](https://github.com/expat-ready/xpatready/actions/runs/47851161044) on main ba9befcf53, job j_54 (146739921492): 22 PASS · 0 FAIL · 0 HELD**, rail "BoldSign sandbox (PLATFORM_BOLDSIGN_API_KEY present: the copy binds BoldSign, api-ca.boldsign.com)". Artifact `walk-j_54-boldsign-ba9befcf5…` (16075370503).

## The Done when, clause by clause
| Clause | Steps on BoldSign (run 47851161044) | Result |
|---|---|---|
| 1. Signing in the vendor's sandbox (no priced call) returns the signed file and its evidence, stored on the person | W1 provider BOLDSIGN with a BoldSign document id, no priced call. W2 client A signs on BoldSign's page through our door (CLIENT_SIGNED). W3 the representative signs last (SIGNED). W4 sealed copy stored under signing/ and hashed, downloaded with the stored sha256. W5 BoldSign's audit file stored and hashed with the consent text version, downloaded with the stored sha256. W6 listed in client A's documents (SIGNED_COPY); the card says "Signed … by ClientA… Sample and Representative (Sample)" and offers the signed copy | **confirmed** |
| 2. Any uploaded PDF can be sent for signature | W7 an uploaded PDF sent to two people as one OTHER request; each signs on BoldSign by their own link; the sealed copy is filed, hashed and listed on both; the prospect does not move. W8 a non-PDF is refused in words (422); no session gives 401. W9 the page offers Send for signature | **confirmed** |

No page error during the walk.

## How it got green (7 Dec)
* walks-boldsign 47772380258 (6f715a4c0) failed at W2: the test never picked a signature style. Fixed by #5747 (FO-6jb-f2).
* walks-boldsign 47825035106 (38064eb3a), attempts 1 and 2 (the founder's re-run), failed the same way at W3. The recording (traces 2 and 4) showed that a second signer's page also shows the first signer's signed box ("Required Signature Applied") first, and the test kept clicking it. Fixed by #5804 (FO-6jb-f3, test only): the test clicks the signer's own empty box first.
* Stand-in rail, for comparison: walks 47806273934 (f341ee87d) and two local walks on 0a742972a, 22/22 each (`2026-12-07-capability-r154-rewalk.md`).

## FO-6ds addendum r154 part 1 (qa/built/FO-6ds-r154.md), re-scored in this round
`tests/check_fo6ds_r154_browser.ts` on an isolated copy of main ba9befcf5 (qa_r154 :4471, stand-in page): **43/43 PASS**. This covers "Sign for the firm" from the retainer page (consent, then the frame), "Signed copy" and "Evidence" on the retainer page and the card, the "Sent" words, and refusals in words. With W3 also green on BoldSign through the firm's link, **QA-888 (the representative cannot countersign by screens) closes**. The marker is deleted.

## Bugs
Closed: **QA-879** (j_54 could not sign on BoldSign; fixed by #5747 and #5804; proof: run 47851161044) and **QA-888** (see above). Rows are in `history/qa-bugs-closed-2026-12-07-r154.md`. New: none. 0 Blocker · 0 Critical · 0 Major · 0 Minor.

## Not tested this round
* The 400/1024/1440 px replay, 200% zoom and axe on the signing screens: not re-run (the change was test-only; the screens are unchanged since the FO-6ds walk).
* BoldSign's live webhook (the walk uses its relay): a staging item, outside the Done when.

## Questions for the Lead
None.

## Suggestions
* *Later · Scaffolding:* the walks-boldsign workflow could run on a merge push to main that changes `tests/journeys/j_54.ts`, so a BoldSign fix is proven on its own merge without a hand dispatch (the job already runs on main only).
