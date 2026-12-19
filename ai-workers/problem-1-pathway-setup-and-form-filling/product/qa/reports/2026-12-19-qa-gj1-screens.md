# qa journey GJ1-SCREENS: GJ1 Launch Canada through the screens, 19 Dec 2026

Row GJ-RESCORE-SCREENS (R1.80), the GJ1 lane. Cloud qa lane, branch `claude/qa-gj1-screens` from origin/main **02839e09e1**. Brief: Lead 21, `night/briefs/2026-12-19-6.md` (on `lead/2026-12-18-l21b`); source: `qa/reports/2026-12-19-qa-gj-rescore-a-1219.md` § GJ1; Lead 21's answer 1 on #7864. Isolated copies only (never :4400), live AI off, US$0, test files only, no app code.

**Verdict: GJ1 is not proven yet.** Every step GJ1 claims now runs through the screens in its checks, except for three things the Lead must rule on (Questions 1-3), and one step needs staging. Per Lead 21's answer 1, the pack's author, content reviewer and approver are simulated demo identities, which is a **precondition**. This report does not count GJ1 as proven.

**Status:** steps written, run and pushed. **Hold (Lead 21, 19 Dec):** no PR until the Lead's release message. Then: merge origin/main once, run the checks twice on fresh copies, get a fresh reviewer's verdict, push the PR body.

## GJ1 step by step (paths under `prototype/studio/`)

