# qa explore — film-path first impression (15 Dec 2026)

For the tech lead (Lead 3). Read-only charter: what a paying firm owner sees the first time, on the six areas the investor film shows. US$0: no model call, no paid service.

**Run.** main 27c9d4dad0 · own isolated copy `qa_film` on :4473 (never :4400), reset with `tools/demo-golden.sh 4473` → **PASS** (5 pipeline stages valued, 3 of 4 filings submitted, no form copy out of date, no residue names). Restarted on the same database with the demo's own sign-in settings from `start.sh` (`PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local PLATFORM_SAMPLE_SEED=on`); without them firm staff and our staff cannot sign in at all (403 LOCAL_SIGN_IN_OFF) — `isolated.sh` does not set them, unlike `start.sh` (note for the Lead, not a product finding). Recording mode on (IR-1), as the film is shot. Widths 1440 and 390 px; about 115 screens; copy stopped at the end (database and files removed).

**Verdict.** The journey runs end to end; the product reads unfinished in many small places. **1 Major (QA-1302), 14 Minor (QA-1300 to QA-1315 but 1302 and the withdrawn QA-1311), all tagged film-path.** No Blocker, no Critical.

## 1. What was walked

| Area | As | Screens (1440 + 390) | First impression |
|---|---|---|---|
| Sign-in | nobody; then the firm card; then our console card | /sign-in, /account, /system | Two different sign-ins for the same firm (simulated picker vs firm card). Picker still says "Simulated" while recording (QA-1300); console card says "stand-in … until our staff's sign-in pages are built" (QA-1301) |
| Dashboard | the Owner, Elena Marchetti (Sample), signed in to the firm | /home, /tasks, /front-office/pipeline | Good: Get your firm ready 3 of 7, bookings, tasks. "on Firm" and an overdue High task (QA-1312); two time captions (QA-1310); 390 px menu rows (open QA-1128) |
| Case workspace | the Owner via Home › Cases; also the Case officer | /cases, /cases/<family>, …/review, /clients | Rich and correct (77% readiness, 3 submitted, next step obvious). The Owner loses the firm frame and becomes the Case officer (QA-1302); internal words (QA-1304, plus QA-435); case named "SAMPLE-VV-FAMILY-1" (QA-1305); "Client A" (QA-1114); duplicate client (QA-1307). Page is 17,900 px tall at 1440 |
| Client link | Case officer › Hand to Client A; Send… › demo inbox › /link › code › questions | questionnaire, /link (no token, code, before you start, part 1), /portal/sample-firm | Works: link, code, 27 of 27 parts. Firm never named, "Unconfirmed: no counsel", "prototype" (QA-1306); stand-in surname "EXAMPLEP" for Arjun Nair (same root as QA-1114, evidence added below); part titles (QA-405) |
| Settings | the Owner (firm); Platform Owner (Sample) (our console) | /platform/settings, firm-profile, team, branding, security, /settings/billing, /account; /system/firms, staff, countries, security, integrations, analytics | Firm hub clear but repeats itself (QA-1315), tab titles bare (QA-1314), billing shows an error before any click (QA-1308). Console: stand-ins, "(Sample)" plans, "SA-12-28" (QA-1309) |
| Pathway Configurator | Configuration author | /start, /content, /structure, /releases, /c/<visitor visa> (overview, forms, questionnaires), /release, /review, /library/forms, /library/fields, /ai, /activity | Called "Content" and "Immigration programs" on screen (QA-1303); cut card paths, "no page offers this yet", "SQR", "P-171", "sample loader" (QA-1313); every live combination "Needs you" (QA-447 W1); release numbers (QA-408) |

## 2. The Major

**QA-1302 — the Owner loses the firm on Cases.** Signed in to the firm, Home › Cases opens the case area under another frame ("ExpatReady · Cases": Cases, Clients, "Content →"), with no firm name, no Owner, no Sign out and no way back to Home or Settings except the browser's Back. The case area also sets the simulated person to the Case officer (`xr-actor` becomes `user-O`, `web/src/runtime/cases.tsx:80`), so the Owner's actions on the film would be shown as Jordan Reyes's. Rated Major because the film's case → settings step has no path on screen; the person mismatch is an audit point the Lead may rate higher outside the film. Screens: `hop-cases-1440.png`, `hop-case-1440.png`, `hop-case-390.png` (git-ignored; the check asserts the same facts but takes no screenshots).

