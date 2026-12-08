# qa capability R1.5 — Staff sign-in with two-step, passkeys, lock-out on leaving (task QA15W)

Asked by: the founder's typed "Yes, start it" (9 Dec ~03:5x IST, Founder desk 16), Lead 77, trigger lane 3. Cloud qa lane, Opus 5.5 medium (P-788). Main tested: **61972a74c** (origin/main head at start; holds #5884 b8e626c98 and #5948 116570148). Live AI off, no AWS call, US$0.

## Verdict: Partial, 4 of 5 clauses (was 4 of 5; c2 now proven on GitHub's runners)

| # | Clause | Status | Evidence |
|---|---|---|---|
| c1 | Sign-in only with the second step | confirmed | j_5 DW2 (401 TWO_STEP_REQUIRED, "true" → 422 naming secondStep, no token; control 200) on GitHub run [48155112596](https://github.com/expat-ready/xpatready/actions/runs/48155112596), main 116570148 (#5948's merge), 41/41 |
| c2 | a wrong code, an expired code and repeated wrong tries refused in words | **confirmed on GitHub** (was local only) | j_5 W5 in the same run: wrong code in words; fifth wrong code ends the attempt ("That took too long. Start again.", QA-832 still open on those words); a 4-minute-old code refused; six wrong passwords and then the right one from that address get the one neutral answer; another address still reaches the code step; audit lines `platform.staff.sign_in_refused`. Also `tests/qa/check_qa_r1_5_signin_walk.ts` locally at 400/1024/1440: 22/22, 22/22, 24/24 |
| c3 | a passkey signs in on the real pool | **not** | See "Gap" below: the passkey path is built and green on the local stand-in end to end, but no sign-in on the Cognito pool has been made or recorded. QA-1059 |
| c4 | a removed or deactivated member is signed out of every device at the next request | confirmed | j_5 W2/W3/DW1/W4 in run 48155112596 (SIGNED_IN_ELSEWHERE, SESSION_REVOKED, STAFF_NOT_ACTIVE at the next request, audit line, reactivation keeps roles) |
| c5 | walked by screens once a sign-in screen exists | confirmed | j_5 walks sign-in card → invite → accept → Person panel → deactivate → reactivate → R1.6's first step (Person panel roles), axe clean at each card |

No verdict of Works (P-606, P-339): c3 has no real-pool proof; #5948 itself says "No `Completes: R1.5` here: R1.5's passkey clause completes with the staging proof on the real pool".

## Passkey add / list / remove on Profile (#5884, #5948), walked on fresh isolated copies (PLATFORM_IDENTITY=local)

* Builder suites, twice each on a fresh copy: `check_pf4bp_passkey_list_browser` **22/22, 22/22** (19 at merge + break m1-m4); `check_pf4bp_passkey_page_browser` **42/42, 42/42**. Covers: none → "No passkeys yet …"; add two (two devices) both listed with date and Remove; confirm words (one of two / the last); Cancel removes nothing; Remove after an old sign-in → "Confirm it's you", then the removal is replayed; server lists one; the kept passkey signs in; the removed one is refused 401 in words; DELETE of a gone id → 404 PASSKEY_NOT_FOUND; list read failure → alert with Try again; axe at 1440 and 375, no sideways scroll.
* qa's own check, new: `prototype/studio/tests/qa/check_qa_r1_5_passkey_profile.ts`, what the builder suite leaves out — **13/13 at 400, 1024, 1440 and 640 px (200% zoom stand-in), twice each (8 runs)**:
  * keyboard only: Enter on "Add a passkey" adds one; Enter on Remove opens the confirm (last-one words);
  * double click on "Remove passkey": exactly one DELETE 204, one `platform.staff.passkey_removed` line, "Passkey removed.", then "No passkeys yet";
  * reload keeps the person signed in and re-reads the list;
  * underneath: one `platform.staff.passkey_added` line; GET and DELETE `me/passkeys` with no session → 401; **another person (B) removing A's passkey id → 404 "not on your account", A's passkey still listed, no removed line**; a 600-char, accented, quote-laden id → 4xx with words, no 500;
  * axe clean (serious/critical) and no sideways scroll at every width; no page error.
  * Screenshots (git-ignored, on this copy): `qa/reports/2026-12-09-capability-R1.5/profile-{one,none}-{400,640,1024,1440}.png`.
* Wrong role by URL: not applicable — every passkey door is `@AnyStaff` and acts on the caller's own account only (`session/routes.ts:89-96`); the cross-person probe above is the meaningful fail case.
* j_10 (input walk) locally: its passkey probes (#5884: wrong-shaped `credential` → 422 naming it) did not fail; the 3 local FAILs are copy configuration, not R1.5 (`/api/public/signup/:token` → 404 on a copy with no signup token; `/api/system/*` needs an operator session; same 3 with and without PLATFORM_IDENTITY=local). Not counted for R1.5; R1.5's GitHub pack is j_5.

## Gap (c3) — QA-1059 (Gap · Major)
The pool half is in CDK (`deploy/cdk/lib/service.ts:202-228`: `allowedFirstAuthFactors {password, passkey}`, RP id = the stack's domain, `MULTI_FACTOR_WITH_USER_VERIFICATION`), but `passkeys(staff) = staff && !noDomain` (line 212): **a stack deployed with `xr:domain=none` has passkeys off by design** ("No-domain staging has no domain to name: passkeys stay off there"). Whether the staging stack was deployed with `xr:domain=none` (`deploy/cdk/README.md` §86-95) is not readable from a cloud lane: the CDK deploy is a manual step (RUNBOOK-deploy.md) and `deploy.yml` only swaps the image. If it was, the clause cannot be proven on staging until either staging gets its domain or a ruling names another place for the real-pool proof. The staging-proof list stays as #5842/#5948 named it (registration and sign-in, decoy's Cognito shape and refusal timing R4-1/R3-2, decoy count at 4+ passkeys). QA-643's text ("the pools have no passkey setting") is now out of date: the setting exists on domain stacks; QA-1059 carries what is left.

## Underneath
* GitHub: j_5 on main after #5884 (run 48108665725, b8e626c98) and after #5948 (run 48155112596, 116570148): both success, 41/41. walks on main's head 61972a74c (run 48172668199): plan only (no journey changed), success.
* Graph: `graph.mjs --check` G1 0 · G2 0 · G3 418 · G4 0 · G5 0 · G6 25 — no new gap for R1.5 (G3/G6 are the standing counts; not re-written in this records-only push).
* Coverage (c8): **not run** this round (one capability, the passkey doors are covered by the builder suites above and j_5); say so rather than report a number.
* Shared demo :4400: **not walked** — not running in a cloud lane.

## Open findings for R1.5
QA-1059 (new, Gap · Major, c3; QA-643 closed into it) · QA-623, QA-832, QA-840 (Minor, unchanged).

## Answers from the tech lead (Lead 78 on #6109, 04:5x IST 9 Dec)
1. c3's real-pool proof runs on staging with its domain, in one recorded run; giving staging a domain goes to the founder via the desk (P-957). R1.5 stays Partial until then.
2. QA-643 closed into QA-1059 (`history/qa-bugs-closed-2026-12-09-r15.md`).

## Questions for the Lead (as asked)
1. Where is c3's real-pool proof to be made: staging with its domain (passkeys on), or is the founder's walk on a domain stack the plan? Recommendation: give staging its domain for one proof run; the no-domain stack can never pass c3.
2. Close QA-643 into QA-1059 (same clause; the pool setting now exists on domain stacks)? Recommendation: yes.

## Suggestions
* Record the staging passkey proof as a walk artifact (screens + Cognito audit read), so c3 can be confirmed from GitHub like the rest — *Needed for the proof*, *Capability*.
* Let a person name a passkey at registration (Cognito FriendlyCredentialName) — *Later*, *Capability* (as #5948 asked).
