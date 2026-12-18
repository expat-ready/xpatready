Title: runtime: R1.80 STRAY-PICKER-SESSION (FILM-MAJORS-FIX) — the picker's firm people are signed in to their firm; a signed-in Owner at Content gets the firm's page on a local copy too (QA-1342, QA-1341)

App code changed (the web sign-in picker, the header picker and the Content gate); no migration, no schema, no API, no money or permission change (the server still decides every right). Live AI off, US$0.

## For the founder (three lines)
1. On the sign-in page, picking "Case officer" (or Representative, Second representative, Solo representative) now also signs that person in to their firm: Clients, Home, Tasks, Account, Sales, Billing and the firm's settings open without a second sign-in (QA-1342).
2. They still land on Cases, and Cases on the local copy is unchanged (the demo frame, its person picker and hand-offs).
3. The firm's Owner, signed in, who types a Content address on the local copy now sees "Content is not one of your firm's pages" in the firm's own frame, never our staff tool as a simulated person (QA-1341, its signed-in half; off a local copy this was done by #7491).

## Explainer
What changed:
* `web/src/lib/simulated-people.ts`: `staffPages` (SE-2's flag, until now only the Front office person's) on every firm person who has a staff row in a Sample firm (`samples/firms.json`): user-O, user-R, user-T on `sample-firm`, user-S on `sample-solo`. Choosing them on the sign-in page already calls `signInSimulatedStaff` (PF-4's local stand-in) for a `staffPages` person. New `worksCases`; `homeOf` sends a staff-pages person to /home only when they do not work cases, so case people still land on /cases.
* `web/src/components/frame.tsx` (`PersonPicker.pick`): a firm case person chosen in the header is signed in to their firm in the background and the page moves as before (only the Front office person, who cannot use cases, is sent to /home).
* `web/src/components/sign-in-gate.tsx`: on a local copy, a firm member signed in by the staff sign-in (not a picker-made session) at a Content address gets `PlatformFrame` with `ContentNotForFirm` (#7491's body), unless a Studio person was picked on purpose (`personChosen() && isStudioPerson(getActor())`), so the demo's Configuration author still opens Content after a pick.
Why: QA-1342 (Major, film path): the picker's Case officer landed on /cases but every firm page asked them to sign in again (114 addresses in the stray-address sweep, https://github.com/expat-ready/xpatready/pull/7382). QA-1341's "signed in as the firm's Owner" half on a local copy, which #7491 left as it was. Brief W1-1 FILM-MAJORS-FIX (Lead 10); backlog row STRAY-PICKER-SESSION.
What could break:
* The local demo's case walk. It does not change: the case area ignores a picker-made session (`useFirmFrame`'s `!pickerMade(token)`, and `SignInGate`'s), so /cases keeps the demo frame, the person picker and the hand-off buttons; a hand-off to another person ends the picker's session (`staffToken()` withholds a picker token whose person is no longer current, SE-2 round 2). Proven: `check_bk4a_browser.cjs` 48/48, `check_bk4a.ts` 22/22, and the new test's "back at /cases the person picker is there" lines.
* Case calls of a picked case person now carry `x-staff-session` (lib/api.ts sends it on /runtime/* whenever a token exists): the server runs them as the same person's staff row (IJ-1), the Front office person's way since SE-2.
* A demo-er signed in to the firm by the staff sign-in who wants Content picks a Studio person on /sign-in (fail side in the test), or signs out.
* Not changed, as ruled: signed out on a local copy, `/cases` and Content still open the demo as a simulated person (QA-1340, QA-1341's signed-out half). Lead 11's ruling, 17 Dec: keep the local demo open; the Local copy is not gated (STRAY-SIGNIN-GATE's recommendation, P-484 (3) narrowed). Film 1 is shot on staging only (P-1045), where https://github.com/expat-ready/xpatready/pull/7491 asks for the sign-in, so the retest judges QA-1340 and QA-1341 on a copy run as staging, not a Local copy.

## What and why
* `prototype/studio/web/src/lib/simulated-people.ts`, `web/src/components/frame.tsx`, `web/src/components/sign-in-gate.tsx`: as above.
* `prototype/studio/tests/check_qa1342_picker_session_browser.ts` (new): at 1440 and 390 px on a local isolated copy: the Case officer picked opens 11 firm addresses (/clients, /home, /tasks, /account, /platform/team, /platform/firm-profile, /front-office/leads, /front-office/pipeline, /money/invoices, /clients/, /Home) with no sign-in card and no "Sign in to your firm"; the Representative and the Solo representative the first three; /cases stays the demo's; the Owner signed in at /content, /library/fields, /review gets the firm's Content body; fail sides: Client A has no firm session, the picked Configuration author and a signed-out browser open Content as before.
* `prototype/studio/tests/check_se2_front_office_person.ts`: S8's fail side now expects the case people's firm sign-in (and still /cases as their first page).
* `prototype/studio/web/src/components/MODULE.rows/STRAY-PICKER-SESSION.md`: the card's row file.

## Done when
* A test signs in through the picker and opens each address kind in QA-1342 without a second sign-in, at 1440 and 390 px: `check_qa1342_picker_session_browser.ts` **59/59, exit 0** (:4442, PLATFORM_IDENTITY=local).
* QA-1341 signed in, local copy: the same test's QA-1341 lines pass.
* Off-local unchanged: `check_stray_signin_gate_browser.ts` **99/99** (its own copies, local and staging).
* Stop after 3 tries: 2 used (first run 47/59: the test looked for the firm frame's name, but /clients is the case area's demo frame for a picker person and Leads the Sales frame; the check now asks "a page, no sign-in card, no 'Sign in to your firm'"; second 57/59: /platform/team is a role refusal for a case officer, signed in; counted as signed in).

## Mutation
With `staffPages` taken off the four case people and the gate's local line removed: **all 34 QA-1342 "opens with no second sign-in" lines and all 6 QA-1341 lines FAIL**. With the change: 59/59.

## Checks
* `npm run typecheck`: PASS, no new type errors (web 0; api 15 known, none new).
* `eslint` on the five changed code and test files: exit 0.
* `check_se2_front_office_person.ts` 27/27; `check_bk4a.ts` 22/22; `check_bk4a_browser.cjs` 48/48.

Card unchanged: web-components' frozen lines untouched; the row file names the entry points and the test. (`lib/` has no card.)

Duplicate check: open PRs searched over REST for QA-1342, "picker" and "stray": none (#7491 named this row as next; #7604 SIGNIN-LANDING changes where the staff sign-in card lands, not the picker). Branched from origin/main 1df4b53f6c.

Cost: US$0.

## Merge of main (18 Dec, P-270)
Merged origin/main 850c565338 for GitHub's conflict. Only `qa/BUGS.md` conflicted: main closed QA-1350 and changed QA-1351; this branch changed only QA-1340 and QA-1341 (Lead 11's ruling note). Kept main's QA-1351 and no QA-1350, plus this branch's QA-1340 and QA-1341; against main the file differs only in those two rows. The code merged by itself. Main's STAGING-NO-PICKER and SIGNIN-LANDING touch the same sign-in path: the picker's `signInSimulatedStaff` settles its own landing (`settleArrival`), so a picked Case officer still lands on /cases. Re-run on the merged head: `check_qa1342_picker_session_browser.ts` 59/59, `check_bk4a_browser.cjs` 48/48, `check_bk4a.ts` 22/22, `check_se2_front_office_person.ts` 27/27, `check_signin_landing_browser.ts` 22/22, `check_staging_no_picker_browser.ts` 17/17, `check_stray_signin_gate_browser.ts` 99/99; typecheck no new errors; eslint exit 0. Tries: 1.

## Review findings, each answered once
REVIEW