## 3. Searched first, not logged again (already open)

QA-1114 (Client A vs the Sample name; seen again: "Hand to Client A", "Client A has answered every part", client page "Client A"; new evidence: Arjun Nair's family name answer is "EXAMPLEP") · QA-435 (values: cicc, law_society…, "Cicc", lifecycle note) · QA-405 (part titles: "Personal details: list", "Signature · US PR card", "Your parent 1") · QA-447 W1 (all five live combinations "Needs you") · QA-408 and QA-1116 (Release 7 vs release 2) · QA-330, QA-407, QA-813 (dates on one screen each; QA-1310 is the walk-wide set) · QA-1128 (firm menu rows at phone width: the drafted QA-1311 was withdrawn as its duplicate, found by the exact-head review). `qa/fast-follow/QA-82-310.md`: none of the 15 overlaps. Open qa PRs #7232, #6912, #7081 (and #7247, #7242, #7238): no overlapping row; numbers QA-1300..1315 are clear of all of them and of main (highest QA-1292 after they merged); QA-1311 stays unused.

## 4. Check

`prototype/studio/tests/qa/check_qa_film_path_1215.cjs` — 19 assertions over QA-1300, 1301, 1302, 1304, 1305, 1306, 1307, 1314 at 1440 and 390 px, recording on; **0 passed, 19 failed, twice** on qa_film. QA-1303, 1308–1310, 1312, 1313 and 1315 are screen words and layout, evidenced by the walk's text dumps; no assertion (cheaper to eyeball after a fix).

## 5. Not tested / limits

* Password + authenticator sign-in (the card the film shows while recording): the Sample password exists (`LOCAL_SAMPLE_PASSWORD`), but the authenticator set-up step was not walked; the walk signed in through the stand-in with recording off, then turned recording on.
* Headed walk: none (cloud copy, no display); every screen walked headless by Playwright as the persona, read as text and as screenshots.
* No axe or keyboard pass (first-impression charter only). No suite rerun, no coverage (records-only explore).
* Console errors seen but not logged (invisible on screen): every firm page asks GET /api/demo/status and gets 403 for firm staff.

## 6. Top 10 for the film (rows F-10 to F-12), most visible first

1. **QA-1302** (Major) — Owner loses the firm frame on Cases and acts as the Case officer.
2. **QA-1114** (open) — "Client A" instead of Priya Raman on the case and the client's pages (and "CLIENTA" / "EXAMPLEP" in answers).
3. **QA-1300** — sign-in page says "Simulated" while recording.
4. **QA-1306** — client link never names the firm; "Unconfirmed: no counsel" in front of the client.
5. **QA-1304** — "P-380 Q3", "US$0", "Paying is not built" on the case.
6. **QA-1305** — case named "SAMPLE-VV-FAMILY-1" / "98dcf35b" instead of C-2026-00001.
7. **QA-1308** — billing shows an error before any click; Home says billing done.
8. **QA-1303** — the Configurator called "Content" and "Immigration programs", linked from firm pages.
9. **QA-1307** — Tomas Novak twice on Clients on the golden copy.
10. **QA-1301** — console sign-in card's stand-in words while recording.

## 7. Questions for the Lead

1. Which sign-in does the film show: the simulated "Who are you today?" picker (then case pages show three "Sign in to your firm" cards inside Tasks, Decisions and Notes) or the firm card (then QA-1302)? The answer may raise QA-1300 or QA-1302.
2. Should `tools/isolated.sh` default the three sign-in settings as `start.sh` does, so a golden isolated copy matches the demo?

## 8. Suggestions

* demo-golden.sh's check could also assert one client per person and no overdue task (QA-1307, QA-1312) — *Needed for the proof* · *Scaffolding*.
* A recording-mode word list (Simulated, stand-in, prototype, Sample addresses, P-/SA-/QA- numbers, US$0) checked on the film's screens — *Needed for the proof* · *Scaffolding*.
