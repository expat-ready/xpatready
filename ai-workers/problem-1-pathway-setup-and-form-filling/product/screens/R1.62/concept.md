# PF-4ps: the client portal shell (b) and the staff Portal access panel (c) (concept)

Row: BACKLOG **PF-4ps** (map row 62; capability **R1.62** "a client signs in and sees only their own cases and the progress stream with 'last update'; another client's case by URL refused"). Refreshes draft #3771's concept (25 Nov, written before the API existed) against `main` d5cccb8e7, where these are merged: PF-4p part 1 (#3647: guard, `/api/portal/me|cases|cases/:id|session/end`), PF-4pw (#4572: staff invite, resend, re-invite, suspend, unsuspend, revoke, end sessions, access state; the link check), PF-4pa (#4656 activation with a password, #4759 sign-in with a password), FO-14 (`Engagement.streamFor`, "Tell the client" `POST /api/front-office/people/:id/updates`). No board (P-223 (4)): the tech lead approves after the independent challenge (`challenge.md`). Drafted 6 Dec by the screens lane; no app code in this PR.

## 1. Job and journey
**(b) Client:** a client, usually on a phone, opens the firm's invitation, sets a password, and from then on signs in to see their own cases and what the firm last told them, and when. **(c) Staff:** a firm staff member gives a client portal access from the client's record and can resend, pause, restore, close or re-open it, and see its state. **Personas:** the client (principal applicant only, AG-15-50); Owner, Admin, Case Manager, Case Officer, Read only. **Sources:** AG-15-1, -2, -3, -4…-9, -28, -29, -30, -50, -54; SA-6-15; P-584 (4) (each module builds its own page).
**J-62 (`tests/journeys/j_62.ts`, isolated copy, `PLATFORM_IDENTITY=local`, never :4400; steps named as the shape, `shape.md` §J-62):**
* **W1** the Owner opens the client's record (`/clients/:id`) → Portal access → **Invite**; the panel reads "Invited, waiting for the client"; the email lands in the demo inbox (`/inbox`).
* **W2** in a second browser context the client opens the email's link `/portal/<firm>/activate/<token>` → **Set up your portal** (password) → **Home**: the firm's logo and name, their own case(s) with the stage's client name, "Updates from <firm>" with "Last update: <date>" (or "No updates yet").
* **W3** a Case Manager sends "Tell the client" (API; the staff box is not in this row) "Your biometrics letter arrived" → the client reloads Home: the line is first and "Last update: <today>".
* **W4** the client types `/portal/<firm>/cases/<Client B's case id>` → "We can't find that case"; the API answered 404; Client B's number appears nowhere.
* **W5** the Case Manager → **Suspend** (reason) → the client's next load shows "Your access is paused"; **Restore** → Home again.
* **DW1** in one browser: a staff session does not open `/portal/<firm>` (Sign in shown) and a portal session does not open `/clients` (staff sign-in shown); staff token on `/api/portal/me` 401, client token on `/api/platform/me` 401.
* **DW2** a refused "Tell the client" (suppressed address) does not move "Last update"; a sign-in never does.

## 2. Ten layers (STANDARDS §2)
| Layer | On main | New |
|---|---|---|
| Masters, links | `platform_client_account` → `fo_person` → cases (PF-4p); invitations (PF-4pw); credential (PF-4pa) | none |
| Configuration | firm branding (PF-13, `GET /api/public/firms/:key/branding`) | none |
| Rules | own cases, the one 404, status refusals with words (`service.ts` `refuseClientStatus`), 12-256 password, one 401 `SIGN_IN_REFUSED` | none server-side except BR-7's read |
| Contract | §6 | (b) one read route `GET /api/portal/stream` |
| Screen | none for clients; staff record `/clients/:id` (CS-K1s, `web/src/runtime/clients.tsx`) | (b) `web/src/modules/portal/*`; (c) `web/src/modules/platform/client-access/*` + one embed line |
| AI assist | none | none (nothing to propose on these pages) |
| Governance | every action and sign-in already writes its audit line and `SIGN_IN` event | none |
The team's code (`code/ERv2-frontend@<newest>`, client app) is not in this cloud clone: **Unverified** against it; a Mac builder may read it.

