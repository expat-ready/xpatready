# The 3-minute demo script (DEMO-SCRIPT, CR-837; R1.80 "Demo cut")

Written 12 Dec from the investor-ready audit's 3-minute script (`design/investor-ready-audit-2026-12-07.md` §4) and the
demo-cut rows (`design/post-110-plan.md` §1.1), on main 145bf8b43a. Rehearsal Sat 12 Dec evening (DEMO-REHEARSAL), video
Sun 13 Dec, fallback Mon 14 Dec (P-990). PL-6 and DEMO-REHEARSAL read this page and add no scene.

**The copy.** A golden copy after PL-2's one-command reset (`bash studio/tools/demo-golden.sh <port>`: the finished
story, IR-2c's front office, IR-2d's documents and fee receipts), with IR-1's recording mode on, live AI off, US$0, at
1440 × 900. Staging after its Sample reset once L-PIPE11 merges (P-951). Every name and value on screen is Sample.

**AI in this demo (P-989, P-990 D2).** The build has no AI workers. The three built assists (field mapping C3.x,
document reading C6.5, form review C7.5) are shown only as recorded runs replayed at US$0, each with a person deciding;
scene 9 shows document reading and form review on the case (field mapping is on the Pathway Configurator side, not filmed). The AI-worker layer (the Set-up co-pilot first) is told once, in scene 12, labelled
**Concept: not built** — the only scene with no Works row behind it.

**Rule for every scene.** "Backed by" names capabilities that are **Works** in `qa/CAPABILITIES.md` on main; "Journey"
names the walk, pack or browser check that proves the scene (paths from `prototype/studio/`). Check it:
`tsx studio/tests/check_demo_script.ts` from `prototype/` (exit 0; it also runs its mutations). No immigration value (program, fee, threshold) is spoken:
fees are said as "worked out and cited", never as a number (AGENTS rule 4). Legal points are the app's own,
marked as it marks them: the retainer's 26 items are the regulator's Code s. 24(3) as the retainer screen cites them,
**Unconfirmed: no counsel**; the conflict check is our product rule (the Code names no check step), so scene 3 never says
the regulator requires it.

## Scenes

