Title: runtime: QA-1421 — the client portal warns before it signs a client out, with Stay signed in (R1.62, PF-4ps; WCAG 2.2 SC 2.2.1)

Fixes QA-1421

**What and why.** qa's row QA-1421 (BASICS-AUDIT, A639; Major): the portal signs a client out after 60 minutes with no warning and no way to stay (`CLIENT_LOCAL_TTL_SECONDS = 3600`, `api/src/platform/client-identity/local.ts:8`; the page's timer in `web/src/modules/portal/session.ts:68`), even mid-typing. WCAG 2.2 SC 2.2.1 Timing Adjustable (A). The Lead chose (brief QA-1421-FIX, Lead 19, founder "Yes, all four now"): a warning, not a longer session.
* 2 minutes before the end (WCAG asks at least 20 s) a dialog on every signed-in portal page says when the session ends, with **Stay signed in** and **Sign out**. It takes the focus (Stay signed in first), Escape and a click outside keep it open, and it is an `alertdialog` with its title and words.
* **Stay signed in** calls a new portal route, `POST /api/portal/session/stay` (`@PortalClient`, no password): a new token for the same account and the same sign-in time, lasting the session's own length again. Sign-out, a password change or a pause still end it (the guard compares its sign-in time with `sessions_ended_at`, as for every token). It is not a sign-in: `last_sign_in_at` does not move, no audit line (as the staff refresh). The page keeps every answer across the new token (`keepAcrossStay`), so it stays on screen and what was typed stays; the focus goes back where it was.
* If the time runs out, the client lands on Sign in with "You were signed out after 60 minutes. Sign in again to carry on." and, on signing in again as the same account to the same firm in that tab, returns to the page they were on (kept in sessionStorage, used once; only this firm's signed-in pages).
* The session's length stays 60 minutes: no security change.
* **Cognito:** on main the client Cognito pool is not wired (`clientIdentityPortFromConfig` refuses every client token with SIGN_IN_NOT_SET_UP), so there are no Cognito-backed portal sessions; the stay route sits behind the same guard and, off the local stand-in, answers SIGN_IN_NOT_SET_UP. The dialog is the page's, so it works the same for any adapter once the pool is wired (that row then makes `stay` refresh through Cognito).
* **Test-only short session:** `PLATFORM_CLIENT_TEST_SESSION_SECONDS` (10–9999 s) sets the local stand-in's client token length. The loader refuses it unless `PLATFORM_ENVIRONMENT=local` and `PLATFORM_IDENTITY=local`, so it can never be set in staging (test) or production; the check copies set it only on their isolated copy. With a session shorter than 4 minutes the warning comes at half the session.

**Plan.** (1) API: the setting, the stand-in's length, `stay` and its route. (2) Web: `stayPortalSession`, `keepAcrossStay`, the return path and the run-out words in `session.ts`; `session-warning.tsx`; the gate, Home and Case reads keep their answers across Stay; Sign in returns to the kept page. (3) `tests/check_qa1421_portal_timeout.ts` (API + browser at 1440 and 390 px, axe). (4) Mutations, the walk, reviewer and breaker.

Duplicate check: searched open PRs (titles and changed files for `portal/session.ts`, `client-identity/local.ts`, "QA-1421", "timeout"), remote branches (1421, timeout, portal-session), BACKLOG*.md and qa/BUGS.md; only QA-1421 itself and unrelated branches (`screens-c313-load-timeout`, `tools/guards-timeout-45`); none.
Touches: `api/src/platform/client-identity/{local,service,routes,sign-in,activation,password}.ts`, `api/src/platform/config/settings.ts` (one optional setting, additive), `web/src/modules/portal/{session.ts,session-warning.tsx,states.tsx,sign-in-page.tsx,home-page.tsx,case-page.tsx,copy.ts}`, the new test.

**Done when**
* `tests/check_qa1421_portal_timeout.ts` passes twice on a fresh isolated copy with a short session (`PLATFORM_CLIENT_TEST_SESSION_SECONDS`), and fails on main:
  * warn: the dialog shows before the end, says when, takes the focus; Escape keeps it open (pass); none before the warning time (fail case);
  * Stay signed in: a new token with a later end, the old page and the typed text kept, the dialog gone, the focus back (pass); a signed-out session's stay → 401 (fail case); no password asked;
  * run-out: Sign in with the words, then signing in returns to the page (pass); another client signing in on that tab goes Home (fail case);
  * the setting is refused outside local (fail case);
  * axe 0 violations at 1440 and 390 px on the dialog and on Sign in.

Stop after 3 tries on the same test, then ask the tech lead.

Mutation: (to fill)
Explainer: none (a dialog on existing pages; its words are its own explanation)

**Checks.** (to fill)
**On the demo:** at :4400 a client's session is still 60 minutes, so the dialog appears at minute 58 of a portal session (`/portal/sample-firm`). On a lane copy started with `PLATFORM_CLIENT_TEST_SESSION_SECONDS=60` it appears after 30 s.
**Cost:** US$0. Live AI off.
**Breaker:** yes (sessions and sign-in).
Docs read: @radix-ui/react-dialog@1.1.19 Content props onEscapeKeyDown / onPointerDownOutside / onOpenAutoFocus / onCloseAutoFocus (https://www.radix-ui.com/primitives/docs/components/dialog, and the app's own `confirm-dialog.tsx` use); @tanstack/react-query placeholderData (prev, prevQuery) (https://tanstack.com/query/v5/docs/framework/react/reference/useQuery)

**Questions for the tech lead:** (1) Stay signed in can be chosen again and again, so an attended session has no absolute end (WCAG 2.2.1 asks to allow at least ten extensions). My recommendation: keep it so for this row; an absolute maximum is a security decision for its own row if wanted. (2) none else.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoCvz3TCZC34BzGxML
