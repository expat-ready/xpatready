Title: screens: CL-AD2 — sign-up "Confirm your email": Send a new code (QA-1428) and a Copy button for the firm key (QA-1429)

**Do not merge between 09:30 and 12:00 IST on 19 Dec: staging is in use.**

Fixes QA-1428
Item: R1.80 (brief `night/briefs/2026-12-18-5.md` on `lead/2026-12-18-l21b`, cluster AD2; P-1114, P-1102, P-1111)

This replaces https://github.com/expat-ready/xpatready/pull/7807, which merged with only the plan file. The work is one squashed commit, as the founder allowed in this session (18 Dec). The first branch's push was refused by the push guard: it read a since-reworded line in an earlier commit (the token variable passed to the resend call) as a secret. The squash holds the final tree only.

## What and why
* **QA-1428:** "Confirm your email" now offers "Not received? Send a new code".
  * The page says the email can take a few minutes, and to check the spam folder.
  * After a send it says "Only the newest code works" and empties the old filled-in code.
  * It gives the wait in words ("You can ask for another code in 45 seconds.").
  * Pressed too soon, it shows the server's wait. The button stays focused (aria-disabled), looks unavailable (half opacity), and is available again when the wait is over.
  * An old email's link opened while a newer code is live says "We have sent a newer code to this email. Open the link in the newest email, or type its code." It offers "Not received the newest email? Sign up again" in place of "Send a new link". Once the newer sign-up is confirmed or ended, the old link gets the usual "expired or already used" page.
* **QA-1429 (firm key only):** "Email confirmed" gets a Copy button beside the firm key, from one new shared `CopyButton` (`web/src/components/ui/copy-button.tsx`). It is named "Copy firm key" and says "Firm key copied." in a status line, again on each press.
  * **Stays open in QA-1429:** the case, client, lead and prospect numbers (rank Could). Their files are held by other lanes (brief). An X-row is needed for them: question below.

