# qa journey GJ9-SCREENS: change and recovery, through the screens (R1.80), 19 Dec 2026

Cloud qa lane, branch `claude/qa-gj9-screens` from origin/main **02839e09e1**. Brief: `product/night/briefs/2026-12-19-11.md` (on `lead/2026-12-18-l21b`), from the strict check `qa/reports/2026-12-19-qa-gj-rescore-b-1219.md` (section GJ9) and Lead 21's rulings on https://github.com/expat-ready/xpatready/pull/7870.
Duplicate check (08:40 IST): no open PR and no `claude/*` branch builds a GJ9 walk.

Status: **held** until Lead 21's release message. The two runs the row counts happen again on a main that holds the layout PRs (after the 20:00 IST cut); the reviewer's Approve and CI come with the PR.

## Verdict

**GJ9 proven through the screens except:** payment (needs staging), the on-screen lock-out of a removed person (needs staging), and the upload's role set-up (j_64; the GJ5 row fixes it). No step has no screen.

| Part | GJ9 step | Through the screens? | Evidence (check labels) |
|---|---|---|---|
| A | Rule update published (Submit, expert signs, Approve and release on Review and release) | **yes** | A1-A4 |
| A | Open case stays on its release; the officer moves it with "Move this case" | **yes** | A5, A6 |
| B | Signing: emailed link, code from the inbox, consent | **yes** | B1-B3 |
| B | Interrupted signing resumes (tab closed after consent, reopened from the email, signed) | **yes** | B4 |
| B | Used link gives its ended state (same browser, and a forwarded copy in a fresh one) | **yes** | B5 |
| C | Payment recorded once (Pay twice; Back and pay again) | **needs staging** | C0: on a copy, Getting paid › Connect with Stripe answers "Card payments are not set up on this server yet. Nothing was changed."; no demo load makes an account. Not faked. |
| D | Staff removed: the next click refused | **yes (locally)** | D1-D3: the session is refused (401) at the next click |
| D | ...and the case is never read again | **with their session: yes; on screen: needs staging** | D4; on a local copy the page falls back to the Studio's simulated person (Known gap Q2, Local only by IJ-3) and shows the case |
| E | Audit chain verifies on lines this walk made; Export CSV downloads and matches | **yes** | E1-E4 (a firm made through the sign-up screen: Verify answers "sample" for the Sample firms) |
| E | A forged line is found | **yes** | E5: the named attacker `tests/lib/audit-attacker.ts`, the only write outside the product |
| — | Upload resumes after a dropped connection | proven except the upload's set-up | `j_64.ts` (not in this check) |

## The check

`prototype/studio/tests/qa/check_qa_gj9_change_recovery_screens.ts` (new) and `prototype/studio/tests/lib/audit-attacker.ts` (new). No SQL write, no direct API write, no triggers-off SQL except the attacker; reads are single SELECTs in a read-only session (`read()` refuses anything else). Start: Demo › Load the configured checkpoint, pressed on screen; demo identities sign in on the sign-in card's local stand-in.
Choice said: part D removes the Sample firm's Case Officer (a demo identity), because the Sample plan has no free seat (4 of 4) and changing the plan is not this journey.

## Runs (fresh isolated copies, live AI off, US$0, never :4400)

| Run | Main | Result |
|---|---|---|
| 1 | 02839e09e1 | 26/26, exit 0 |
| 2 (head a16027d7c4) | 02839e09e1 | 26/26, exit 0 |
| Breaks (one per step group, in one run; server patches applied locally, never committed, then reverted) | 02839e09e1 | 18/25, exit 1: A (Move refused) fails A6; B (Sign delivers no signature) fails B4, B5 ×2; D (a deactivated session still authenticates) fails D3, D4; E (chain judge never finds a mismatch) fails E5. C: no break (claims nothing). |

Command: `zsh studio/tools/isolated.sh qa_gj9 4471 start --ttl 60 PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local AI_LIVE=off && trap 'zsh studio/tools/isolated.sh qa_gj9 4471 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_gj9_change_recovery_screens.ts qa_gj9 4471` (from `prototype/`).

## Bugs

* **(QA number given when the PR opens) · UX · Minor · R1.5 / GJ9 staff removed · owning lane: screens.** A person who has been deactivated is not told so at their next click.
  Steps (local copy): the Case Officer signs in on the sign-in card and opens the case from Cases; in another browser the Owner deactivates them on Team › their panel; the officer clicks the case's Documents tab.
  Expected: the page says their access has ended or that they are signed out, with a way to sign in again.
  Actual: their requests are refused (401 on `/api/platform/me`, the session is never sent again), but the case page stays as it was with their name in the header and no words; their next navigation (the Cases link) shows the Studio's simulated person instead (local only, Known gap Q2).
  Evidence: check D3/D4 and the run's `var/qa-gj9/D4-after-reload.png`; found on 02839e09e1. Lead 21's ruling (19 Dec, on a16027d7c4): a Minor UX bug for the screens lane; no app change in this row.

## Needs staging (not claimed)

* Payment: the client presses Pay twice, and Back then Pay again; one payment recorded (Stripe Connect onboarding and a test card).
* Staff removed: "the case cannot be read again" on screen, and the refused sign-in on a real pool (Cognito).
* Already listed by the strict check: the real e-sign page, real mail of the link and code, the daily audit export to S3 Object Lock.

## Questions for the Lead

None open. Part D's question was answered by Lead 21: the claim stays as written, and the missing words are the UX bug above.

## Suggestions

* *Later, Scaffolding:* a demo load that lends one seat (or a larger Sample plan) would let a walk invite a new person instead of removing a demo identity.
