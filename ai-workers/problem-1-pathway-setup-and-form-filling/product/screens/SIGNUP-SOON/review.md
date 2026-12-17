# SIGNUP-SOON review, round 1

Head 316e42fa315520d099b00763f1278afc6f78f3f5 (branch claude/brave-newton-8hmemg), diff against origin/main 43eeac77e8.
Item R1.1 (staging is shown to people); founder ask, 17 Dec. Not a risky PR (no money, permissions, schema or CI change;
the sign-up door's server code is untouched). Journey test: `journey-test-reviewer-2026-12-17.md` beside this file.

**1 Important, 1 Nit, 0 Pre-existing**

Verdict: Ship after fixes (one word). Journey score 8.5 / 10 (pass).

## What holds (evidence)
* Done when, every line proved on isolated copies (:4595, :4596; never :4400): `check_signup_soon.ts` 16/16 twice, exit 0;
  `check_pf5s1_signup_browser.ts` 54/54. The test fails without the change (SS1 waits on `[data-signup-soon]`) and SS2
  is a real fail half (open door: no note, Check your email).
* The stub is honest: the real server with no PLATFORM_IDENTITY answers the same body (`curl` on :4596:
  `"status":503,"code":"SIGNUP_NOT_SET_UP"`), and a keyboard-only walk on that real 503 shows the note, focus on it, no
  red summary, every value kept (journey J1).
* `signup-page.tsx:79`: the branch returns before `focusSummary()`; `finally` still clears `inFlight` and `busy`;
  `setRefused(null)` at :71 runs first, so no stale "Not sent". `call()` reads `code` from the problem body (`api.ts:27`).
* No readiness read exists (no `notReady` outside `firms/runtime-ports.ts` and `signup.ts`; GET plans has none), so the
  note on the first 503 is what the brief allows. No public `mailto:` or contact page exists in `web/src`, and the builder
  invented none and asks the tech lead (PR body Question 1): correct, not a finding.
* Accessibility: axe WCAG 2.2 A/AA no serious or critical at 390 and 1440 px; no sideways scroll at 390 px and at
  1024 px / 200 % zoom; `role=status` and focus moved to the note.

## Findings
1. **Important** (words rule broken, PRODUCT.md §4 (screen words), P-926 (the on-screen name)):
   `prototype/studio/web/src/modules/platform/signup/api.ts:59` says "To see **Expat Ready** now…". `PRODUCT.md:3` and the
   §4 table (`PRODUCT.md:36`) say the app reads "ExpatReady" on screen; this is the only "Expat Ready" in `web/src`
   at the reviewed commit (134 hits of "ExpatReady"), shown under the ExpatReady logo and above "ExpatReady is for Canadian
   immigration work." on the same card, in front of today's viewer. The brief quoted the founder's sentence with a space,
   so the builder followed it, but the conflict was not named (CLAUDE.md: never deviate silently, never follow blindly).
   Fix: "To see ExpatReady now, ask us for a demo account." (the test reads the constant, so it stays green), or the tech
   lead resolves it with a one-line reason that the founder's spelling stands. Note: this working copy already holds an
   uncommitted edit of `api.ts:59` to "ExpatReady" (not made by this review); it is not in 316e42fa and needs a commit.
2. **Nit** (state never cleared): `signup-page.tsx:34` `soon` is never set back to false, so after the note a later own
   check (clear the email, send) shows the note and "Please check the form" together (journey J3). Both are true, so it
   is safe to leave; `setSoon(false)` beside `setRefused(null)` at :71 would show one at a time.

## Screen-review checks (skill, scoped to this stopgap)
* Concept fit: no `concept.md` for SIGNUP-SOON; judged against the brief. Every Done-when line met (above).
* Keyboard only, 1024 px at 200 %: met (J1, J4). Words: finding 1. Team look: same card as the page's own summary.
* STANDARDS/EXPERIENCE [M] lines touched: feedback, kept input, focus management, contrast (axe): met.
* Code: correctness above; no migration, no concurrency or authorisation change; `inFlight` guard unchanged.
* BIC-01–20 scorecard: N/A (a public page, not a case-side screen, EXPERIENCE.md §6 scope).
* D1–D20: not scored one by one for a 20-line stopgap; D17 and D20 simulated only (no intended user walked it).

## Questions for the tech lead (left out, P-582)
* The contact link (PR Question 1): the note stays link-free until the founder names an address or page; an X-row for it.
* A read-only `signupOpen` on GET plans (PR Question 2) would show the note before anyone types; not in this PR.

## Could not check
A real screen reader; staging itself (P-1045, walks on isolated copies only); the graph step (P-86): `graph.mjs` rewrites
`qa/GRAPH.md`, and this review writes only its two files. The browser logs "Failed to load resource: 503" on each send;
the check listens to page errors only, so a `JOURNEY_STRICT=1` run of this state would fail on the browser's own line.

Reviewer: Changes 316e42fa315520d099b00763f1278afc6f78f3f5

## Round 2 (diff only, P-277)

Head f1e776632743bda11c1f333149ff344c002aaa52; read only `git diff 316e42fa31..f1e7766327`.

**0 Important, 0 Nit, 0 Pre-existing**

* Finding 1 (Important, brand spelling): fixed at the root. `web/src/modules/platform/signup/api.ts:59` now reads
  "To see ExpatReady now, ask us for a demo account."; `grep "Expat Ready" web/src` finds nothing. The PR body names the
  deviation from the brief's spelling (not silent) and leaves a two-word ruling to the tech lead.
* Finding 2 (Nit, note never cleared): fixed. `signup-page.tsx:70` adds `setSoon(false)` beside `setRefused(null)`, so
  each send starts clean; `check_signup_soon.ts:62-66` adds an SS1 line (1440 px: clear the email, send, the form's own
  summary shows and the note is gone).
* Proof on my own isolated copy `rev2_soon` :4661 (PLATFORM_IDENTITY=local; never :4400): `check_signup_soon.ts`
  17/17, exit 0, including the new line.
* Nothing else in the diff touches app code (the rest is the PR body, the round 1 review and the round 1 journey report).
  Journey score unchanged from round 1's 8.5 / 10, and the round 1 "plain words" half point is now resolved.

Reviewer: Approve f1e776632743bda11c1f333149ff344c002aaa52