Re-worded by Lead 9, 12 Dec 15:3x IST, from DEMO-REHEARSAL (#6602, qa: 7/12 scenes passed, about 1:53): scenes 5 and 8-11 now say only what the golden copy shows (QA-1080 to QA-1083; qa's recommendations taken). qa re-walks the five scenes before filming.

| # | Time | Scene | URL on the golden copy | What to click | What the viewer sees | Words (voice-over) | Backed by | Journey |
|---|---|---|---|---|---|---|---|---|
| 1 | 0:00-0:15 | The problem, the front door | `/` then `/pricing` | Open `/`; click Pricing | The public front door, then the pricing page with its plans and "Start free trial" | "A Canadian immigration firm re-types the same family's facts into a dozen government forms. One typo, and the work starts again. ExpatReady runs the whole firm, and asks each fact once." | R1.89 | tests/journeys/j_89.ts, tests/check_ir12_front_door_browser.ts |
| 2 | 0:15-0:30 | A firm signs up and gets ready | `/sign-up` then `/home` | Start free trial; fill the form; open Home | Sign-up with no card, then Home with "Get your firm ready" and its items | "A firm starts in two minutes, no card. Home tells it what to do next to be ready." | R1.90, R1.20 | tests/journeys/j_90.ts, tests/check_ir4_firm_ready_browser.ts |
| 3 | 0:30-0:50 | A lead becomes a prospect | `/front-office/pipeline` then `/front-office/prospects/:id` | Open the pipeline; open a prospect card; open its conflict check and identity check | The board with values in four stages and totals; the prospect with "No conflict" and the identity check recorded | "Enquiries land on the pipeline. Before taking anyone on, the firm records a conflict check and an identity check, and who did them." | R1.30, R1.31, R1.108, R1.110 | tests/journeys/j_30.ts, tests/journeys/j_108.ts |
| 4 | 0:50-1:05 | Retainer out | `/front-office/retainers/:id` | Open the prospect's retainer; show the regulator's items ticked; click Send | The retainer built from the firm's template, its 26 regulator items checked, the version sent | "The retainer is built from the firm's own template and checked against the 26 items the regulator's Code lists for a retainer. One click sends it." | R1.53 | tests/journeys/j_53.ts |
| 5 | 1:05-1:20 | The client signs | the prospect's page (Signed status) | Open the won prospect; show its "Signed" status and when | The prospect marked "Signed" by the client's link (QA-1082: a local copy cannot sign or pay, so the fallback is filmed) | "The client signs through one link, branded as the firm, and the firm sees it at once." | R1.54, R1.55 | tests/journeys/j_54.ts |
| 6 | 1:20-1:35 | The case opens itself | `/cases/:id` (the family case) | Open the won client's case | The case page: a family of four, the representative, the release it is pinned to | "Won, the client becomes a case with the family on it, pinned to the exact rules version it was opened on." | R1.72 | tests/journeys/j_72.ts |
| 7 | 1:35-1:50 | Asked once | the case's Own links and privacy, then `/link` (the family member's questions) | Signed in, on the case (its client hand-off is words only, QA-1302): Own links and privacy › Send… for an adult of the family; open their emailed link; Send me a code, enter it; open one part (FILM-SCENE7-HANDOFF, QA-1361) | "Your questions": one part at a time, "Why we ask" beside a question, its saved state | "The family answers once, on their phone. Every question is there because a form needs it." | R1.101, C6.2 | acceptance/C6.2-application-type.test.ts |
| 8 | 1:50-2:05 | Forms fill themselves | `/cases/:id#forms` | Open Forms; open one applicant's form; show the fee lines | Each applicant's IRCC forms filled from the same answers; fee lines with their cited source; after the move to Release 7, the forms marked out of date (QA-1081) | "Those answers fill every IRCC form for every person, with fees worked out and cited. When the rules change, the case says which forms to refresh." | R1.80, C7.1, C6.12 | acceptance/C7.1-application-type.test.ts |
| 9 | 2:05-2:25 | A person decides: the guardrail | the Submission section | Scroll to Submission; show "Prepared by · Reviewed by: Case officer · Representative" | Who prepared and who reviewed each filing, by role (QA-1080: the golden copy has no Confirm & use and no saved AI review, so that is not filmed) | "A person decides, and the record shows who prepared and who reviewed. No model is called in this demo." | R1.99, C7.10 | acceptance/C7.10-screen.test.ts |
| 10 | 2:25-2:40 | Readiness, then submitted | `/cases/:id#review` then the Submission section | Show the readiness figure and the filing waiting for the representative; scroll to a recorded submission | "Not ready · 77%" with the filing waiting for the representative (QA-1081); then a submission recorded read-only with its receipt | "Readiness is measured, not guessed: this filing waits for the licensed representative. A filed application is recorded read-only with its receipt; nothing changes after submission without a trace." | R1.82, C8.3, R1.77, C8.2 | acceptance/C8.3.test.ts, tests/journeys/j_77.ts, tests/check_ir2d_finished_story_browser.ts |
| 11 | 2:40-2:52 | Trust | `/trust` then `/platform/trust` | Open the public Trust page; then My account › Trust; click Verify now | The Trust cards with their status badges as shown; the audit chain verified (QA-1083) | "Every step is on an audit chain nobody can edit: Verify checks it, live. The Trust page shows where each protection stands." | R1.97, R1.3 | tests/journeys/j_97.ts, tests/check_ir8_trust_browser.ts |
| 12 | 2:52-3:00 | Next: AI workers (Concept: not built) | a title card (no app screen) | None | A card labelled "Concept: not built": the Set-up co-pilot drafting a pathway for a person to approve | "Next, AI workers do the set-up and the chasing, inside the same guardrails: a person still approves every step." | Concept | none |

## If a scene fails on the day

* **Scene 2 (sign-up):** show `/home` on the Sample firm with "Get your firm ready" and say "a firm starts with no card".
* **Scene 5 (sign and pay):** cut to the prospect's "Signed" status (R1.55, `tests/journeys/j_54.ts`) and say "the client
  signs by link" (the audit's fallback).
* **Scene 7 (client link):** show the case's Agent view (C6.3) with the family's answers instead.
* **Scene 9 (replayed review):** whether the finished story's family case shows a replayed AI review is not known on this
  commit; DEMO-REHEARSAL confirms. If it does not, show the Rules findings only and keep the words "a person decides".
* **Any other scene:** re-run `demo-golden.sh` (a few minutes) and restart from scene 1; never film an error page.

**Do not film:** demo chrome (IR-1's recording mode hides it), any "Stand-in" chip, the case page below Submission, a
screen that says "not built here".
