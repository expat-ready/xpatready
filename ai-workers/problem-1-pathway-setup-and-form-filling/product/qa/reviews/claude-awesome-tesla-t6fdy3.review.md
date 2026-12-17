# Review, round 1: claude/awesome-tesla-t6fdy3 (MINOR-BATCH-K, bulk Minor lane K, navigation and links)

Head reviewed: f4ecdc6d316013843f3c532867c02e0fa1343f4e · base origin/main 9787a65dd2 · diff `git diff 9787a65dd2..f4ecdc6d31` (9 files).
Not risky under REVIEW.md §5 (no money, permissions, schema, migration, CI or merge rules), but finding 1 changes what clients of a firm on hold can reach.

**1 Important, 1 Nit, 0 Pre-existing**

## What I ran
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_minor_batch_k.ts` (from prototype/): 15/15.
* Isolated copy `revk` on :4483 (started and stopped in one command): `GET /api/public/firms/sample-firm/branding` answers 200 while the firm is ACTIVE, and **404 once its status is PAYMENT_HOLD**.
* Code read: `api/src/platform/client-identity/sign-in.ts:88,93`, `service.ts:71,75`, `activation.ts:71`, `firm-allows.ts:6`, `portal/states.tsx:46-63`, `components/not-found-page.tsx`, `components/workspace.tsx:231-246`.

## Findings

### 1. Important: the whole portal of a firm on hold, or a closed firm, turns into "Page not found"
Bug class: over-broad inference (a 404 is read as "no such firm"). Status: covers the symptom only.
* `web/src/modules/front-office/booking-public/not-available.ts:11` treats any 404 from the public branding read as `missing`.
  `api/src/platform/branding/images.ts:94` answers that 404 for **every firm that is not ACTIVE or TRIAL**: PROVISIONING, PAYMENT_HOLD, SECURITY_LOCK, ABANDONED and DELETED. The probe above shows it for PAYMENT_HOLD.
* `web/src/modules/portal/frame.tsx:30` puts `missing` ahead of everything else, including a firm already known from `/me`. Then `frame.tsx:62` draws `<NotFoundPage/>` in place of the page. Every portal page goes through this frame: Sign in, Forgot password, Reset, Set up (activate) and the signed-in gate (`states.tsx:54-63`).
* What happens to a client:
  * **Firm on PAYMENT_HOLD, SECURITY_LOCK, PROVISIONING or ABANDONED.** The server still lets its clients in: sign-in refuses only DELETED (`sign-in.ts:88,93`, `service.ts:71`), and `firmAllows` always returns true (`firm-allows.ts:6`). On main these clients sign in and use their portal with no brand. With this PR they get "Page not found. It may have moved, or the link may be old." on Sign in, on Set up from their invitation email, and on Home while already signed in. That is a dead end, the kind of bug this lane exists to remove.
  * **DELETED firm.** BR-6 (the portal's session states, `states.tsx:3`: "a closed firm → a full page in the server's words") said "Portal closed. This firm's portal is closed. Sign-in is no longer possible." That page is now replaced by "Page not found".
* The PR body's "What could break" (1) says a suspended firm's "sign-in would be refused anyway". The code above shows that is not true, so the risk was missed.
* Nothing tests this. `check_minor_batch_k.ts:30-31` checks `brandMissing` only against status codes, never against firm states.
* Fix. Pick one:
  * (a) Show Page not found only when no firm has the key. For example, `publicFirm` (`images.ts:91-94`) could answer the "no firm" 404 with its own problem `code` (say `FIRM_UNKNOWN`), with `brandMissing` checking that code. A firm in any other state keeps today's unbranded portal, and BR-6's closed-firm words stay. A distinct code tells anyone whether a firm key exists. Firm keys are already public in booking and portal addresses, but that is the tech lead's call: see the question below.
  * (b) Leave the portal half of QA-1347 out of this PR and ship the booking half, which is sound.

  Whichever you pick, add a failing-first line: a PAYMENT_HOLD firm's portal Sign in still draws its form, and a DELETED firm's signed-in gate still shows "Portal closed".

### 2. Nit: the three "main" lines prove nothing
Bug class: the test proves nothing. Lines `tests/check_minor_batch_k.ts:25`, `:34` and `:56-57` test a string or lambda written inside the test, not main's code. For example, `mainGuard = () => false` followed by `mainGuard(...) === false` is always true. These lines pass on any branch and are not fail-before evidence. The real proof is the WIRED lines (5 of 15 fail with main's screen files, the Mutation line) and qa's replays.
Fix: drop the three lines, or rename them "note:" so the 15/15 count does not suggest more proof than it gives.

## The questions the brief asked
* **Does the link guard break anything legitimate?** I found nothing (`link-clicks.ts:8-21`):
  * Keyboard Enter has detail 0 and passes through.
  * Middle-click and the workspace's background-tab open use `auxclick` (`workspace.tsx:231,244`), which the guard does not hear. Ctrl-click has detail 1.
  * Triple-click text selection happens on mousedown and is not undone by preventDefault on `click`.
  * `dblclick` events still fire, and no `onDoubleClick` exists in `web/src`.
  * A link that opens a dialog opens it once on a double click, which is the point of EXPERIENCE §2.10.
  * Registration order holds: the guard is added when `main.tsx` is evaluated, before the workspace's own capture listener. It sits at the document, ahead of React's listener on the root. So `stopImmediatePropagation` stops both.
  * Root cause: fixed for links. A double click on a button that swaps into a link is out of scope.
* **Is Page not found right for a suspended firm's portal?** No. See finding 1.
* **Hook order in PortalFrame and useFrameBrand:** correct. Both early returns (`frame.tsx:30`, `:62`) come after every hook (`useState`/`useEffect` in useFrameBrand; `useEffect` and `useFavicon` in PortalFrame).
* **Booking 404 link to "/":** acceptable. It is the same way on as the app's own NotFoundPage for a signed-out visitor (`not-found-page.tsx:24`), and no firm-own domain exists in the routes. The why-line ("Ask the firm for its booking link") is the useful part. Booking half: root cause fixed.
* **Are the checks' "main" lines honest?** Partly. See finding 2. The PR body's Mutation line is honest: it is the WIRED lines that fail on main.

## Journey test (reviewer role): 6.5/10. Fail: below 8, and one criterion is 0
This score is limited and comes from code reading plus the API probe on the isolated copy. I did not walk it in a browser: the brief says this is not a new screen and limits me to this one file. Journeys:
* J1: a visitor opens `/book/no-such-firm`.
* J2: a visitor opens `/portal/no-such-firm/sign-in`.
* J3: a client of a firm on PAYMENT_HOLD signs in from the portal link.
* J4: a client double-clicks "Leads" on Home (qa's probe; the builder reports 4/4).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 0 | J3: the client cannot reach Sign in at all (finding 1). |
| Next step obvious | 1 | J1 now offers a why-line and "Go to the home page". |
| Plain words | 1 | "The link may be old or mistyped. Ask the firm for its booking link." |
| Feedback and state | ½ | A closed firm's "Portal closed" state is lost (finding 1). |
| Correct data | 1 | No data written; the reads are unchanged. |
| Error recovery | ½ | J2 is good; J3 is a dead end. |
| Accessibility and screen sizes | ½ | Untested. The link has `min-h-11`, and NotFoundPage is the existing accessible page. |
| Speed | 1 | No extra request; the read was already made. |
| Visual quality | ½ | Untested in a browser. |
| Trust and sources | ½ | Not applicable beyond "no firm shown"; given a neutral score. |

I could not test a real screen reader or a browser walk at 400, 1024 and 1440 px.

## Questions (left-out work, P-582)
* Question for the tech lead: for fix 1(a), may the open branding read tell "no firm has this key" apart from "the firm exists but is not public"? That lets anyone check whether a firm key exists. Keys already appear in public booking and portal addresses.
* The builder's own question stands: 2 rows instead of the brief's 10 to 15. Seven rows are waiting on #6103, #7443, #7355, #7484 and #7485.

**Verdict: Block** (Changes under REVIEW.md: one open Important with a clear fix). To fix: finding 1.

Reviewer: Changes f4ecdc6d316013843f3c532867c02e0fa1343f4e
