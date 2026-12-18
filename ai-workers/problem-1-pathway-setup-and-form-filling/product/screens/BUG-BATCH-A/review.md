# BUG-BATCH A (P-1094) — round 1 review, head 8e852dfb80c5cf80c45ff86af39b1cc6457a5a20

1 Important, 2 Nit, 1 Pre-existing

Scope: `git diff origin/main...HEAD` (627327e553..8e852dfb). Fix PR: QA-358, QA-360 (1) and QA-407 are root-cause fixes at the screen (the words are mapped where the screen shows them; engine words for the person's own pages are kept, BR-10).
Ran: `TZ=UTC tsx studio/tests/check_bug_batch_a.ts` 15/15, exit 0. Browser check not re-run (no isolated copies allowed for this review); read the builder's 4 shots. No existing test file changed or weakened.

## Findings
1. **Important — words untrue in one state (not_adult).** `web/src/runtime/bug-batch-a.ts:18-20` (`officerLinkWhy`), shown at `web/src/runtime/privacy.tsx:193`. `LINK_WORDS.notAdult` ("…it was sent to someone who cannot have their own link. Ask whoever sent it for a new one.") also ends with " Ask whoever sent it for a new one.", so the officer's row now reads "…cannot have their own link. Send a new link to let them answer on their own again." On that row the person is not an adult: `can.send` is false (`api/src/person-link.ts:154`), no Send button is shown, and the line above it is `why_not`. The new sentence contradicts itself and the row. The unit check covers taken_back, superseded, locked and expired only (`tests/check_bug_batch_a.ts:33`), so it does not catch this. Bug class: state not covered / untrue words. Fix: map not_adult on its own (e.g. keep only "This link no longer works: they cannot have their own link (under 18 or no date of birth)." with no send advice), and add a not_adult row (`row({ voidedAt: day, voidWhy: "not_adult" })`) to the QA-360 FIX lines asserting no "Send a new link".
2. **Nit — evidence: the 390 px shot doesn't show the changed row.** `qa360-officer-own-links-390.png` shows the Forms panel's wrapped text, not the Own links row (the viewport change loses the scroll in `shot()`, `tests/check_bug_batch_a_browser.cjs:17`). Fix: `scrollIntoViewIfNeeded()` after each `setViewportSize` in `shot()`, or pass the locator.
3. **Nit — the row file names a check that fails today as proof.** `web/src/runtime/MODULE.rows/BUG-BATCH-A.md:1` lists `tests/qa/check_qa357_qa358_c616_words.cjs` for QA-358, but the PR body says it stops on its locator since QA-1127. Fix: name `tests/check_bug_batch_a_browser.cjs` there instead (or say the qa check needs its locator fixed).
4. **Pre-existing — the case side ignores the firm's time zone.** QA-407's fix (`bug-batch-a.ts:27-28`) is right for C6: the case side uses America/Toronto everywhere it names a zone (`representative-review.tsx`, `employer.tsx:23`), and `platform.time_zone` defaults to Toronto as "the zone the case side uses" (`api/src/platform/settings.ts:220`). But a firm that sets another zone still sees Toronto times on case pages, unlabelled. For a later row (case pages read `platform.time_zone` and label the zone); not this PR.

## Checked and fine
* QA-358 link-mode mapping: `io.mode === "link"` is set only by `link-page.tsx:43` (the person's own link); the client's family link and the portal use `client`/`portal`, staff views never set `link`. Mapping happens before the Set, so by_principal and by_client collapse to one line. Each state: by_principal/by_client (named, generic, and the adult-child note) → "Answered for you by the person who started the application…" (true: questionnaire-channel answers are the client's, `engine/runtime/case.ts:101`; same phrase as `questionnaire.tsx:730`); staff → "Declared: entered by staff; it fills the forms now"; waits → "The firm checks it before filing" (no producer on main); person_own, officer unchanged.
* QA-360 (1): taken_back, superseded, locked, expired read true for an adult's row (Resend / Send to a new address are on the row). Person's own dead-link page unchanged (BR-10; `check_c616_privacy_browser.cjs:187` still holds).
* QA-407: both `when` uses in `readiness.tsx` (211, 232) move to Toronto; `check_c76_ready_browser.ts:179` only asserts a year, still passes.
* Spot-checked the PR body on main 627327e553: QA-433 already fixed (`filing-changes.tsx:74-76` `addRoleOffer`, disabled with reason) — true; QA-357 already fixed (`privacy.tsx:43` `privateHeadline`) — true; QA-434 skipped as a product question because `tests/runtime/check_c115_employer_browser.cjs:14` asserts "Not offered: …" — true. QA-438 skipped as P-1024's own row (`BACKLOG.md` QA438-STUDY-PERMIT-GATE) — true.

Journey score (reviewer, from the builder's 12/12 walk and shots; not re-walked here): 8/10 — QA-358 and QA-360 walks read right at 1440; the not_adult state is unwalked and wrong (finding 1).

Reviewer: Changes 8e852dfb80c5cf80c45ff86af39b1cc6457a5a20

---

# BUG-BATCH A (P-1094) — round 2 review (diff only, P-277), head 9b0dfec70488bc89584ad1fefd67d792b52f4e34

0 Important, 1 Nit, 0 Pre-existing (new in this round)

Scope: `git diff 8e852dfb80..9b0dfec704` only (4 files, +10 −4). Fix PR; each earlier finding below is fixed at the root cause.
Ran: `TZ=UTC npx --prefix studio tsx --tsconfig studio/api/tsconfig.json studio/tests/check_bug_batch_a.ts` 16/16, exit 0. No servers or copies started; read the new 390 px shot. No existing test weakened (one line added, one shot call given its row).

## Earlier findings
1. Important (not_adult words) — **fixed, root cause.** `web/src/runtime/bug-batch-a.ts:21-22` maps `LINK_WORDS.notAdult` on its own to "This link no longer works: the person cannot have their own link (under 18, or no date of birth).", with no send advice; same reason as the server's own audit line (`api/src/person-link.ts:313`). Import path resolves to `studio/contracts/person-link.ts` (same import as `privacy.tsx:13`). New line `tests/check_bug_batch_a.ts:38` asserts the not_adult row gets no "Send a new link" / "Ask whoever" and the first-row asserts (taken_back) are unchanged. PASS.
2. Nit (390 px shot) — **fixed.** `tests/check_bug_batch_a_browser.cjs:18` scrolls the row back into view after each `setViewportSize`; the new `qa360-officer-own-links-390.png` shows Sample Partner's row with "This link was taken back on 18 Dec. Send a new link to let them answer on their own again."
3. Nit (row file named a failing qa check) — **fixed.** `web/src/runtime/MODULE.rows/BUG-BATCH-A.md:1` now names `tests/check_bug_batch_a_browser.cjs`.
4. Pre-existing (Toronto vs firm zone) — not in this diff; stays for a later row as said.

## New in this diff
5. **Nit — words stale if the person later becomes an adult.** `web/src/runtime/bug-batch-a.ts:22`: the new line is in the present tense ("the person cannot have their own link"). If staff then add a date of birth that makes them 18+, `can.send` turns true (`api/src/person-link.ts:154`) and the Send button shows next to "cannot have their own link". Same gap as main's `LINK_WORDS.notAdult`, and the wording is the one round 1 proposed, so not blocking. Bug class: state words not re-checked. Fix (optional): "This link ended: when it was sent, the person could not have their own link (under 18, or no date of birth)."

Journey score (reviewer, from the builder's walk plus the round 2 unit check and shot; not re-walked): 9/10 — the not_adult state now reads true; the 390 px row is shown and readable (Nit 5 is a later-state edge only).

**Verdict: Approve** — no open Important.

Reviewer: Approve 9b0dfec70488bc89584ad1fefd67d792b52f4e34
