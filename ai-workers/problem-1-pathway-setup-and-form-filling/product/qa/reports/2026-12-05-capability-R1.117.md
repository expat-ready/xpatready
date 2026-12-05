# qa capability R1.117 — 5 Dec 2026 (re-score after #4951, PF-117 part 1)

Run: cloud qa, started by the desk for Lead 31 · main `2bde24aac` (merge of [#4951](https://github.com/expat-ready/xpatready/pull/4951)) · isolated copy `qa_r1117` on :4471 (`PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`), stopped in the same command · live AI off, no model call, US$0. Duplicate check: the open qa PRs ([#5219](https://github.com/expat-ready/xpatready/pull/5219), [#5044](https://github.com/expat-ready/xpatready/pull/5044)) do not touch R1.117.

## Verdict
**Partial — parts missing: PF-117 part 2 and PF-117 part 3. No Works verdict (P-606: not all parts merged).**
Clauses (A389): 1 of 4 confirmed (25%).

| Clause | Status | Why |
|---|---|---|
| 1 An invite outside the company domains is refused | **confirmed** | gmail.com and a sub-domain (`sub.expatready.com`) are 422 `EMAIL_DOMAIN_NOT_APPROVED`, named on the `email` field in plain words; nothing created, no mail |
| 2 deactivation destroys sign-in factors and hands the firms to another account manager | not | part 2: deactivation ends sessions and blocks sign-in (401) but does not remove the stand-in's password or second step; no account-manager handover exists |
| 3 reset two-step forces a new set-up | not | part 2: `reset-mfa` answers `secondStepReset: true`, but the stand-in's sign-in does not read the password or second step, so nothing forces a new set-up |
| 4 all audited | not | invite, Resend, Cancel, deactivate and reactivate are audited (suite: one ALLOWED/REFUSED line each, cancel with its reason); the handover and the destroyed factors cannot be audited until part 2 builds them |

**Missing parts, named:**
* **PF-117 part 2 (schema + runtime):** the stand-in's sign-in reads the password and second step (today an invited person who never opened the link signs in by email alone: 200); the domain check at sign-in (a seeded staff member on `expatready.example.com`, not an approved domain, signs in: 200); deactivation destroys the sign-in methods; the account-manager handover on deactivating an account manager.
* **PF-117 part 3 (screens):** the Staff page (`/system/staff` reads "Coming soon. This page is not built yet." at 400, 1024 and 1440 px), the Invite form, row actions with step-up, the handover prompt, the firm page's account manager field, and the accept-invite page (the emailed link opens the firm Studio, QA-875).

## The walk by screens
A person cannot complete the invite journey on screens yet: the console's Staff link is in the menu at every width, and the page is the placeholder (screenshots taken, not committed: `qa/**/*.png` is git-ignored; the page text is in this report). The emailed link `http://localhost:<port>/system/accept-invite#token=…` opens the firm Studio's shell, "Acting as" the demo personas, with nothing about an invite (QA-875; its check prints the page text). So the walk was continued underneath, through the API the Staff page will drive, on the copy, with the mail read from the demo inbox.

## What works (part 1, walked through the API on the copy)
* **Invite (Platform Owner, step-up):** `new.person@expatready.com` with a non-English name (`Nouvelle Personne — 测试`) → 201 Invited, expires in 72 h; the email "Your ExpatReady staff invite" reaches the demo inbox with one link; the name is kept exactly.
* **Refusals in words:** gmail and sub-domain 422 (above); empty → 422 naming email and name; a 500-character name → "at most 200 characters"; an unknown role → 422 on `roles.0`; the same email again → 409 `STAFF_EXISTS`; Support inviting → 403 naming `system/platform-user:manage`; Support listing → 403.
* **Content publisher with no countries** → set to CA; `?country=CA` lists only them.
* **The link's door:** look → name, email, next "password"; a 5-character password → 422 "at least 12 characters"; a good password → next "second-step"; second step → "done"; the same link again → 410 `INVITE_USED` in words; an unknown token → 404 "not one we know".
* **Resend:** the earlier link → 410 `INVITE_REPLACED` ("Use the link in the newest email"); the new one opens.
* **Cancel:** 200; the link → 410 `INVITE_CANCELLED`; cancel again → 409 `NO_PENDING_INVITE`; the list reads "Setup incomplete" (the PR's Sample reading, its question 1).
* **Deactivate:** no reason → 422 `REASON_REQUIRED`; with a reason → 200; the person cannot sign in (401); hidden from the list unless `showDeactivated=true` (then "Deactivated").
* **Reactivate:** 200, status Invited, a fresh link in the inbox (SA-7-23).
* **Double click:** two identical invites at once → 201 and 409; one email.
* **Underneath:** 7 invite rows, all `token_hash` 64 hex; no raw token stored (also the suite's check across invites, audit lines and credentials).

## Suites on `2bde24aac` (local, this copy's PostgreSQL 18)
`check_pf117_invites.ts` 38/0 · `check_pf4s_system_signin.ts` 104/104 · `check_aud3_access.ts` 67/0. All green.

## Bugs
0 Blocker · 0 Critical · 0 Major · 1 Minor (new **QA-875**, UX: the invite link opens the firm Studio's shell; check `prototype/studio/tests/qa/qa_r117_qa875.ts`, red today, 0/2).

## Coverage, graph
Not run this round (capability mode on one item; c8 and `graph.mjs` belong to the after-merge rounds already in flight, #5219).

## What I could not test
* The shared demo :4400 (not reachable from this cloud copy): no read-only walk there.
* Keyboard, 200% zoom and axe: no screen exists to check (part 3).
* Expiry at 72:01: not walked on the real clock; the suite proves it on a fake clock (pass at 71:59, 410 `INVITE_EXPIRED` at 72:01).
* A recorded walk (P-700): no `tests/journeys/j_*.ts` covers R1.117 yet.

## Questions for the Lead
1. Clause 4 "all audited": I mark it `not` until part 2's deactivation and handover lines exist, although every part-1 change is audited. Recommendation: keep `not` (a clause is all or nothing).
2. Until part 2, an invited person who never opened the link signs in on the stand-in by email alone (200). The PR named this (its question 2). Recommendation: accept for the stand-in only; part 2's Done when should carry a failing case for it.

## Suggestions
* *Needed for the proof · Capability:* part 3's accept-invite page should live under the console frame, so the emailed link never opens the firm Studio (QA-875).
* *Later · Capability:* 409 `STAFF_EXISTS` reads "Someone already signs in with that work email" for a person who is only Invited and never signed in; "That work email already belongs to one of our staff (Invited)" would match the list.
