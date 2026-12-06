# FO-8-f3: fresh reviewer, whole head (REVIEW.md §6)

Head `bc6991e3da4faf845f837d62037db97cfc2c927c`, base `origin/main` d5cccb8e74, branch `claude/confident-cray-02bz4a`.
I read the whole `git diff origin/main...bc6991e3da -- ai-workers/`: `clients.tsx` OfferCard, the browser check and the
module card. I read the earlier review records only for context and did not rely on what they concluded.

**Summary: 1 Important, 0 Nit, 2 Pre-existing.**

## What I ran
* I made a clean worktree of the exact SHA and ran an isolated copy `fr_fo8f3` on :4676 (never :4400) with `PLATFORM_IDENTITY=local PROSPECT_WON_POLL_MS=500`.
  `check_fo8f3_offer_principal_browser.ts` passed **20/20, exit 0** on that copy, then **20/20, exit 0** again on a fresh
  restart (new database). After that I stopped the copy and removed the worktree.
* My own probe on the same copy, for a client named "X": at 400, 1024 and 1440 px there was no sideways scroll, the
  field, hint, "Why we ask" and button all fit, and no page error. Screenshot checked at 400 px and at 1440 px with the error state.
* I ran the contract directly (`NewCase.principal.displayName`, zod 4.6.7). It counts code points: "😀" fails, "😀😀" passes,
  61 emoji pass, 121 emoji fail. So the card's `Array.from(name).length` (`clients.tsx:210`) matches the server, and the
  comment at `:205-207` is correct.
* Mutation: I did not rerun it. With `askName` forced false, `[data-offer-principal-ask]` is never rendered, so
  `field.count() === 1` in "P1 pass" (`check…:108-109`) cannot hold. The builder's exit 1 is the result you would expect.

