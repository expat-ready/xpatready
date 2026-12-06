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

## Round 2 (head `12aceed534`; diff `d340171b55..12aceed534`)
Copy: `isolated.sh brk117b 4832 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`. Stopped after; never :4400. Playwright and fetch scripts. US$0. The branch then moved to `017561dcde`, which adds only review records; the code is unchanged.

### Verdict: Approve. No open Major. 1 new Minor.

### Round 1 findings
* **M1: closed.** `_pf1_app/routes.tsx` is deleted.
* **M2: closed.** Ticking Platform Owner shows a Reason field with the hint "Required for the Platform Owner role…" (`staff-page.tsx:68`). These were stopped before sending, with 0 POSTs: an empty reason and a reason of only spaces. The field is marked invalid and its words are read out (role=alert). A 700-character reason gets the server's 422, which is shown on the field and under "Not sent". A good reason sent `reason` and got 201, and the row is an Invited Platform Owner. Unticking Owner hides the field, and an Admin-only invite sends no `reason`.
* **m1: closed.** Right after loading, the address reads `/system/accept-invite` and no history entry holds a token. Back, forward and Back after "You are all set" never show `#token=…`.
* **m2: closed.** On replaced link A, I typed into the form, then set the newest link B's fragment in the same tab. B was read. The form came back empty and focus went to the "Step 1 of 2" heading (`Steps` key). Opening the same link again reads it again (one more `look`). Going back to A shows the server's "A newer invite…" words.
* **m3: closed.** Focus came back to:
  * Esc on Invite: "Invite new staff member". Cancel or success of End sessions (keyboard): "End sessions: Support (Sample)".
  * A successful invite after a real 5 min 20 s step-up ("Confirm it's you", then Sign in again): "Invite new staff member". It was `<body>` in round 1.
  * Esc on the handover prompt: the Staff heading. The deactivated row is hidden, so that is the stated fallback.
* **m4: closed.** Pub X was deactivated through the API. Deactivate on the stale row then answered "This person is already deactivated.", the list was read again and the row went away (show deactivated is off). Closing the dialog moved focus to the heading.
* **m5: closed.** As the Admin, no Platform Owner row offers an action: not the Active rows (Sample Owner, Second Owner) and not the Invited rows (owner3, owner4). Support's row still offers End sessions and Deactivate. Called anyway, the API refuses with 403 PRIVILEGED_TARGET: deactivate on an Active Owner, and end-sessions and deactivate on an Invited Owner. So `actionsFor(…, privileged)` matches `staff.ts:106`.

### New finding
* **n1 (Minor). Reloading during step 2 now says "Link not working".** This is a side effect of m1.
  * Steps: open the link, set the password, then reload on "Step 2 of 2".
  * Expected: as in round 1, the page picks up at step 2, or it asks for the email's link again without calling it broken.
  * Actual: "Link not working. This page needs the link from your invite email…" (`accept-invite-page.tsx:91`, `C.noToken`). Opening the email's link again picks up at step 2, so nothing is lost. The sibling page `platform/staff/accept-page.tsx:20` does the same ("Open the invitation link from your email again"). Only the "Link not working" title misleads, because the link still works.
  * Nit: the header comment at `accept-invite-page.tsx:4` still says "The token stays in the address's fragment".

### What held (round 2)
* **Odd fragments:** `#token=<img src=x onerror=…>` went only in the body, got the 404 words, ran nothing. Empty `#token=` and a `?x=1` query stayed safe (a used token: its 410 words).
* **Countries (new parsing):** `ca, us, CA` stored as CA, US; `CA,,US`, `CA US FR` accepted; 20 × CA stored as CA. `C A`, empty, `ca;us`, `ÇA` refused before sending, in words.
* **1024 px and 200 % zoom (512 CSS px).** With Owner and Content publisher ticked and the errors showing, the dialog fits (16–496 px) with no sideways scroll. Tab order: name, email, six roles, countries, reason, Cancel, Send, close.
* **No page errors** in any run, apart from the expected 4xx answers in the console.

Breaker: Approve 12aceed534adb7c32c01066f9abce82002993c62
