Title: runtime: QA-1421 — the client portal warns before it signs a client out, with Stay signed in (R1.62, PF-4ps; WCAG 2.2 SC 2.2.1)

Fixes QA-1421

**What and why.** qa's row QA-1421 (BASICS-AUDIT, A639; Major): the portal signs a client out after 60 minutes with no warning and no way to stay (`CLIENT_LOCAL_TTL_SECONDS = 3600`, `api/src/platform/client-identity/local.ts:8`; the page's timer in `web/src/modules/portal/session.ts:68`), even mid-typing. WCAG 2.2 SC 2.2.1 Timing Adjustable (A). The Lead chose (brief QA-1421-FIX, Lead 19, founder "Yes, all four now"): a warning, not a longer session.
* 2 minutes before the end (WCAG asks at least 20 s) a dialog on every signed-in portal page says when the session ends, with **Stay signed in** and **Sign out**. It takes the focus (Stay signed in first), Escape and a click outside keep it open, and it is an `alertdialog` with its title and words.
* **Stay signed in** calls a new portal route, `POST /api/portal/session/stay` (`@PortalClient`, no password): a new token for the same account and the same sign-in time, lasting the session's own length again. Sign-out or a password change still end it (the guard compares its sign-in time with `sessions_ended_at`, as for every token); a paused account's Stay is refused while the pause lasts. It is not a sign-in: `last_sign_in_at` does not move. It writes one line, `platform.client.session_kept` (as the client, with the session's sign-in time), so each renewal is on the trail and the staff panel's "A session may be open now" counts it. **At most 11 per sign-in** (Sample, `STAY_LIMIT`: a session lasts at most 12 hours; WCAG asks to allow at least 10 extensions), counted under the account's row lock, so a token taken from a page cannot keep an account open for ever; past it, 401 SESSION_MAX_AGE "You've stayed signed in for as long as the portal allows. Sign in again to carry on.", and Sign in returns to the page. The page keeps every answer across the new token (`keepAcrossStay`), so it stays on screen and what was typed stays; the focus goes back where it was.
* If the time runs out, the client lands on Sign in with "You were signed out after 60 minutes. Sign in again to carry on." and, on signing in again as the same account to the same firm in that tab, returns to the page they were on (kept in sessionStorage, used once; only this firm's signed-in pages).
* The session's length stays 60 minutes. **Security change, stated:** before, any token died within 60 minutes; now an attended session (or a held token) can go on up to 12 hours from its sign-in through Stay signed in, each renewal audited, and still ends on sign-out or a password change. The replaced token still works until its own end (at most 60 minutes), as any token does today.
* **Cognito:** on main the client Cognito pool is not wired (`clientIdentityPortFromConfig` refuses every client token with SIGN_IN_NOT_SET_UP), so there are no Cognito-backed portal sessions; the stay route sits behind the same guard and, off the local stand-in, answers SIGN_IN_NOT_SET_UP. The dialog is the page's, so it works the same for any adapter once the pool is wired (that row then makes `stay` refresh through Cognito).
* **Test-only short session:** `PLATFORM_CLIENT_TEST_SESSION_SECONDS` (10–9999 s) sets the local stand-in's client token length. The loader refuses it unless `PLATFORM_ENVIRONMENT=local` and `PLATFORM_IDENTITY=local`, so it can never be set in staging (test) or production; the check copies set it only on their isolated copy. With a session shorter than 4 minutes the warning comes at half the session.

**Plan.** (1) API: the setting, the stand-in's length, `stay` and its route. (2) Web: `stayPortalSession`, `keepAcrossStay`, the return path and the run-out words in `session.ts`; `session-warning.tsx`; the gate, Home and Case reads keep their answers across Stay; Sign in returns to the kept page. (3) `tests/check_qa1421_portal_timeout.ts` (API + browser at 1440 and 390 px, axe). (4) Mutations, the walk, reviewer and breaker.

Duplicate check: searched open PRs (titles and changed files for `portal/session.ts`, `client-identity/local.ts`, "QA-1421", "timeout"), remote branches (1421, timeout, portal-session), BACKLOG*.md and qa/BUGS.md; only QA-1421 itself and unrelated branches (`screens-c313-load-timeout`, `tools/guards-timeout-45`); none.
Touches: `api/src/platform/client-identity/{local,service,routes,sign-in,activation,password,staff/service}.ts`, `api/src/platform/config/settings.ts` (one optional setting, additive), `web/src/modules/portal/{session.ts,session-warning.tsx,states.tsx,sign-in-page.tsx,home-page.tsx,case-page.tsx,copy.ts}`, the new test.

**Done when**
* `tests/check_qa1421_portal_timeout.ts` passes twice on a fresh isolated copy with a short session (`PLATFORM_CLIENT_TEST_SESSION_SECONDS`), and fails on main:
  * warn: the dialog shows before the end, says when, takes the focus; Escape keeps it open (pass); none before the warning time (fail case);
  * Stay signed in: a new token with a later end, the old page and the typed text kept, the dialog gone, the focus back (pass); a signed-out session's stay → 401 (fail case); no password asked;
  * run-out: Sign in with the words, then signing in returns to the page (pass); another client signing in on that tab goes Home (fail case);
  * the setting is refused outside local (fail case);
  * a real 60-minute session: the warning at 2 minutes, none at 2:05, "after 60 minutes" on run-out;
  * the limit: 20 Stay signed in at once → exactly 11 kept, 9 refused SESSION_MAX_AGE; a renewed token cannot restart the count; a new sign-in can;
  * the staff panel: with the last sign-in over an hour ago, "may be open" is false; after Stay signed in it is true, with one `session_kept` line;
  * a kept page with dot segments is never followed (Home);
  * axe 0 violations at 1440 and 390 px on the dialog and on Sign in.

Stop after 3 tries on the same test, then ask the tech lead.

Mutation: in `stayPortalSession`, replace the session the ordinary way (`setPortalSession`, which drops every answer) → "after Stay signed in the page and the typed text are kept…" fails (27/28; 28/28 restored). The reviewer's mutation (warning lead 120 s → 25 s), which passed the first version, now fails the 60-minute step ("no warning with 2:05 left" / the 15 s wait).
Explainer: none (a dialog on existing pages; its words are its own explanation)

**Checks.** `check_qa1421_portal_timeout.ts` 38/38 on a fresh isolated copy (60 s session); on main's code it fails (exit 1: 11 FAIL lines, then the browser waits time out). `run-suites.sh --changed` selects every suite (a shared settings file), so these ran by `--only`, all PASS: check_adopt04_chunks, check_cp1_password (55), check_cp1_password_browser (27), check_pf116_staff_timeout (34), check_pf1_module_routes (28), check_pf24_secrets (84), check_pf24w_environment (28), check_pf4p_client_identity (67), check_pf4pa_activation (82), check_pf4ps_portal_browser (54, after its expired-session words became QA-1421's), check_pf4ps_portal_home_browser (52), check_pf4pw_portal_access (74), check_pf4ps_portal_stream (34), check_cp9_2b_staff_routes (32); the PR's GitHub check runs the rest. Typecheck: no new errors. ESLint clean. `graph.mjs --check` exit 0. `count-any --against origin/main`: 413, same as the base. `module-cards.py pr`: row files added (api-platform, web-shell); its one FAIL, `api/src/MODULE.cases.md` at 41 lines, is on main already.
**On the demo:** at :4400 a client's session is still 60 minutes, so the dialog appears at minute 58 of a portal session (`/portal/sample-firm`). On a lane copy started with `PLATFORM_CLIENT_TEST_SESSION_SECONDS=60` it appears after 30 s.
**Cost:** US$0. Live AI off.
**Breaker:** yes (sessions and sign-in).
Docs read: @radix-ui/react-dialog@1.1.19 Content props onEscapeKeyDown / onPointerDownOutside / onOpenAutoFocus / onCloseAutoFocus (https://www.radix-ui.com/primitives/docs/components/dialog, and the app's own `confirm-dialog.tsx` use); @tanstack/react-query placeholderData (prev, prevQuery) (https://tanstack.com/query/v5/docs/framework/react/reference/useQuery)

**Review round 1** (reviewer and breaker on e6b489ee0d; reviewer Changes, breaker 1 Must; reports `claude-runtime-qa1421-portal-timeout.review-r1.md`, `.break-report.md`):
* **I1, fixed:** the check now walks a real 60-minute session (3600 s length stored): warning at 2:00, none at 2:05, "after 60 minutes".
* **I2, fixed:** Stay signed in writes `platform.client.session_kept`; the staff panel reads its newest time (no migration), with a pass and a fail.
* **I3 / breaker M1, fixed:** at most 11 Stay signed in per sign-in under the account's lock (Sample), 20-at-once test; the PR body states the security change.
* **Nit 4, fixed:** the warning's timer effect depends on numbers, not the hook's object.
* **Breaker S1, fixed:** a kept page with plain or encoded dot segments or encoded slashes is never followed (test).
* **Breaker S2, fixed:** words corrected (a pause refuses Stay while it lasts; it does not end the session; that was so before this PR).
* **Breaker S3, kept:** the replaced token is not cancelled; it ends at its own time (at most 60 minutes), as any token today; cancelling it needs a per-token record (a migration), not this row.
* Noted, not graded by the breaker: at 320×256 the dialog's title is cut 19 px. Listed, not fixed (below every supported size; 390 px and 200 % zoom pass).

**Questions for the tech lead:** (1) The Stay signed in limit, 11 per sign-in (12 hours on a 60-minute session), is a Sample value of mine; WCAG 2.2.1 asks to allow at least ten. Recommendation: keep 11 until the firm setting exists. (2) Should Stay signed in cancel the token it replaces (S3)? Recommendation: a later row with the cookie move (PF-4ps-ck).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoCvz3TCZC34BzGxML
