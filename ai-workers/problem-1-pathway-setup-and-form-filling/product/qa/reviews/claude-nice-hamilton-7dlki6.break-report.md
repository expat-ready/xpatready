# Break report: PF-117 part 3 (R1.117, our staff administration: Staff page, accept-invite page, Firms account manager), round 1

Branch `claude/nice-hamilton-7dlki6`. Commit broken: `d340171b55` (diff against `origin/claude/loving-turing-h8b6gp`, PR #5260 base).
Copy: `isolated.sh brk117 4792 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`. Stopped after; never :4400.
Tools: Playwright (channel chrome) scripts and curl against `/api/system/*`. Sample staff only; live AI off; US$0.
The branch moved to `7142e8eaea` (review r1) while I worked. Re-checked against that diff: M1 is fixed there. M2 and every minor still apply (staff-page.tsx and accept-invite-page.tsx are unchanged on these lines).

## Verdict: Changes (2 Majors at d340171b55; 1 Major left at 7142e8eaea)

## Majors

**M1. A stray PF-1 test fixture is committed.** File: `web/src/modules/_pf1_app/routes.tsx` (new in d340171b55, 3 lines, "Clash" module).
* What it is: a temporary file from `tests/check_pf1_module_routes.ts` (`tempModule("app", …)`, line 112). It claims `/sign-in`, `/cases/new`, `/link`, `/inbox`, `/start`, `/c/new` and `/inbox/:tab?`.
* Steps: `git show d340171b55 --stat` lists it. Running `check_pf1_module_routes.ts` then deletes the tracked file (`clearTemp`, line 37): my working tree showed ` D …/_pf1_app/routes.tsx`.
* Expected: no fixture in the diff (out of scope for R1.117).
* Actual: every `VITE_MODULE_FIXTURES=1` build picks it up (`modules.tsx:27`). App.tsx clash check then stops the app (`modules.tsx:86`), so PF-1 sections 2 and 3 cannot pass on a clean checkout. I read this from the code; I did not run that build. Default builds leave it out (`!./modules/_*`), so users are not affected.
* Status: removed in 7142e8eaea. Fixed there.

**M2. An Owner cannot invite another Platform Owner from the Invite form.**
* Steps: sign in as the Owner, open Staff, then "Invite new staff member". Name "Second Owner", email `owner2@expatready.com`, tick Platform Owner, press Send invite.
* Expected: the form offers Platform Owner (`staff-contract.ts:115`), so the invite can be completed, with a Reason field if the server needs one.
* Actual: the server answers 422 `REASON_REQUIRED`: "Giving or removing the Platform Owner role needs a written reason." (fields.reason). The dialog shows it under "Not sent". It has no Reason field (0 textareas in the dialog), so the task is a dead end. The same 422 comes from the API for `roles:["platform-owner","platform-admin"]`.
* Code: `staff-page.tsx:41` sends no `reason`; `staff-page.tsx:52-67` has no field for it. Screenshot (scratch): `invite-owner-reason.png`.
* Not fixed at 7142e8eaea.

## Minors

* **m1. The invite token stays in the address bar and browser history.** `accept-invite-page.tsx:75` reads `#token=` and never clears it. After "You are all set" the URL still holds the token. Back goes to the earlier (replaced) link's URL with its token. Every sibling page clears it with `history.replaceState`: `platform/staff/accept-page.tsx:26`, `signup/invited-page.tsx:44`, `signup/verify-page.tsx:20`. The token is single-use and expires in 72 h, so this is Minor.
* **m2. A new link opened in the same tab is ignored.** The token is read once (`useState`, line 75) and nothing listens for `hashchange`. Steps: open a replaced link and read "A newer invite was sent to you…". Then click the newest link in the same tab (only the fragment changes). The page still shows the old refusal until you reload. `invited-page.tsx:60` handles this case. Back/forward between used links also shows the stale "You are all set".
* **m3. Focus is lost after every Staff dialog closes.** The focus goes to `<body>` after:
  * Esc on Invite;
  * success of End sessions (by keyboard);
  * Later on the handover prompt;
  * a successful invite after "Confirm it's you".

  The dialogs mount without a trigger and unmount on close (`staff-page.tsx:186-189`), so Radix has nothing to return focus to. Keyboard users start again from the top of the page. The step-up dialog already fixed this for itself (`returnFocus`, breaker m2 of PF-115).
* **m4. The list goes stale after a refusal.** Tab 1 and tab 2 both show Admin A as Active. Tab 2 deactivates A. Tab 1 then tries Deactivate and gets "This person is already deactivated." in the dialog, but its list is not read again: the row stays "Active". `finished()`/`refresh()` run only on success (`staff-page.tsx:87-88, 142`).
* **m5. The Admin is offered actions on the Owner's row that always fail.** As an Admin, the Owner row shows End sessions and Deactivate (`actionsFor`, `staff-contract.ts:147-156`, ignores the target's role). Deactivate answers "Only a Platform Owner can do this to a Platform Owner." The server's words are shown and the reviewer noted it. It is still an action that cannot succeed.