## Done when, line by line
| Line | Proved by | Held |
|---|---|---|
| 1-character name shows the field and opens with the typed name | `check…:103-109`, `:175-185` (body, one case, principal label in DB, client name unchanged) | Yes, twice |
| Normal name shows no field | `check…:189-199` (no textbox, no principal in body, offer's name used) | Yes |
| Keyboard and screen-reader labels | `check…:110-129` (label, describedby hint and error, alert role, Tab to "Why we ask", Enter, axe 2.2 AA twice) | Yes |
| Mutation line | see above | By reading the code |
| API unchanged | `check…:202-204`; no `api/` file in the diff | Yes |

## Findings

**1. Important: the card's "server refusal on the name field" path cannot run against the real server, and its test passes only because of a stub (bug class: stub shape mismatch / test proves nothing).**
`clients.tsx:267-272` reads `e.field("principal.displayName")`, and `StaffApiError.field()` (`web/src/modules/platform/session.ts:82`)
looks in `problem.fields`. The open-case route checks the body with `parse(OpenCaseFromOffer, …)` (`api/src/runtime.ts:280`
→ `:57`), which uses `problemFromZod` (`contracts/programs.ts:100-102`). That function answers with
`errors: [{ field: "principal.displayName", message }]` and **no `fields`**, and `problemOf`
(`web/src/modules/front-office/sales/contract.ts:6-13`) drops `errors[]`. So `onName` is always null for a real 400, and
a real refusal of the name shows under the button, not on the field. The check's "review n2" line (`check…:141-146`)
stubs a body with `fields: { "principal.displayName": … }`, a shape this route never sends. The check's own next stub (`:150`)
uses the real `errors[]` shape. The comment at `:267-270` and that test line claim behaviour the product does not have.
Today nobody sees this, because the card applies every contract rule first (`:206-214`) and a name 400 is not expected. Even so, REVIEW.md §3
counts a claim the tests do not prove as Important.
*Fix (either one):* (a) remove the `onName` branch, its comment and the `:140-146` check line, so the code says what it
does (a name 400 shows under the button with the server's words). Or (b) make the branch read the real shape: in `problemOf`, fold
`errors[]` items into `fields` (only where `fields` is absent), and change the stub at `:142` to
`errors: [{ field: "principal.displayName", message }]` so the line proves the real path. (b) changes a shared helper, so
run the tests that use `.field(` with it. Either fix treats the root cause, not the symptom.

**2. Pre-existing: a won prospect whose name has a hidden character or is one emoji never becomes a client, and nobody is told (bug class: silent drop).**
I won prospects named `Ann​Lee` and `😀` on my copy. No `case_client` appeared, and the only trace was the API log line
`FO-8: 1 won prospect(s) not taken in: <id>`. This is FO-8 intake, not this diff. It is logged for a later row.

**3. Pre-existing: `principalNameOf` counts UTF-16 units and the contract counts code points (bug class: unit mismatch).**
`api/src/case-clients/prospect-won.ts:147` (`name.length >= 2` after `cut(…, 120, true)`). Suppose a client's name were one astral
character (2 units). The offer would pre-fill it, the card would show no field, and Open would get the contract's 400.
I could not reach this through the product, because intake refuses such names (finding 2). The row keeps the API as it is.

## Questions (left out, P-582)
* Should intake (finding 2) and `principalNameOf` (finding 3) use the contract's code-point count? That needs an X-row or register row from the Lead.

## Journey test (reviewer role, the one score for this check)
Journeys: (1) a case officer on a won client "Q" types the principal and opens by keyboard only. (2) Error: Open with the
field empty, then with 1 character, an emoji, a zero-width space and 121 characters. All are refused on the card with plain
words, and nothing is sent. (3) A normal-name client gets no field and opens. (4) Recovery: a 422 PRINCIPAL_NOT_OFFERED reads the offer again, and typing clears the refusal.
(5) Widths 400, 1024 and 1440 px. Data underneath: one case, principal label = typed name trimmed, client name unchanged (check `:183-185`).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | P1 opens with the typed name, twice on fresh copies |
| Next step obvious | 1 | Labelled field + hint right under "Principal applicant"; button unchanged |
| Plain words | 1 | Hint, errors and "Why we ask" (names the client's name and the 2 to 120 limit) |
| Feedback and state | 1 | Error as alert, aria-invalid, focus back in the field; toast and landing on the case |
| Correct data | 1 | Trimmed name sent; DB principal = typed; no second case |
| Error recovery | ½ | A real server 400 on the name lands under the button, not on the field (finding 1) |
| Accessibility and screen sizes | 1 | axe WCAG 2.2 A/AA clean in both states; Tab/Enter; no sideways scroll at 400/1024/1440 |
| Speed | ½ | Felt instant, but I did not measure it (no `JOURNEY_STRICT` LCP/CLS run) |
| Visual quality | 1 | Field sits in the card's definition grid; 400 px stacks cleanly |
| Trust and sources | 1 | Simulated login keeps its "Simulated" pill; Sample rows only |

**9 / 10, pass (no 0).** To raise it: fix finding 1, and run the check with `JOURNEY_STRICT=1`.
Not tested: a real screen reader, and an intended user walking it unaided (D17 and D20 stay with the founder).

Fresh reviewer: Changes bc6991e3da4faf845f837d62037db97cfc2c927c

## Round 2 (diff only, REVIEW.md §6)
`git diff bc6991e3da..b1c9e623ca -- ai-workers/problem-1-pathway-setup-and-form-filling/prototype/` (clients.tsx and the check; the
fresh-review.md in that commit is this record).

**Summary: 0 Important, 0 Nit, 0 Pre-existing new in this diff** (Pre-existing 2 and 3 go to the tech lead as questions).

* **Finding 1: fixed with option (a), root cause.** `clients.tsx:264-269`: the `e.field("principal.displayName")` branch
  and its comment are removed. Every refusal now goes to `setRefusal` under the button, which takes the focus (alert, existing
  effect). The new comment says plainly why: the card checks the name itself first, and the route's 400 carries `errors[]`.
  The `:243` comment now says the field takes the focus only for the card's own refusal, which matches the code.
* **The check:** the `fields` stub and its "review n2" line are removed. The remaining stub uses the route's real
  `errors[]` shape (`check…:141-147`, renamed "fresh review 1"). It asserts the words are under the button, with no field
  error and no `aria-invalid`. The removed `unroute` was only needed for the removed first stub. `stub400` is still used.
* Nothing else changed. The card's own checks on the name (empty, 1 character, emoji, hidden character, 121 characters), the
  422 reread, and the P1, F1 and A1 lines are untouched.
* **My run on b1c9e623** (clean worktree, isolated copy fr2_fo8f3 :4677, never :4400): **19/19, exit 0**. The builder
  reports 19/19 on two fresh copies. The count drops from 20 to 19 by the one removed line.

Fresh reviewer: Approve b1c9e623ca4d63b5d12a89e169158a998b1c537d