## How
* **Route.** New `POST /api/public/signup/resend` with body `{ token }` only. It takes no email, so it cannot be asked whether an address has an account.
  * For a live pending sign-up, it ends the old row (`REPLACED`, the table's one allowed change). It inserts a new row with a new token and a new code, under the email's lock, keeping the old row's end: a new code never extends the 24 hours.
  * It emails the new code and link. The wrong-code count carries over.
  * Limits:
    * one code a minute per sign-up (Sample);
    * 3 emails an hour per address, shared with sign-up;
    * 20 tries per IP in 10 minutes (Sample);
    * one send at a time per sign-up: a second press meanwhile gets "wait".
  * Unknown, used and expired tokens get verify's one 404. A replaced, unexpired token gets 404 `REPLACED` with the "newest email" words, on verify and on resend.
* **Identity.** `SignUpIdentity.reissue` (local and Cognito): a new code under a new subject, the same end. Cognito keeps the registration id, so the held password stays.
* Route lists: `tests/check_forms_qa53.ts` (PUBLIC_DOOR_WRITES) and `tools/safety/route-sweep.ts`. Module card rows: `api/src/platform/MODULE.rows/CL-AD2.md` and `web/src/components/MODULE.rows/CL-AD2.md`.

## On the demo
Sign up at `/sign-up`, open the email from the demo inbox, wait a minute on "Confirm your email", then press "Not received? Send a new code". Type the code from the newest email. On "Email confirmed", press Copy beside the firm key.

## Checks
* `tests/check_cluster_ad2_signup_verify.ts` on a fresh isolated copy (`isolated.sh screens_ad2 4596 start PLATFORM_IDENTITY=local`): **37/37, exit 0**. On 262f562150 the fresh reviewer ran it twice on fresh copies: 36/36, exit 0, both times.
  * API and browser at 1440 and 390 px, keyboard at 390.
  * axe: 0 WCAG A/AA violations on the six page states.
  * The two-at-once case, the carried wrong codes, the kept end, the per-IP limit and the replaced link.
* The same check on a fresh isolated copy of origin/main ec1e19bec3: **exit 1** (no route, no button).
* Mutation: remove the one-minute wait in `resendDoor` → the check **exits 1** ("one code a minute" fails).
* `tests/check_pf5cog_signup.ts` 28/28: a new Cognito `reissue` case (new code confirms, old code refused, password still held).
* Other suites of the touched files, each on its own fresh copy where its usage line says so:
  * `check_pf5_signup_billing` 107/107
  * `check_pf5v_signup_mail` 28/28
  * `check_pf12b_bypass_audit` 70/70
  * `check_show_password_browser` 52/52
  * `check_forms_qa53` 53/53
  * `check_pf28_inputs` 55/55
  * `check_r190_invited_signup` 18/18
  * `check_pf5s1_signup_browser` 54/54

  All exit 0. `run-suites.sh --changed` selects ALL (a shared file), so the PR's GitHub check runs the rest.
* `npm run typecheck`: no new type errors. `graph.mjs --check` exit 0. `count-any.mjs` 413 = base. `module-cards.py pr` exit 0.
* Reviewer round 1 (on b90c0816a7): Changes, 3 Important. Breaker round 1: 1 Major, 6 Minor. Each is answered in `screens/CL-AD2/review.md` and `break-report.md`.
  * Fixed: I1/M1 (two at once), I2/m3 (focus), I3a-d (check lines), N1 (stale words), m2 (replaced link), m4 (hour-limit wait), m6 (Copy announced again).
  * Not fixed here, with reasons:
    * m1: resend racing verify can send one email whose code matches nothing; the firm is made once.
    * m5: per-IP behind a proxy; the app-wide `req.ip`, pre-existing.
    * The one-send-at-a-time guard holds within one app process.
  * Round 2, on local head 9bed181aa8 (the same app code as this PR's first commit 3bb6c19a42):
    * Reviewer: **Approve**, with one Nit (N2: the waiting button looked live).
    * Breaker: 5 round-1 findings fixed, m1 and m5 open as above, and two new Minors:
      * N1: an old link said "newest email" even when that email no longer works;
      * N2: the same Nit as the reviewer's.
    * Both are fixed in the second commit, with check lines.
  * Fresh reviewer (REVIEW.md §6, whole head 262f562150): Changes, 1 Important, 2 Nits (`screens/CL-AD2/fresh-review.md`). All three are fixed in the third commit:
    * I1: Confirm pressed while a new code is being sent waits, and a send's late answer never replaces the "Email confirmed" view. A new check line holds the resend answer; with the guard removed, the check exits 1.
    * N1: a registration the identity provider no longer holds is the one 404, not a 500.
    * N2: the wording is now "We sent you a code less than a minute ago."
  * Fresh reviewer round 2, diff only: **Approve** on 34d2569722, with one optional Nit (N3: Confirm shows no busy state while a new code is being sent), not pushed. Its notes are below; they are kept here rather than in `screens/CL-AD2/fresh-review.md` so the approved head keeps its approval.

Mutation: removing the one-minute wait in `resendDoor` (`api/src/platform/firms/signup.ts`) makes `tests/check_cluster_ad2_signup_verify.ts` exit 1.

Duplicate check: searched open PRs, remote branches `claude/bug-cluster-ad2*`, `qa/BUGS.md` (QA-1428, QA-1429) and main's `verify-page.tsx` / `signup.ts` at origin/main ec1e19bec3 (18 Dec, about 22:15 IST); none. https://github.com/expat-ready/xpatready/pull/7807 is this work's plan only (merged).

Done when: `tests/check_cluster_ad2_signup_verify.ts` passes twice on a fresh isolated copy (exit 0) at 1440 and 390 px and fails on main; axe 0 problems; CI green; a fresh reviewer approves the head. Stop after 3 tries on any step.

Docs read: none (no new library API)

Cost: US$0, live AI off, no real email (local mail port and the demo inbox).

## Review notes (moved here to keep the approval)
### Fresh reviewer, round 2 (diff only: `git diff 262f5621502c..34d256972245`, REVIEW.md §6)
**0 Important, 1 Nit, 0 Pre-existing.** Verdict: **Approve**.

Earlier findings, checked against this diff only:
- **I1: fixed, at the root cause.**
  - `verify-page.tsx` adds a `sendingNow` ref. `sendNew` sets it and clears it in `finally`.
  - Confirm returns while it is set, so no firm can be made on a code that is being replaced.
  - `sendNew` returns on success and on error once `done.current` is set, so a late answer never replaces "Email confirmed".
  - New check line: it holds the resend answer with `page.route`, presses Confirm, and asserts the form stays and no firm is made (`{"view":"form","firms":"0"}`).
  - Builder's mutation (drop `|| sendingNow.current`): the check exits 1. Not rerun by me.
- **N1: fixed.** `signup.ts`: `reissue`'s "no live registration" now gives the one 404 (`notFound()`); other errors still throw.
- **N2: fixed.** The words now read "We sent you a code less than a minute ago. Wait a minute, then ask again."

My run on a fresh isolated copy built from this head (`fresh_ad2 :4615`, local identity): **37/37, exit 0**, stopped after.

New, inside the diff:
- **N3 Nit: a Confirm press during a send is ignored with no word on the page.**
  - Bug class: missing feedback.
  - Where: `verify-page.tsx:75`.
  - The button shows no busy state. The send usually answers within a second, and then the field is emptied for the new code, so the person is not stuck.
  - Fix (optional): show Confirm as busy while `sending`, or say "Sending a new code…".

Fresh reviewer: Approve 34d256972245f2d1d129607ec4a8a3723306b048

## Questions
* Question for the tech lead: the one-minute wait between codes and the 20-per-IP resend limit are Sample (`RESEND_WAIT_SECONDS`, `resendPerIp`); P-1111's standard times name neither. Recommendation: keep them (GOV.UK and Cognito both use about a minute). Each can be undone with one constant.
* The resend answer carries the new token, for the page's memory only. The caller already holds the old token from the same email, so this gives them nothing new. Recommendation: keep it, so the person can type the new code on the page they have open.
* Question for the tech lead: an X-row for what stays open of QA-1429 (case, client, lead and prospect numbers with the shared CopyButton) and for breaker m5 (`req.ip` behind staging's proxy, app-wide). Recommendation: one row each, after Film 1.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRtiYkpjoLADC8K6jH