## What held
* **Permissions (API):**
  * Support: list 403 (`platform-user:list`), invite 403 (`:manage`), deactivate 403 (`:remove`), handover and account-manager PUT 403 (`firm:edit`).
  * Admin: no Invite button; the Owner floor refuses Deactivate on the Owner. Nobody can deactivate themselves (403 OWN_ACCOUNT). There are no actions on one's own row.
* **Permissions (UI):** Support's `/system/staff` shows the no-key words and makes 0 staff API calls. Support sees the Firms account-manager column with no Change. Admin sees Change.
* **Step-up:**
  * A real step-up after 5 min 20 s: the invite got 401 and "Confirm it's you" opened with the Owner's own email.
  * Esc kept the invite form and its values.
  * A double click on "Sign in again" made one sign-in, and the invite went through (201).
* **Double clicks:** Send invite, Resend, Deactivate, Move all, account-manager Save and Set up my second step each sent exactly one POST.
* **Odd input:**
  * Upper case and spaces in the email (`  ZOE.Upper@ExpatReady.COM `) were stored and shown in lower case.
  * A duplicate in a different case was refused in words.
  * Non-English names (Zoë Ångström-Ñúñez 李小龍 محمد) work in the list, dialogs, mail and handover. Names of 300 characters were refused at 200 on the field. HTML in a name is escaped.
  * A gmail address was refused, naming the approved domain, with the field marked invalid.
  * Reasons of only spaces were refused before sending.
  * A non-English password was accepted. A password that is the email was refused in the server's field words.
* **Invite link:**
  * Junk token: 404 words. Replaced: 410 "A newer invite…". Cancelled: 410 words. Used: 410 words. No token: the noToken words. A token over 200 characters: 422. Expired: same 410 branch (I could not set it; the invite row cannot be changed).
  * Reloading in the middle of step 2 resumes at step 2.
  * With an Owner session in the same tab, `look`/`accept` carried no Authorization header and the token was never in a path or query. The api.log of the copy holds no token, and neither does the audit.
* **Handover:**
  * The prompt listed both firms and the eligible Owner and Admin. Later left "account manager inactive" on Firms.
  * On Firms, Change asked for a choice first and then reassigned the firm.
  * Move all 1 firm moved it. Stubbed with no one eligible, the prompt shows the "No other active…" words and no Move button.
* **Widths:** Staff, Firms and accept-invite at 400, 1024 and 1440, plus 200 % zoom at 1024 (512 CSS px): no sideways page scroll. The tables scroll inside their own region. The invite dialog fits at 200 %.
* **Keyboard:** the invite dialog's Tab order is name, email, six roles, Cancel, Send, close. On the accept page, focus moves to the step heading.
