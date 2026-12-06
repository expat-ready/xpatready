# qa capability R1.117: our staff administration (re-score after PF-117 part 3)

Run: cloud qa for Lead 39 · main `2d653ea7e` (merge of [#5379](https://github.com/expat-ready/xpatready/pull/5379), PF-117 part 3: Staff page, accept-invite page, the firm's account manager) · isolated copies only (`AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`, each started and stopped in the same command; never :4400) · live AI off, no model call, US$0. All parts merged (parts 1 [#4951](https://github.com/expat-ready/xpatready/pull/4951), 2 [#5260](https://github.com/expat-ready/xpatready/pull/5260), 3 [#5379](https://github.com/expat-ready/xpatready/pull/5379)), so the row is scored (P-606).

## Verdict: Works (4 of 4 clauses confirmed)

| Clause | Result | Evidence |
|---|---|---|
| 1 An invite outside the company domains is refused | confirmed | walk W1 (Staff page, a gmail address: refused in words naming it, no person, no mail; an expatready.com address: Invited, one mail); probe: gmail, `expatready.com.evil.io`, `evil-expatready.com`, `sub.expatready.com` each 422 `EMAIL_DOMAIN_NOT_APPROVED` naming the email, no row; `ExpatReady.COM` in capitals accepted; the same invite twice at once: one 201, one 4xx, one person |
| 2 Deactivation destroys sign-in factors and hands the firms to another account manager | confirmed | walk W3 (an Admin who manages a firm is deactivated with a reason: their open console asks them to sign in again and the sign-in is refused in words; password and second step gone; "Hand over their firms" lists the firm; "Move all 1 firm" hands it to another Admin; Firms shows the new account manager); probe: credential row gone, status DEACTIVATED, sign-in 4xx; deactivate twice 409; the Owner deactivating themselves refused |
| 3 Reset two-step forces a new set-up | confirmed | walk W4 (the Owner resets the invitee's two-step: their open console ends at once, says why, and the next sign-in asks for the second step again); probe: no reason → 4xx, `verified` missing → 400 "Verify who they are first", then 200 and no second step on record |
| 4 All audited | confirmed | walk W5 (REFUSED: the gmail invite, the deactivated sign-in; ALLOWED: invite, accept, deactivate, handover, reset; the firm's own account-manager line); probe: deactivation, refused sign-in and reset each wrote their lines (the reset ALLOWED once, with its reason) |

**QA-887 role path (a role change or deactivation never answers 500):** confirmed. The suite's QA-887 checks are green both rounds. In the probe, a role ended on a grant dated 5 s ahead (clock skew) answered 200, ended no earlier than it began. Two role changes sent at once: neither answered 500, and no role had two open grants. Deactivating someone with a future-dated grant answered 200. An unknown role, a non-list or a malformed id gave 4xx or 404. Support changing roles, inviting, reactivating or resetting gave 403.

## Walk (like a person, then headless)
* **Headed** (Chromium under a virtual display, `HEADED=1 xvfb-run`, isolated copy `qa117h`): `tests/journeys/j_117.ts` **15/15**, no page errors. The built-in browser pane is a desktop-app tool and does not exist in a cloud container, so the headed walk ran under Xvfb.
* **Headless, twice on fresh copies** (`qa117w1`, `qa117w2`): j_117 **15/15** and **15/15**.
* **On GitHub's runners, main's head:** walks [47638906486](https://github.com/expat-ready/xpatready/actions/runs/47638906486) job 146048576090 `walk j_117` success; item-proof [47638906538](https://github.com/expat-ready/xpatready/actions/runs/47638906538) `prove (R1.117)` success.
* Screenshots (decision points: W1 Staff list after the invite, W3 the handover prompt, W6 Firms with the new account manager) were looked at in this round; PNGs under `qa/` are git-ignored, so the kept record is the GitHub walk's artifact `walk-j_117-2d653ea7…` (video, trace, one shot per step) on run 47638906486.
* The walk ends at the next capability's first step (W6: the new staff member opens Firms from the menu): PASS.

## Suites on `2d653ea7e` (local, PostgreSQL 16, each on fresh databases or a fresh isolated copy, twice)
| Suite | Round 1 | Round 2 |
|---|---|---|
| `check_pf117_deactivate_handover.ts` (part 2; QA-887's checks) | 34/0 | 34/0 |
| `check_pf117_staff_browser.ts` (#5379, new) | 61/61 | 61/61 |
| `tests/journeys/j_117.ts` (#5379, new) | 15/15 | 15/15 (+ headed 15/15) |
| `check_pf117_invites.ts` (part 1) | 38/0 | n/a (one round, unchanged by #5379) |
| `tests/qa/qa_r117_api_probe.ts` (this round, new) | 35/35 | 35/35 |
| `tests/qa/qa_r117_qa875.ts` (QA-875's check) | 2/2 (was 0/2) | n/a |

All green. Not run this round: c8 coverage and `graph.mjs` (a capability round on one item; they belong to the after-merge rounds).

## Data underneath
Invites store only a token hash (part 1's suite). After deactivation, `plat_system_staff.status = DEACTIVATED` and no `plat_system_staff_credential` row. The role grants stay on record, by design: sign-in is refused on status, and reactivation is a new hire. After a reset, `second_step_set_at` is null. Audit `target` holds the route's path parameters, so each line names the staff id.

## Bugs
None new. Closed after retest: **QA-875** (the invite link now opens our console's "Set up your staff account" page; its check is 2/2) and **QA-887** (the role path never answers 500; the suite and probe evidence are above). Both rows moved to `qa/BUGS-CLOSED.md`.

## Questions for the tech lead
1. The API accepts an invite with no roles (201) and a role change to no roles (200); the Staff page asks for at least one role. This matches PF-4s DW3 ("a staff member with no role holds no key"), so I did not log it. Should the API refuse an invite with no roles, in words, as the page does?

## Suggestions
* "Move all 1 firm" on the handover button: say "Move the firm" for one firm (UX wording; *Later*, *Capability*).
* The `demo-update` push run on main's head ended in failure ([47638906487](https://github.com/expat-ready/xpatready/actions/runs/47638906487)). It is outside R1.117 and did not hold this verdict; worth a look by whoever owns the demo (*Needed for the proof*, *Scaffolding*).

## Could not test
* The real Cognito pool's fresh enrolment after a reset (R1.5's; the stand-in's second step is what j_117 W4 proves).
* Read-only main path on the shared demo :4400: there is no demo in a cloud container.
