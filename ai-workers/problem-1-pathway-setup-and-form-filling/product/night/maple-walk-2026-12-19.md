# Maple & Harbour set-up on staging: Sat 19 Dec, 10:00 to 12:00 IST (P-1120)

Written by Lead 21, 18 Dec 21:04 IST; updated for the 08:00 page. The desk drives the browser. Row: DEMO-FIRM-MAPLE in `BACKLOG.md`. No password, code, key or mailbox address is written here or in the walk note (P-1097: they live only in AWS Secrets Manager).

## Before 10:00
1. **Version.** Staging deploys itself on each app merge. Now: main 62d5e9288f, deployed 18 Dec 20:41 IST (run 50323549188, green). At 09:50 the Lead names the version in the 08:00 page's last line. Expected: tonight's merges on top of this one.
2. **Quiet window.** No app merge between 09:30 and 12:00 IST if it can be helped: each one restarts staging in the middle of the walk. The Lead watches the queue; if a merge lands anyway, wait for the green deploy run, then go on from the same step.
3. **Recording mode** stays off for the set-up. The set-up is not the film.

## The script, in order
| Step | Do | Pass when | If not |
|---|---|---|---|
| 1 | Staging sign-up page: firm Maple & Harbour, the Owner, the `+owner` address | "Check your email" shows; note the time | Stop after 3 tries |
| **2** | **Open Maple's mailbox (spam too)** | **The email is there within 5 minutes; note time, sender, SPF and DKIM** | **Stop the walk. Keep SES's send count and the time. The Lead starts a diagnosis lane. No deploy** |
| 3 | Confirm, set up the authenticator, sign in | The Owner lands on Home | Stop after 3 tries |
| 4 | Team, Invite people: 3 staff, roles from the product's list | 3 invites sent; the first email arrives within 5 minutes | Go on with 5b and 5c as the Owner; report the time |
| 5 | For each invite: open the email, set the password and authenticator | Each person signs in | As step 4 |
| 5a | As the Owner: save Maple's business address with its province on Plan and billing, **before** the card | Saved | Without it the first invoice carries no tax line (GJ2 step 4) |
| 5b | As the Owner: free trial, a plan, Stripe checkout with Stripe's published test card | The address holds `cs_test_`; the plan shows Active, the first invoice Paid | Type nothing on an address without `cs_test_`; go on with 5c |
| 5c | As the Owner: connect Google Calendar and Gmail in Maple's own settings; switch on test-mode client card payments if asked | Both show Connected | Note the words on the screen; Google's own consent page is the founder's if it asks for his sign-in |
| 5d | QA-1340 look, 2 minutes: sign out on staging, open `/` and `/cases`; then the same in a fresh private window | No case, no list of cases and no stand-in person shows in either. Turns lines 1 and 3 green | Keep a screenshot; the Lead treats it as a Major |
| 6 | Who's who: role and address label for each person, no secret | The desk's walk note cites each step's screen | |

**What it proves:** film check lines 15, 19, 27 and 28 (11 of 30 becomes 15, by FILM1-RECOUNT). Lines 5, 7, 20, 24, 25 and 26 each need one more step afterwards: https://github.com/expat-ready/xpatready/pull/7801 merged (the scenes and Gmail runs), then each run started by hand.

**No case is opened on this walk.** Staging has no program a case can open on yet (the five released ones only assess a person). None of steps 1 to 6 needs one. If a screen offers "Open a case", leave it. The fix is SE-5b.

**TEAM-INVITE-MAIL-PROOF is not done**, so step 4 is also the first real proof of an invite email. A failure there does not stop the walk.

## What merged today that changes a screen on this walk
| PR | On screen |
|---|---|
| https://github.com/expat-ready/xpatready/pull/7678 | A "Show password" button on sign-up, sign-in and set-password |
| https://github.com/expat-ready/xpatready/pull/7631 | New shell colours and sizes on every signed-in page |
| https://github.com/expat-ready/xpatready/pull/7715 | Our own console's firm lists hide the seeded check-only firms, once the staging reset has marked them. Maple is not one of them |

Not on this walk: #7634 (case header), #7679 (Open a case panel), #7627 (a missing client address).
**May merge before 10:00 and would change it:** UI-2 (menu look, #7677) and UI-1b (page trail, #7785) move the menu and the top of each page; UI-10 (#7779) changes settings, which step 5c uses. The steps stay the same.