| Step GJ1 claims | Before (rescore-a) | Now | Evidence (check · step label) |
|---|---|---|---|
| Our staff set up (content staff) | Content publisher made by SQL | **screens**: the Owner signs in on the console's card › Staff › Invite new staff member, ticks Content publisher (Canada pre-set), Send invite; the invitee opens the emailed link, sets a password and second step; the role is read back by SELECT | `tests/journeys/j_120.ts` · J-120 C0 (4 lines) |
| Pack people (author, reviewer, approver) | `x-actor` demo identities | unchanged: **precondition** (Lead 21's answer 1) | `acceptance/lib/pack2.ts:16` |
| Author packs | lines and B-part change by API | **screens**: Demo › Starting points loads the configured checkpoint; Documents › Add a document › Save to draft (author) | `acceptance/C5.1.test.ts` · C5.1-B4a; `tests/check_sa1_country_browser.ts` · SA1 R |
| Second-person approval | submit, tick and approve by API | **screens**, as each person: Submit for review (author); Select all I can sign › Sign n (content reviewer); Approve and release (approver). Read back by SELECT (`review_signoff`, `config_release`) | C5.1-B5, B8, B9 (+ B5a, B9a: buttons open) |
| Publish (shared Release page) | POST `/pack/release` | **screens**: the approver presses "Release … as Release n" and reads "Release n published" | `acceptance/C5.2.test.ts` · "C5.2 pass (screen, GJ1 publish)"; SA1 R |
| Activate Canada | clicks by screens, release behind it by SQL, session injected | **screens**: the Owner signs in on the card; the release behind it is made on the Documents, Review and Release pages (no `pack_version` insert); keyboard-only Activate | SA1 S0, R, B3 |
| No firm before Canada is open | API POST `/public/signup` only | **screens**: while Canada is Draft, the public Sign up page is filled and submitted; it reads "Please check the form / This country is not open for sign-up."; no firm made (SELECT) | SA1 S1 |
| Our staff's two-step sign-in | local stand-in | **needs staging**: one of our staff signs in to the console with a real authenticator | none (staging) |

**Refusal probes stay as API, outside GJ1's evidence:** C5.1-B1 to B3, B6 and B7 (now labelled "API break-it"), C5.1 part A (P-248's rule probes; its passing API writes, among them a submit and approve and a shared release, are the state part B starts from: a precondition, and part B never picks part A's combinations), C5.2's refusals 1 to 5, and Support's direct 403 (moved out: it is `tests/check_sa1_country.ts` C4).

## Runs (19 Dec, fresh isolated copies, `PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`, live AI off)

| Check | Copy | Result | Exit |
|---|---|---|---|
| `tests/journeys/j_120.ts` | gj1x :4471 | 23/23 | 0 |
| `acceptance/C5.1.test.ts` (checkpoint) | gj1c :4472, fresh | 53/53 | 0 |
| `tests/runtime/setup_visitor_visa.ts` then `acceptance/C5.2.test.ts` | gj1d :4473, fresh | 15/15, 33/33 | 0 |
| `tests/check_sa1_country_browser.ts` | gj1s :4474, fresh; again saok :4472, fresh, after the R change | 20/20, 20/20 | 0, 0 |

The two required runs on fresh copies, on a main that holds tonight's layout PRs, come after the Lead's release message (hold above).

## Deliberate breaks (one per step group; temporary, never committed)

Each break aborts one write the screen sends (a temporary `BREAK=<path regex>` page route in the check's browser context, restored with `git checkout` afterwards). The check must fail.

| Step group | Break (aborted request) | Check | Result |
|---|---|---|---|
| Staff set-up | POST `/api/system/staff` (Send invite) | j_120 | FAIL, exit 1 (the invite never lands: C0 times out) |
| Author | POST `/api/combinations/:id/requirements` from the Documents tab | C5.1 | FAIL, exit 1: B4a, B5a, then stops |
| Approval | POST `/api/combinations/:id/signoff` from Sign | C5.1 | FAIL, exit 1: B8, B9 (51/53) |
| Publish | POST `/api/pack/release` from the Release page | C5.2 | FAIL, exit 1: the screen release and its two read-backs (30/33) |
| Activate | POST `/api/system/countries/CA/activate` | sa1 browser | FAIL, exit 1: B2 (words), B3 ×4 (15/20) |
| Sign-up refusal | POST `/api/public/signup` | sa1 browser | FAIL, exit 1: S1 only (19/20; the page reads "Not sent / Could not reach…") |

The first sa1 break run (both breaks together) also stopped in step R at the reviewer's "Select all I can sign", which neither break touches. R now waits until Submit for review is enabled, and checks the line and the submission. A miss prints a named FAIL with the button's reason instead of a timeout. After that change: a clean run 20/20, and each break fails only its own step (rows above). The two runs on fresh copies after the merge will show whether R is stable.

## Fresh review (an independent agent, read only)

* On d97164948f: **Request changes**, one Major and seven Minor findings. The Major: SA1 R never read back combination B's own release or sign-offs. All eight were fixed in de8b242d37. C5.1 (53/53) and sa1 (20/20) then passed again on fresh copies.
* On de8b242d37: **Approve**, with one new Minor (an empty D would crash part B's uuid comparison). It is fixed in the next commit (a guard in one SQL read, no step changed).
* A reviewer's Approve on the full head after the merge is still owed (Done when).

## Questions for the tech lead

1. **Canada back to Draft has no screen.** The migration leaves Canada Active (`prisma/migrations/20261211053000_shared__sa1_country/migration.sql:74`), and `api/src/platform/countries/service.ts` only goes Draft → Active. So "while Canada is Draft" (S1, B2) needs `update plat_country set status='DRAFT'` (check `:54`, `:200`, back to Active `:229` in the `finally`). P-1100 bars raw SQL in set-up. Is this reset an allowed precondition (the world before launch), or does GJ1 need a fresh database that starts Draft, or a staging country that has never been activated?
2. **j_120's two catalogue entries are made by API** (POST `/api/system/templates`, `j_120.ts` setup; the concept's Q3: no create screen in Release 1). This is a direct API write in set-up. Is it a precondition for GJ1's staff step, or must templates be left out of GJ1?
3. **C5.2's set-up before the release is API** (requirements, source answers, submit, sign-offs: the refusal pack). Only its last step (Release) is a screen now, as the brief asked. GJ1's full screens path is C5.1 part B plus SA1 R. Is C5.2 still counted in GJ1's evidence, or only as a refusal pack?
4. The configured checkpoint (loaded through Demo › Starting points) brings its own reviewed releases (`api/src/demo.ts:246`, "imported reviewed release"). Activation needs any published release. SA1 R checks that the newest one is the approver's screen release, not an imported one. Is a Demo load acceptable as the starting data, or must GJ1 start from "Nothing set up"?

## Needs staging (not claimed)

* Our staff's real two-step sign-in to the console (Cognito, authenticator).
* A firm's real sign-up while Canada is Active (Maple steps 1-2; rescore-a).

## Suggestions

* *Later · Capability:* a console screen to suspend a country, or to return one to Draft before its first firm (SA1-D1, Suspended). It would let GJ1 run without SQL.
* *Later · Scaffolding:* a shared `studioRelease(walker, combination)` helper for the author › reviewer › approver clicks (C5.1 B and SA1 R repeat them).
