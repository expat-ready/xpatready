screens: R1.62 — PF-4ps (c): the staff Portal access panel on a client's record, and portal invitations in the demo inbox

**PF-4ps part (c) (BACKLOG row; concept `screens/R1.62/concept.md` §8 row (c), approved: Lead 36 on #5333 "go on the split in §8: (c), then b1, b2, b3"; Lead 37's brief, 6 Dec 10:41 IST), screens lane.** No schema, no migration, no server change, no shared contract changed. Live AI off, US$0, no priced button.

## Explainer
What changed: on a client's record (`/clients/:id`), firm staff now see a **Portal access** panel: whether the client has a portal login (Not invited, Invited and waiting, Active, Paused, Revoked), their last sign-in, and the invitations sent (newest 5, "Show all" for up to 20). The buttons follow the state and the person's role: **Invite**, **Resend invitation**, **Suspend** (with a reason), **Restore**, **End sessions**, **Revoke** (each a yes/no), **Re-invite**. A Case Officer can invite and resend only; Read only sees the state and no buttons; Billing and finance sees no panel. Every refusal shows the server's own words (a family member who is not the principal applicant, an unsubscribed address, a stale page). The **demo inbox** (`/inbox`) now also lists the platform's own emails, so the portal invitation shows there with **Open your link** to its activation page.
Why: R1.62 (client login portal), concept §8 part (c), the first of four parts; the challenge's B1 (nobody could open a portal invitation on the demo).
What could break: (1) `/clients/:id` makes one more read (the access state) for people with agent/portal:list; a failed read shows "Portal access could not be loaded" with Try again, never blocks the page. (2) The demo inbox makes a second read (`/api/demo/platform-inbox`); a 404 there (not the demo workspace) lists nothing more, other errors show as a notice beside the case-side list. (3) "Open your link" leads to `/portal/<firm>/activate/<token>`, whose page is part (b2): until (b2) merges it opens no portal page.

## What and why
* New `web/src/modules/platform/client-access/contract.ts` (the access state's zod shape; the BR-9 table of actions per state and key), `copy.ts` (every word), `panel.tsx` (`ClientPortalAccessPanel`; `staffApi` only, answers under `["pf", "portal-access", token, personId]`).
* `web/src/runtime/clients.tsx`: one import and one embed line under the identity panel, when the client has a person. **Runtime owner's OK:** given in Lead 37's brief (the tech lead holds the runtime lane's baton for this line; concept Q3).
* `web/src/runtime/link-page.tsx` `DemoInbox`: also reads the platform inbox, merges both lists newest first, and turns a portal invitation's activation link into "Open your link" (a path on this copy, so it works on any isolated copy).
* Card rows: `web/src/MODULE.rows/PF-4ps-c.md`, `web/src/runtime/MODULE.rows/PF-4ps-c.md`.

## Plan
1. Duplicate check (below). 2. Panel, inbox, embed (done). 3. `tests/check_pf4ps_access_panel_browser.ts`, a pass and a fail per action (done). 4. Lane checks (done). 5. Opus reviewer and breaker on the exact head. 6. Push with this body; the qa PR opener opens the PR; close draft #3771 pointing here.

## Done when; stop after 3 tries on any step
* Each action has a pass and a fail in `tests/check_pf4ps_access_panel_browser.ts` (checks named "PF-4ps (c) <action> pass/fail"): Invite (keyboard only; fails: not the principal, unsubscribed), Resend (fail: a stale page after the client activated), Suspend (fail: no reason), Restore (fail: Case Officer by the API, 403), End sessions (fail: No), Revoke (fail: No), Re-invite (fail: a revoked client cannot be restored, 409, only Re-invite offered).
* BR-9 keys: Billing and finance sees no panel (403 on the read); Read only sees the state and no action; a Case Officer sees Invite or Resend only, and **no action** once the client is active.
* B1: the demo inbox shows the invitation with "Open your link" to its activation path; an empty address offers none.
* m3: 7 invitations show 5 and "Show all 7"; no staff id on the panel.
* 375, 1024 and 1440 px without sideways scroll; axe-core (WCAG 2.2 AA) clean on every state, the Suspend panel and both dialogs; no page error.
* Passes on a fresh isolated copy started and stopped in the same command; under 800 changed lines.

Mutation (planned, not yet run): panel.tsx `allowedActions` without the key filter (every state's actions drawn for everyone) -> "BR-9 pass: Read only sees … no action" and "a Case Officer … sees Invite only" fail
Mutation (planned, not yet run): link-page.tsx `PORTAL_LINK` match removed (link always null) -> "B1 pass: the demo inbox lists the portal invitation with Open your link" fails

## Checks and results (on e72e34a34)
* `tests/check_pf4ps_access_panel_browser.ts` on a fresh isolated copy (`isolated.sh screens_pf4ps 4581 start --ttl 30 PLATFORM_IDENTITY=local`, stopped by trap), live AI off: 36/36, exit 0.
* `tsc --noEmit -p web/tsconfig.json` exit 0. `graph.mjs --check` exit 0. `count-any.mjs --against origin/main` 413 at base 413.
* `run-suites.sh --changed` selects about 140 suites, most only because they name another file called `contract.ts`; per `/next` §4 the suites that read the touched files were run with `--only`: running at push time (24 suites + check_csk1s_clients_browser.ts); result added on the PR.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (PF-4ps, "Portal access", client-access), the open PRs (records PRs too: only #3771, the concept draft this row replaces, and #5359, an evidence PR that touches none of these files), main's code (`web/src/modules/platform/client-access`: none; `platform-inbox` in web: none) and qa/BUGS.md; none.
Docs read: none (no new library API)
Card unchanged: the cards are untouched; their row files `web/src/MODULE.rows/PF-4ps-c.md` and `web/src/runtime/MODULE.rows/PF-4ps-c.md` name the entry points and the test.
Reviewer and breaker: round 1 running on e72e34a34 (Opus reviewer and breaker); verdict lines follow as PR comments

On the demo: on :4400 after the merge, open a client from Clients (`/clients`), see Portal access, Invite (the client must be a case's principal applicant with an email), then open `/inbox?address=<that email>`: the invitation with "Open your link".
Cost: US$0. Context share: about 45%.

## Questions (also as 'Question for the tech lead' PR comments)
None.
