# qa findings closed by evidence on 13 Dec 2026, sweep A (moved word for word from `qa/BUGS.md`, AGENTS.md rule 8)

Closed by the close-by-evidence sweep A (rows QA-1 to QA-699 Open on origin/main e57e8e959), **closed by evidence, provisional until qa confirms**. Each section gives the proof, then the row as it stood in `qa/BUGS.md`. Report: `qa/reports/2026-12-13-close-by-evidence-sweep-a.md`.

## QA-507 — closed by evidence (superseded), 13 Dec 2026, provisional until qa confirms

Proof: #3377 (runtime: R1.10 — QA-507: an unknown charset or Content-Encoding answers 415 in words), merged 24 Nov; api/src/main.ts:213 maps the parser's 415s; walked on main e57e8e959: tests/qa/check_qa507_body_charset.ts 4/4 (B1 415 BODY_CHARSET, B2 415 BODY_ENCODING) on an isolated copy.

Row as it stood in `qa/BUGS.md`:

| QA-507 | Bug · Minor (qa after-merge, 18 Nov) | PF-0bp (#2087, "body-parser errors are problem answers, never 500") · STANDARDS §6 · R1.10 gap | main 39c1203cd · re-seen main b6daec801 21 Nov (qa R1.10: 2/4, B1 B2 still 500) | **A JSON body with an unknown charset or Content-Encoding answers 500:** `POST /api/platform/session/local` with `content-type: application/json; charset=klingon`, or with `content-encoding: zstd-nope`, gets 500 "Something went wrong on the server…". Expected: a 4xx problem answer in words (the parser's own 415). Cause: `ProblemErrors` in `api/src/main.ts` maps only the parser's 400 `entity.*` errors and 413; `charset.unsupported` and `encoding.unsupported` (415) fall through to the generic 500 and the error log. Broken JSON correctly answers 400 BODY_NOT_JSON. Check: `tests/qa/check_qa507_body_charset.ts` 2/4 twice (B1, B2 fail; B3 control and B4 pass). Evidence: `reports/2026-11-18-after-merge.md` | runtime | Open |

## QA-644 — closed by evidence (superseded), 13 Dec 2026, provisional until qa confirms

Proof: #2885 (runtime: R1.24 — QA-644: staging is a reserved web address, migration 20261122033000_qa644_reserve_staging), merged 22 Nov; on main api/src/platform/web-address/rules.ts:16 RESERVED_ADDRESSES ends "staging".

Row as it stood in `qa/BUGS.md`:

| QA-644 | Gap · Minor (ready qa lane, cloud halves, 21 Nov; reader; number self-assigned) | R1.24 · PF-25, PF-8b breaker m5 | main b04f84f1e | **`staging` is not a reserved address** (`rules.ts:11`), so a firm could take the label staging serves under. Breaker follow-up m5, no row owns it. | runtime | Open |

## QA-645 — closed by evidence (superseded), 13 Dec 2026, provisional until qa confirms

Proof: #2911 (runtime: QA-645 — deploy-synth also runs on every push to main), merged 22 Nov; on main .github/workflows/deploy-synth.yml header: "every push to main, with no path filter, so main's head always has its own run … (QA-645, P-339)".

Row as it stood in `qa/BUGS.md`:

| QA-645 | Gap · Minor (ready qa lane, cloud halves, 21 Nov; number self-assigned) | P-339 · deploy-synth | main b04f84f1e | **`deploy-synth.yml` runs only on pull requests** (no push to main, no merge_group; skipped on merge-queue branches): no cloud line can have a run on main's head, and a merge combination can break the synth unseen. Last green 44887503333 on #2748's head. | tech lead (CI) | Open |

## QA-602 — closed by evidence (superseded), 13 Dec 2026, provisional until qa confirms

Proof: #5684 (runtime: SES-SENDER (R1.1) — the SES-verified sender wired, PLATFORM_SES_SENDER), merged 9 Dec; on main api/src/platform/messages/send/channels.ts:21 passes config.ses.sender to sesEmail, and api/src/platform/config/settings.ts:68 requires PLATFORM_SES_SENDER outside local.

Row as it stood in `qa/BUGS.md`:

| QA-602 | Gap · Minor (qa, capability R1.48, 20 Nov; raised by the fresh Opus reader, confirmed by qa; cross-row, not counted against R1.48: its clause runs on test events) | R1.48 · PF-19b part 2 · PF-8b ("an SES identity for the sending domain") · PF-24 | main 1ee04f2b4 | **In test or production the app gives SES no verified sender, so every email send throws.** `api/src/platform/messages/send/channels.ts:20` `emailAdapter` builds `sesEmail({ region, files, tokens, publicBase })` with no `sender`; `channels/email/ses.ts:42` throws "no verified sender is set" on every send. Combined with QA-601, those rows then wait QUEUED for ever. PF-8b creates the SES identity but no row wires its address into the app's configuration. Expected: the verified sender read from the configuration loader (PF-24) and passed to the adapter; start-up refuses a test or production environment without one. | platform (PF-19b's or PF-8b's lane; the tech lead assigns) | Open · **20 Nov (qa, R1.48 on main f0b4fb03c): the effect changed after #2521.** A deployed send with no verified sender now ends FAILED "send failed" after 5 tries, instead of waiting QUEUED for ever. The cause (no SES identity wired) is unchanged. |

## QA-80 — closed by evidence (superseded), 13 Dec 2026, provisional until qa confirms

Proof: #5163 (screens: BK-384 — ExpatReady with the area's name in the header and tab), merged 5 Dec; on main web/src/components/frame.tsx:22 APP_NAME = "ExpatReady", tabName gives "<page> · ExpatReady · <area>"; "Product Studio" is in no web/src file (git grep); tests/check_bk384_names_browser.ts N1/N2 cite QA-80.

Row as it stood in `qa/BUGS.md`:

| QA-80 | UX · Minor | shell, every page | f7cb40d9 | Retest deda0e6b: page titles "<page> · Product Studio", one name per person, header fits at 1024, AI work page heading. Still "Product Studio" alone on Review and release (`/release`, screens) and the five case pages (runtime) … | screens, runtime | Open |

## QA-390 — closed by evidence (superseded), 13 Dec 2026, provisional until qa confirms

Proof: the same tab name as QA-80 (closed here too): "Product Studio" tab name removed by #5163 (BK-384), merged 5 Dec; on main no web/src file names "Product Studio"; every case page's tab is "<page> · ExpatReady · Cases" (frame.tsx tabName).

Row as it stood in `qa/BUGS.md`:

| QA-390 | UX · Minor (qa walk BK-1 (bake baseline), main 8fc65d0b9, 10 Nov ~23:30 IST) | C6.1, C6.2, C8.3 · QA-80 (the browser tab names the page) | main 8fc65d0b9 | **Every case-area page names the browser tab "Product Studio"** (or the last Studio page's "Immigration programs · Product Studio"): the case page, the representative's review and the client's own questionnaire, at 400, 1024 and 1440 px. A client with two tabs open, or a firm with ten cases, cannot tell them apart, and the client sees an internal tool's name | screens: tech lead assigns | Open |

## QA-441 — closed by evidence (superseded), 13 Dec 2026, provisional until qa confirms

Proof: #1659 (screens: C6.2 — QA-441: Save and continue goes to the next part not done), merged 12 Nov; check tests/check_qa441_next_not_done_browser.cjs on main.

Row as it stood in `qa/BUGS.md`:

| QA-441 | UX · Minor (qa explore, A25 sweep; main 3ea36a0d3) | C6.2 · EXPERIENCE (efficiency) | main 3ea36a0d3 | **Screen: client questionnaire, second pass.** With 57 of 62 parts done, "Continue where you left off" opens the first unfinished part, but each "Save and continue" then moves to the next part in order, done or not: the client pages through ~50 answered parts to reach the other 4. Simplest fix: Save and continue goes to the next part that is not done, then to the task list. Value high · cost S. Evidence: `shots/33`; the filler's log in the report §2 | screens | Open |

## QA-430 — closed by evidence (superseded), 13 Dec 2026, provisional until qa confirms

Proof: #5585 (runtime: IR-5 — person rows under People and filings), merged 7 Dec; on main web/src/runtime/filing-changes.tsx:112 "a person's own filing … once recorded, its own date and number" (QA-430); check tests/check_ir5_person_rows_browser.cjs.

Row as it stood in `qa/BUGS.md`:

| QA-430 | Bug · Minor (qa explore, A25 sweep; main 3ea36a0d3) | C8.2 · EXPERIENCE (true words) | main 3ea36a0d3 | **Screen: case page › People and filings, after Record the submission.** All three rows read "Recorded as submitted to IRCC on 2026-11-12 (W123456781)": the principal's number. The API holds W123456782 for the spouse and W123456783 for the child (`/runtime/cases/<id>/prepare`). Simplest fix: each row shows its own filing's number. Value medium · cost S. Evidence: `shots/71` | screens | Open |

## QA-240 — closed by evidence (superseded), 13 Dec 2026, provisional until qa confirms

Proof: #5919 (runtime: PL-19 — one count of what blocks release … and a next step a person can take), merged 8 Dec; on main engine/setup-checklist.ts:226 (QA-240: a next step is something a person can do where it opens) and contracts/setup-checklist.ts:29; check tests/check_pl19_numbers_browser.cjs rule 2 "no next step names the checklist page".

Row as it stood in `qa/BUGS.md`:

| QA-240 | UX · Minor (qa lane, Visitor visa walk by screens, 5 Nov ~11:10 IST) | C11.10 (one next step) · EXPERIENCE (the next step is obvious) | main ffcfb45c8 | On Reset to the six, Visitor visa's next step reads "Waiting for the immigration expert: Choose the checklist page (No page matches)". Its link only returns to a highlighted row on Forms, which offered no page control to the author or the immigration expert, and the line is still there once the combination is Live. It does not block Submit or release | the tech lead assigns | Open |

## QA-289 — closed by evidence (superseded), 13 Dec 2026, provisional until qa confirms

Proof: #1201 (runtime: QA-289 — the firm's office phone reaches a case as a phone, never as an object), merged 7 Nov, and #1702 (runtime: BK-23 — the firm record writes the representative's phone as a phone), merged 13 Nov; on main engine/runtime/team.ts:105,134 and api/src/runtime.ts:718 shape the office phone to the question that reads it.

Row as it stood in `qa/BUGS.md`:

| QA-289 | Bug · Minor (narrowed 7 Nov by qa's fresh reader: A7 #1201 fixed the phone shape; no released program asks the representative's phone, so J-A7 by route on a fixture release is still to do; was proposed Major; B117's lane on #1148 saw it on main; qa confirmed the cause on main 5b3507134 in data and code, 6 Nov ~11:05 IST, not on screen; hardening P-358 / M3) | C7.7, C6.11 · P-319 | main 5b3507134 | The firm record's office phone is an object (`samples/firms.json` `office.phone: {country_code: "1", number: "4165550100"}`) that `engine/runtime/team.ts` `representativeContact` passes as `person.telephone_number`. Where the question reading it is not of kind phone, the case shows it with `String(value)` (`web/src/runtime/questionnaire.tsx` `shown()`), i.e. "[object Object]"; the same value can reach IMM 5476's representative block. **Not reproduced by screens on the configured checkpoint:** on all five released programs the firm record fills only the representative's family and given names (their releases ask `person.phone_number`, `person.email`). Expected: the firm record's phone is shaped to the fact it fills (text or phone parts) and shown as "+1 4165550100" | runtime (B117's lane): tech lead assigns | Open |

## QA-172 — closed by evidence (superseded), 13 Dec 2026, provisional until qa confirms

Proof: #722 (screens: QA-172 (C4.1, C11.12) — the author's questionnaire shows section titles and short names, never raw keys), merged 3 Nov; on main api/src/workspace.ts:129 and engine/runtime/questionnaires.ts:59 libraryTitles.

Row as it stood in `qa/BUGS.md`:

| QA-172 | UX · Minor | C4.1, C11.12 (author's Questionnaires) · QA-152, QA-82 | 88ed986a (golden journey 3) | The author's Questionnaires page shows a section titled `intended_work` (raw key) and a question labelled with its meaning text. Expected: the library's section title; a short name for an unwritten question | screens / forms | Open |

## QA-150 — closed by evidence (superseded), 13 Dec 2026, provisional until qa confirms

Proof: #505 (screens: C11.3 QA-150 — the full five-part trail on the Forms list's Used by and the form finder's plan), merged 2 Nov; on main api/src/form-uses.ts:14 and api/src/finder.ts:136; acceptance/C11.3.test.ts:17 "AT-10 full trails pass since #505 (QA-150)".

Row as it stood in `qa/BUGS.md`:

| QA-150 | Gap · Minor | C11.3 · P-104 (full trail on every list) | 59d2da74 (after-merge 2 Nov) | Full trail still missing in two places: Shared library › Forms "Used by" names "Visitor visa · Visitors" (filter: "Visitors › Visitor visa"), and the form finder's plan gives `combination.trail` ["Temporary residence","Visitors","Visitor visa"]: no Pathway type, no sub-category (pack C11.3 AT-10) … | forms | Open |

## QA-139 — closed by evidence (superseded), 13 Dec 2026, provisional until qa confirms

Proof: #484 (runtime: C7.7 part 1 — … plain by-hand words), merged 2 Nov; on main api/src/fill-case.ts:92 (G24, QA-139: why a box is left to write by hand, in plain words); acceptance/C7.7.test.ts C7.7-17 refuses "derived:", "phone_part:", "derive_inverse:", "executable set".

Row as it stood in `qa/BUGS.md`:

| QA-139 | UX · Minor | C7.1 · PRODUCT §4 | 25cefb67 (vv baseline) | Generate a copy of IMM 5257: the "To write by hand" list shows engine words (`step "derived:any(person.other_family_name, …)" is not in the executable set`, `phone_part:country_code`, `derive_inverse:…`; 20 such lines). … | runtime | Open |

## QA-76 — closed by evidence (superseded), 13 Dec 2026, provisional until qa confirms

Proof: #225 (QA-76 slice a) merged 1 Nov and #428 (runtime: QA-76 — plain words on the case page: no "(forms slice 2)", "About the representative") merged 2 Nov; the row's last open point was only "not re-seen"; on main "forms slice 2" is in no engine/web/api file, contracts/runtime.ts:407 and engine/render.ts:116 name the role ("The representative"), never its key.

Row as it stood in `qa/BUGS.md`:

| QA-76 | UX · Minor (was Major) | C7.x case officer page · PRODUCT §4 | f7cb40d9 · 751cbc42 · 0dbcbd84 | **Retest 0dbcbd84 (#428): `check_qa76_words.ts` 10/10. The plan stage ("forms slice 2") and decision codes are gone from the case engine, the questionnaire, the forms panel and fill-case, and the checked-copy chip says why in plain words. Still not seen: a representative's heading ("About representative", `web/src/runtime/questionnaire.tsx:404`) on a case that has one.** **Retest 751cbc42 (#225 slice a): the chip and the copy refusals are plain words, no codes on the Forms side (fixed). Still: each person tab says "No answer list yet (forms slice 2): …" (`engine/runtime/case.ts:232`); "representative" not re-seen (no representative on the test case).** Before: the "Checked copy, not for filing" chip explains itself as "The evidence lane's fill trial for this form has not passed (P-65)"; a question says "No … | runtime | Open |

## QA-78 — closed by evidence (superseded), 13 Dec 2026, provisional until qa confirms

Proof: #252 (Forms tab counts) merged 1 Nov and #512 (forms: C11.15 (K11) — Minors QA-78, QA-105, QA-107, QA-110, QA-111) merged 2 Nov, which fixed the row's two leftovers; on main contracts/workspace.ts:43 (QA-78: the channel choice in a person's words) and tests/check_forms_k11_minors_browser.cjs:8 ("Online (typed in by hand for now)", never "later wave").

Row as it stood in `qa/BUGS.md`:

| QA-78 | UX · Minor | C11.15, C11.6 Forms and Documents tabs | f7cb40d9 | **Retest 25cefb67 (#252): the Live combination with 8 forms now says "8 forms on this combination · Added without an AI find" (fixed).** Still: the channel choice "Online (later wave)" (a plan word); file names (`imm5257e.pdf`) on forms attached but not yet lines. … | runtime | Open |

## QA-600 — closed by evidence (superseded), 13 Dec 2026, provisional until qa confirms

Proof: #5164 (runtime: QA-flaky — c76, c92, pf19b3 … two next-frame focus races fixed in the app), merged 5 Dec; on main web/src/modules/platform/messages/messages-panel.tsx:46 focuses the first new message in an effect once the list has grown (no requestAnimationFrame); walked on main e57e8e959: tests/qa/check_qa600_older_focus.ts 1/1 (6 tries at CPU x6, focus never lost).

Row as it stood in `qa/BUGS.md`:

| QA-600 | UX · Minor (qa, capability R1.48, 20 Nov; fresh Opus reader agrees; WCAG 2.4.3, as QA-110, QA-123) | R1.48 · PF-19b part 3 DW6 (review m1) | main 1ee04f2b4 | **After "Show older messages" (keyboard), focus can drop to the page body instead of the first older message.** `web/src/modules/platform/messages/messages-panel.tsx:43` focuses `firstNew` in one `requestAnimationFrame` after `fetchNextPage()`; if React has not drawn the new row yet, the ref is null and the button unmounts. Seen 1 in 5 unthrottled (`check_pf19b3_panel_browser.ts` run 2, DW6 line, `reports/2026-11-20-capability-R1.48/pf19b3-panel-run2.txt`), so that suite is flaky. Check: `tests/qa/check_qa600_older_focus.ts` (CPU x6, 6 tries) fails today (4/6 and 6/6 tries lost focus, `…/qa600-run{1,2}.txt`). Expected: focus lands on the 51st message every time (focus in an effect after the rows render). | platform (PF-19b's lane) | Open |

## QA-514 — closed by evidence (superseded), 13 Dec 2026, provisional until qa confirms

Proof: #5164 (runtime: QA-flaky — c76, c92, pf19b3 pass on the first try: two next-frame focus races fixed in the app), merged 5 Dec; "c92" is check_c92_out_of_date_browser.ts, the check this row names; the row's own close condition ("retest when the focus move waits for the panel") is what #5164 did.

Row as it stood in `qa/BUGS.md`:

| QA-514 | Bug · Minor (qa 6, 19 Nov; CI retry B122 F5, rated Minor: passed on retry, no wrong result seen) | C9.2 · P-376 (8), F5 | main 3ab13f559 · merge batch #2272 ci [44515433701](https://github.com/expat-ready/xpatready/actions/runs/44515433701) (commit 54a5f5be3), 11:47Z | `check_c92_out_of_date_browser.ts` failed its 1st try (`FAIL  C9.2 page (S3): the focus goes to the panel's heading once the list is gone, never the page — "BODY#"`) and passed on retry: focus lands on the page body on one try, a race in the Out of date panel's focus move. First-try log: artifact `suite-retries-1` of that run | forms | Open: retest when the focus move waits for the panel |

## QA-506 — closed by evidence (superseded), 13 Dec 2026, provisional until qa confirms

Proof: #2687 (screens + seed: DEMO-LINK — reach the Release 1 screens from :4400 by clicks) merged 21 Nov, kept by #5163 (BK-384); on main web/src/modules/platform/home/release-one-menu.ts:20 puts { label: "Complaints", to: "/platform/complaints" } in the staff menu's Work group; each page still checks its own keys.

Row as it stood in `qa/BUGS.md`:

| QA-506 | Gap · Minor (qa after-merge, 17 Nov; logged on Lead 77's answer) | R1.109 Complaints record · J-109 (join and walk for map row 109: "the wiring … the screen named") | main 499bf07ef | **No menu reaches the Complaints page:** `web/src/modules/platform/account-sections.ts` lists only Profile and Team, so an Owner or a Case Officer reaches /platform/complaints only by typing its address. Expected: a Complaints entry in My account for the people who may see it (the row owner adds it in J-109). Evidence: `reports/2026-11-17-after-merge.md` | screens (J-109) | Open |

## QA-151 — closed by evidence (superseded), 13 Dec 2026, provisional until qa confirms

Proof: #2087 (runtime: PF-0bp — body-parser errors are problem answers, never 500), merged 17 Nov; walked on main e57e8e959 (isolated copy :4471): POST /api/lines/bulk/preview with "{bad" and PATCH /api/runtime/items/:id/channel with "\"not json" each answer 400 BODY_NOT_JSON "The request body is not valid JSON. Nothing was saved or started." (no parser words); api/src/main.ts:212.

Row as it stood in `qa/BUGS.md`:

| QA-151 | UX · Minor | C11.6 (all JSON routes) · STANDARDS (Problem Details in plain words) | 54019473 (qa-m3 Visitor visa round 1) | A request whose body is not valid JSON answers 400 with the JSON parser's own words, e.g. `PATCH /runtime/items/:id/channel` → "Unexpected token '"', ""not json"" is not valid JSON"; `POST /lines/bulk/preview` with `{bad` → "Expected property name or '}' in JSON at position 1". No screen sends this today; the case screens of M3 will. … | runtime | Open |

## QA-249 — closed by evidence (duplicate), 13 Dec 2026, provisional until qa confirms

Proof: kept row QA-435 (open), which names the same label word for word: "Regulatory body … (values: cicc, law_society, chambre_notaires_quebec)" with the value "cicc", and asks for the same fix ("show CICC").

Row as it stood in `qa/BUGS.md`:

| QA-249 | UX · Minor (cloud qa's M3 re-score, #1069, 5 Nov; copied by the qa lane ~12:11 IST) | C6.11, C7.7 · PRODUCT §4 | main ffcfb45c8, 344e08699 (cloud) | Agent view, Section B: labels read "Regulatory body … (values: cicc, law_society, chambre_notaires_quebec)". Expected: plain words, with the choices as options | runtime | Open |

## QA-291 — closed by evidence (superseded), 13 Dec 2026, provisional until qa confirms

Proof: #5852 (runtime: IR-10 — one status per form under Prepare application, evidence in a drawer), merged 9 Dec: its version of web/src/runtime/forms.tsx (merge c5f5f78a6d) no longer carries the pill or its `data-validated-elsewhere` hook (the row's Expected allows "or the hook is dropped"); on main e57e8e959 the attribute is in no web/src file (git grep), and the words show from `validated_elsewhere` (forms.tsx:249).

Row as it stood in `qa/BUGS.md`:

| QA-291 | Bug · Minor (qa lane, C10.1 final walk on main fd29643aa, 6 Nov ~12:15 IST; hardening) | C10.1 row 12 (Prepare application) · STANDARDS (testable hooks) | main fd29643aa | `web/src/runtime/forms.tsx` gives the kept-on-the-Mac pill `data-validated-elsewhere`, but `Pill` (`web/src/components/ui/controls.tsx:137`) takes only tone, children, className and title, so the attribute never reaches the page (`document.querySelectorAll("[data-validated-elsewhere]")` is empty while the words show). No check reads it today. Expected: `Pill` forwards `data-*` (or the hook is dropped). Does not hold C10.1: the words show. Evidence `reports/2026-11-06-c101-final/walk.md`, "Noted" | forms (B99's lane): tech lead assigns, after 60 | Open |

## QA-189 — closed by evidence (superseded), 13 Dec 2026, provisional until qa confirms

Proof: #1009 (forms: C10.1 — checkpoint rows 9, 11, 12: release 2 channels, the family case and IMM 5257 filled), merged 5 Nov: commit f40e237431 rewrote row 12 and removed the fixed string "it waits for the founder's paid run (Lead, 30 Oct)" from api/src/demo.ts; on main e57e8e959 that string is in no api/engine/web file (git grep).

Row as it stood in `qa/BUGS.md`:

| QA-189 | Bug · Minor | C10.1 · P-108, P-274 | 762dbae6 (after-merge) | Demo › Load the configured checkpoint: row 12 says "IMM 5257 has no saved field-map answer under today's 5-part drafting: it waits for the founder's paid run (Lead, 30 Oct)" — a fixed string (`api/src/demo.ts:434`) — while row 3 of the same result says only IMM 5645 lacks a saved answer, and V3 applied IMM 5257's saved draft on screen. Expected: row 12 says what actually stops it (no release: QA-144) | screens | Open |

## QA-173 — closed by evidence (superseded), 13 Dec 2026, provisional until qa confirms

Proof: #883 (forms: QA-206 (C3.4) — sections named from printed headings), merged 4 Nov: commit fecab97fc0 changed tests/check_forms_c34_masters.ts to pick the list titled exactly "Marital status" (`/^marital status$/i`, line 97), with the comment naming "Marital status history" beside it (line 95); the row was the check's /marital/ match, the product's list was right.

Row as it stood in `qa/BUGS.md`:

| QA-173 | Bug · Minor | C3.4 (test only) | 2562de17 (after-merge) | `check_forms_c34_masters.ts` 28/29 on main: it takes the first answer list matching /marital/, which is now the 2-choice "Marital status history" beside IMM 5257's 8-choice "Marital status", so "marital-status list carries 8 choices" fails. The product's list is right (8 choices). Expected: the check names the list by key | forms (test) | Open |

## QA-302 — closed by evidence (superseded), 13 Dec 2026, provisional until qa confirms

Proof: #1323 (ci: retire M2 leftovers, base at run time, nightly Works packs (D1, D6, D5; P-416)), merged 8 Nov 05:43 UTC, after the tech lead's 05:36 IST ruling that left only "the scheduled nightly runs no acceptance pack on the checkpoint": since #1323 the scheduled nightly (cron 23 20 * * *) runs every capability qa marks Works, each on its scoring data (.github/workflows/nightly.yml lines 20-26, job works: "every Works row's pack, each on its scoring data"); C6.3 and C6.6 are Works in qa/CAPABILITIES.md.

Row as it stood in `qa/BUGS.md`:

| QA-302 | Gap · Minor (qa row B146, L-SA6, 7 Nov; fresh reader; **narrowed 8 Nov after #1251 from Major; **Minor ruled by the tech lead, 05:36 IST****) | C6.6, C6.3 · L-SA6 ("C6.3 and C6.6 checks updated") | main 9fd299219 | **Ruled 8 Nov 05:36 IST by the tech lead: Minor; C6.3 stays Works. What is left is a gap in the safety net for every capability, not a C6.3 or C6.6 fault (the scheduled nightly runs no acceptance pack on the checkpoint; a run needs a dispatch with capabilities). It becomes an infra row after the process freeze (P-312, 10 Nov 22:30 IST).** Narrowed 8 Nov on main e4d63f396 (qa, `qa/reports/2026-11-08-b150-rescore.md`; the fresh reader kept it open):** the fill is now proved: `check_runtime_r1c.cjs`'s B150 steps (the principal's own answer, the principal's answer for an adult, an officer-typed answer, an officer's correction, each read from a written copy) run in the nightly suite set, and the new C6.6 and C6.3 packs are green on the checkpoint (run 42425176291). Left open: the packs run on the checkpoint only when a nightly is dispatched with capabilities; the scheduled nightly runs no packs, so no check runs the fill on the checkpoint every night, as the fix row asked. Before: No check proves that a client's typed answer reaches a form box. C6.3's and C6.6's checks test only that an officer's unconfirmed answer stays blank (`tests/qa/check_qa_r1a_probe.ts:294`) or the stored status (`acceptance/C6.5.test.ts` C6.5-9b), so a regression in the fill would pass CI. Proposed fix row (runtime): cases in `check_runtime_r1c.cjs` and a C6.6 acceptance pack: the principal's answer written to IMM 5257 SCH1's names, an officer-typed answer blank until confirmed, the principal-for-an-adult answer as QA-303 is ruled; run in the nightly on the checkpoint. Evidence `qa/reports/2026-11-07-lsa6/walk.md` steps 7, 15 | runtime (proposed row) | Open |

## QA-373 — closed by evidence (superseded), 13 Dec 2026, provisional until qa confirms

Proof: #5008 (screens: R1.75 p5b (PF-29f) — Deactivate hands over the leaver's open tasks), merged 4 Dec: commit 05456fa82c made every Dialog footer wrap (web/src/components/ui/controls.tsx:105 "flex flex-wrap justify-end gap-2"), the Start next stage dialog included (web/src/runtime/stages.tsx:165); walked on main e57e8e959: tests/qa/check_qa373_start_dialog_400px.ts 2/2 (at 400 px Cancel x=287.2 and Start x=55.0, both inside the viewport).

Row as it stood in `qa/BUGS.md`:

| QA-373 | UX · Minor (found by the fresh Opus reader of qa's C6.17 verdict; measured by qa, main df52c9fc6, 9 Nov) | C6.17 · EXPERIENCE (400 px), WCAG 1.4.10 reflow | main df52c9fc6 | **At 400 px the Start next stage dialog cuts off Cancel.** The footer is wider than the dialog: Cancel's box starts at x = -24.9 px and reads "ancel" at the screen's left edge. Cancel still works by click, and the × closes the dialog. Expected: the footer wraps or stacks, with both buttons fully visible. Evidence: `qa/reports/2026-11-09-c617/walk/R-400-start-next-dialog.png`, `replay-400-1024.txt` (re-check 3). Check: `tests/qa/check_qa373_start_dialog_400px.ts` (1/2 today) | screens | Open |