## 3. Business rules
* **BR-1 Own only (PF-4p).** Pages show only what `/api/portal/*` answers. Any other case id (another client's, another firm's, unknown, malformed) draws the same "We can't find that case" page, built from no part of the URL.
* **BR-2 Planes never mix (P-584 (4); web card invariant).** The portal keeps its own token (`modules/portal/session.ts`, `portalApi`, key `xr-portal-session`), never `staffApi`, `lib/api.ts` or `xr-staff-session`; staff pages never read it. Answers live under `["portal", …]`, dropped on sign-out, any 401 and a firm-key change. A staff session on `/portal/*` sees Sign in; a portal session on staff pages sees the staff sign-in.
* **BR-3 One answer for a wrong try (PF-4pa part 2).** The screen shows the server's `SIGN_IN_REFUSED` words for any wrong email or password; a status (paused, closed, not active, moved, firm closed) only as the server says it after the password matched. The password field is cleared after a refusal; the email kept.
* **BR-4 Password (PF-4pa: 12-256, not only spaces, not the email).** One "Create a password" field, Show toggle, paste allowed, no confirm field; `autocomplete` `new-password` / `current-password` / `username`. The field-level check before send is length only; the server's 422 `fields.password` words are shown on the field.
* **BR-5 Link states.** On open, `GET /api/portal/invitations/:firm/:token` → `{firm, expiresAt}` draws the form; its 404 (used, voided, expired, merged, wrong firm) draws "This link no longer works. Ask your firm to send you a new one." (the server's `LINK_DEAD`), no form. Activation's 404 mid-way draws the same.
* **BR-6 Session states (server codes).** `CLIENT_PAUSED` → Paused page; `CLIENT_REVOKED`, `CLIENT_MERGED`, `CLIENT_NOT_ACTIVE`, `FIRM_CLOSED` → a full-page notice in the server's words; `FIRM_NOT_AVAILABLE` (403) → a neutral notice in place of the content; `SESSION_ENDED`, expiry or no token → Sign in with "Please sign in again." Never a blank page.
* **BR-7 Last update (FO-14 as merged; AG-15-54).** "Last update: <date>" is `streamFor`'s `lastUpdate`: the newest "Tell the client" update whose email was SENT or DELIVERED; never a sign-in or an automatic line. Date only, `d MMM yyyy`, in the firm's time zone. None → no date line, the stream says "No updates from <firm> yet." The stream: newest first, at most 20, each line its date, its case number or "General", its text as plain text. The client's own activity events are never sent to the browser (the route drops `activity`).
* **BR-8 Brand (PF-13; AG-15-28).** Header: the firm's logo, name and colour from the public branding read, drawn once through the booking pages' helpers (`useDrawnBrand`, `brandStyle`, `useFavicon`, `BrandImage`, imported read-only from `front-office/booking-public/brand.tsx`); unknown firm: no brand, ExpatReady's neutral colour.
* **BR-9 Staff panel follows state and keys (PF-4pw; SA-6-15).** Shown on `/clients/:id` only when the client has an `fo_person_id`. Actions by state: Not invited → Invite · Invited → Resend, Revoke · Active → Suspend, End sessions, Revoke · Paused → Restore, Revoke · Revoked → Re-invite. Invite and Resend need `agent/portal:invite`; the others `agent/portal:manage`; the panel needs `agent/portal:list` (without it the panel is not drawn: a 403 shows nothing, never an error box). A button the person's keys lack is not drawn; the server still decides (403 words shown if it refuses).
* **BR-10 Staff refusals in words.** `NOT_PRINCIPAL`, `NO_EMAIL`, `EMAIL_TAKEN`, `PORTAL_STATE` (with its next step) and "not sent: <reason>" (`sent:false`, e.g. unsubscribed) are shown in the panel in the server's words; the state re-reads after every action.
* **BR-11 Reasons and confirms.** Suspend needs a reason (1-300, server rules); Restore, Revoke and End sessions take an optional one. Revoke and End sessions ask "Are you sure?" with what happens ("ends every session now; the record is kept").

## 4. Layout
**(b) Client shell.** No `EXPERIENCE.md` §3 pattern fits a client page; nearest is the booking pages' public frame (one column). `PortalFrame`: brand banner, header (logo, firm name; signed in: first name and **Sign out** at the end), one column max 640 px, 16 px gutters at 375, centred at 1024 and 1440 (no second pane), footer "Questions? Contact <firm>." One `h1` per page; focus to it on each page or state change.
* Routes (`web/src/modules/portal/routes.tsx`, all under `/portal/:firmKey`, the firm key as the email's link): `activate/:token` · `sign-in` · `forgot-password` · index (Home) · `cases/:id`. States in place: Paused, Account closed, Portal closed, Not available, Session ended, Not found, Link dead.
* **Set up your portal:** firm name, "Create a password" + Show + hint "At least 12 characters. A short sentence is easy to remember.", **Set up my portal** → Home.
* **Sign in:** Email, Password + Show, **Sign in**, "Forgot your password?".
* **Forgot password:** copy only: "Contact <firm>. They can send you a new link." (no reset API on main; Not built).
* **Home:** "Your cases": cards (whole card a link, 44 px+), each title, case number, "Stage: <client name>" or "Stage: not shown yet", Open/Closed text badge; open first, closed under "Closed cases". Then "Updates from <firm>" with "Last update: <date>" and the stream (BR-7).
* **Case page:** back link, title, number, stage, opened/closed date, "Updates on this case" (the stream filtered by `caseId`). No links to questionnaire, documents, signing or payments until those pages exist (no dead links).
```
375 Home                        1440: the same column, centred
+------------------------+
| [logo] Maple    Sign out|
| Your cases             |
| [Study permit    Open ]|
| [Case 2026-000123     ]|
| [Stage: Documents     ]|
| Updates from Maple     |
| Last update: 13 Nov 2026|
| 13 Nov · 2026-000123   |
| Your biometrics letter…|
+------------------------+
```
**(c) Staff panel** (`ClientPortalAccessPanel`, one `section` "Portal access" on `/clients/:id` under the identity panel, max-w-2xl, the record's own panel style): status as a text pill (Not invited · Invited, waiting for the client · Active · Paused · Revoked), "Last sign-in: <date time> / never", "A session may be open" when `sessionMayBeOpen`, the action buttons of BR-9 (primary = the state's main step), and "Invitations" (newest 5: sent at, by, expires, Live/Used/Voided/Expired; "More in the audit trail" when `moreInvitations`). Suspend opens a right `Panel` with the reason; Revoke and End sessions a `Dialog`.
* **States, both:** loading (skeletons, no "No cases" before data) · empty (no cases: "Your firm hasn't opened a case for you yet.") · normal · long (a 120-character title wraps; a 2,000-character update folds after 6 lines, "Show all") · error ("We couldn't load this. Try again." + **Try again**) · read-only (the portal is read-only; the panel without keys draws no buttons) · busy (button busy state < 400 ms) · conflict: an action refused `PORTAL_STATE` re-reads and shows the server's next step.

## 4b. Best in class
Read 25 Nov for #3771 (primary, GitHub sources): GOV.UK Design System (page not found, passwords, password input, create accounts, service unavailable), WCAG 2.2 SC 3.3.8, OWASP Authentication, Forgot Password and Session Management cheat sheets. Clio for Clients, Docketwise, MyCase and LollyLaw portals: vendor pages refused from cloud sessions (`design/best-in-class-m3-case-screens-2026-11-07.md` line 17): **Unverified (not read)**.
| Who | Best at | Taken |
|---|---|---|
| GOV.UK Page not found | plain heading, no "404", no blame, a way on | BR-1's page |
| GOV.UK Passwords / Password input | Show, paste, no confirm, never say which field was wrong | BR-3, BR-4 |
| GOV.UK Create accounts | "Create a password", one task per page | Set up page |
| WCAG 3.3.8 | password managers and paste work | `autocomplete`, no paste block |
| OWASP Authentication | one answer for unknown and wrong | BR-3 (server already does it) |
**Beat the rest:** the link carries firm and email, so set-up asks one field; one next step per page; a paused client is told what to do; staff see the state and only the buttons that state allows, so no wrong click reaches the server.

## 4c. Scorecard (EXPERIENCE §6)
BIC-01 firm from the link, never typed · BIC-02, -03, -05…-07, -09, -12, -15…-17 N/A (no questions, facts, documents or AI) · BIC-04 no optional field · BIC-08 each case a card with stage and status; people per application not in the API (Not built) · BIC-10 N/A (no tasks yet) · BIC-11 one named primary per page or state · BIC-13 summary + field, same words, input kept except the password · BIC-14 nothing needed to act in a tooltip · BIC-18 every state in §4 · BIC-19 ≤2 inputs per client page, red only for errors · BIC-20 keyboard walk, 200 % zoom, plain words. UXL-05 Sign out top right; UXL-07 case number chunked; UXL-09 44 px at 375; UXL-10 no sideways scroll at 375.

## 5. Copy (`web/src/modules/portal/copy.ts`; the panel's in `client-access/copy.ts`; English only, AG-15-37)
Client: "Set up your portal" · "Create a password" · "Sign in to your portal" · "Please sign in again." · "You've signed out." (part 1 ends every session of the account: "You've signed out on all your devices.") · Not found h1 "We can't find that case" + "Check the link, or go to your cases." + **Go to your cases** · server words for refusals (BR-3, BR-5, BR-6). Staff: status pills as BR-9 · "Invitation sent to <email>. It works for 7 days." · "Invitation not sent: <reason>." · Suspend panel "Why is access paused?" (hint "Only your firm sees it. Leave email addresses out.") · Revoke dialog "Revoke <name>'s portal access?" "Every session ends now and sign-in stops. The record is kept; you can re-invite later."

## 6. Contract and tests
**Used as merged:** `GET /api/portal/invitations/:firmKey/:token` → `{firm:{key,name}, expiresAt}` | 404 · `POST …/:firmKey/:token/activate {password}` → `{token, tokenType:"Bearer", expiresIn:3600, firmKey}` | 404 | 422 | 401 · `POST /api/portal/session/sign-in {firmKey,email,password}` → same | 401 · `GET /api/portal/me` → `{accountId,email,name,firm:{key,name}}` · `GET /cases`, `GET /cases/:id` · `POST /session/end` · staff `GET|POST /api/platform/clients/:personId/portal[/invite|resend|reinvite|suspend|unsuspend|revoke|sessions/end]` → the access state `{personId,status,lastSignInAt,sessionMayBeOpen,invitations[],moreInvitations}` (+ `sent`, `message` on sends).
**New in (b), the only server change:** `GET /api/portal/stream` (`@PortalClient`) → `{lastUpdate: date|null, updates:[{at, date, text, caseId|null, caseNumber|null}]}`: `streamFor(firmId, personId)` through a port the front-office feature provides (no import across modules), `activity` dropped, `caseNumber` only for the client's own cases (else "General"), `date` `YYYY-MM-DD` in `platform.time_zone`. Home makes 3 reads (me, cases, stream), never one per card.
**Tests, one pass and one fail per rule.** (b) `tests/check_pf4ps_portal_browser.ts`: BR-1 own case opens / Client B's id, another firm's, a random UUID and `abc` draw identical text, Client B's number in no answer · BR-2 the six cross-plane checks of DW1, sign-out empties `["portal"]` · BR-3 wrong password and unknown email show the same words, password cleared · BR-4 11 characters stopped at the field, 12 sent; the email as password shows the server's field words · BR-5 live link draws the form / used and resent-first links draw the dead page · BR-6 suspend → Paused, End sessions → "Please sign in again", revoke → closed words · BR-7 a delivered update moves the date / a refused one and a sign-in do not; an update at 23:30 firm time shows the firm-zone date; `activity` absent from the stream's answer · BR-8 logo and colour drawn / unknown firm: no brand · 12 cases and 20 updates at 375 without sideways scroll; keyboard through every page; axe-core on Set up, Sign in, Home (normal, empty, error), Case, Not found, Paused; screenshots 375, 1024, 1440. (c) `tests/check_pf4ps_access_panel_browser.ts`: BR-9 each state's buttons, Case Officer sees Invite/Resend only, Read only no buttons, Billing no panel / a forced call answers 403 · BR-10 a family member → NOT_PRINCIPAL words, a suppressed address → "not sent: unsubscribed" · BR-11 Suspend without a reason stays open with the field error / with one moves to Paused; Revoke cancelled changes nothing; keyboard and axe on the panel, its Panel and Dialog. J-62 as §1.

## 6b. Capability or scaffolding (P-33, P-26)
Capability, needed for the proof: every page and state above, the stream route, the panel. **Not built (said in each PR):** a firm-address host for `/portal` (the link uses ExpatReady's base URL with the firm key, enough for R1.62); password reset; the staff "Tell the client" box (FO-14's API is used in W3); links to other modules' pages; per-case "last update" (Q2); per-device sign-out; French; portal consent screen (no firm setting on main).

## 7. Questions for the tech lead (recommendation first)
1. **Token storage (CP-1-91, SA7-D67 (6): not readable by page script).** The client plane answers a bearer token. Recommend: (b) keeps it in sessionStorage per tab, as staff (`modules/platform/session.ts`), under its own key, named a gap in the PR; a follow-up runtime row moves the client plane to an `HttpOnly; Secure; SameSite=Strict` cookie (guard and the two doors), with no screen change beyond `portalApi`.
2. **"Last update" per person or per case.** FO-14 as merged gives one per person; AG-15-54 says per case, general updates setting none. Recommend: per person in R1.62 (it is the merged definition and the row's walk), per-case dates a follow-up row; the PR says so.
3. **Embed owner.** The row names "FO-4's client record"; the client record on main is CS-K1s's `/clients/:id` (`web/src/runtime/clients.tsx`, runtime lane). Recommend: (c)'s one embed line goes there, with the runtime owner's OK on the PR; the prospect page is not the client record.

## 8. Build split (two disjoint PRs)
| PR | What a person gets | Touch (only these) |
|---|---|---|
| **(c) staff panel**, first | on `/clients/:id`, Portal access: state, Invite, Resend, Suspend, Restore, Revoke, End sessions, Re-invite, history | new `web/src/modules/platform/client-access/{panel.tsx,contract.ts,copy.ts}`, one embed line in `web/src/runtime/clients.tsx`, new `tests/check_pf4ps_access_panel_browser.ts`, `qa/built/` none (no capability finished) |
| **(b) client shell**, second | Set up, Sign in, Forgot password, Home with logo and "Last update", Case, every state; `Completes: R1.62` if PF-4pm is not required (ask at its PR) | new `web/src/modules/portal/{routes.tsx,frame.tsx,session.ts,copy.ts,contract.ts,activate-page.tsx,sign-in-page.tsx,home-page.tsx,case-page.tsx,states.tsx}`, `api/src/platform/client-identity/routes.ts` (the stream route), new `api/src/platform/client-identity/stream.ts` (port + read), `api/src/features/front-office-activity.ts` (provide the port), a module-row page `api/src/platform/MODULE.rows/PF-4ps.md`, new `tests/check_pf4ps_portal_browser.ts`, new `tests/journeys/j_62.ts`, `qa/built/R1.62.md` |
No file in both. (b) imports (c)'s nothing; j_62 lives in (b) because W1 needs (c) merged first.

## Definition of ready
Acceptance tests named (§6, J-62 §1) · row text BACKLOG PF-4ps · waits on: PF-4p, PF-4pw, PF-4pa, FO-14, PF-13 (merged) · decisions: Q1-Q3 answered by the tech lead · independent challenge answered (`challenge.md`).
