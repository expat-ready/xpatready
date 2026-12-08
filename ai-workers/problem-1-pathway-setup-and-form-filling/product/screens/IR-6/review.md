# IR-6 review, round 1: the case page, Overview first

Fresh reviewer (did not build it), 7 Dec 2026. Branch `claude/screens-ir6-build`, head **c716f70906ea2429738c318a65ec59182cb7a75a**, base origin/main d0d35fde45. I read `git diff origin/main...HEAD` against `concept.md`, `challenge.md` and `design/second-track-IR-rows-2026-12-07.md`, and walked the change on an isolated copy (`rev_ir6`, :4448, AI_LIVE=off, US$0, no priced button, copy stopped afterwards).

**4 Important, 3 Nit, 1 Pre-existing.**
**Verdict: Ship after fixes (Changes).** The shape matches the concept: Overview first, then a sticky index, then the panels in index order with every hook kept. Four Important findings block approval: two existing browser tests now fail, the Next step can miss an overdue government step, the index marks the wrong section after a jump to Notes, and the title collapses at 200 % zoom.

## Evidence run
* `tests/check_ir6_case_overview_browser.ts 4448 xr_studio_rev_ir6`: **40/40 passed**. Static checks `check_bk4c.ts` 16/16, `check_bk4a.ts` and `check_qa427_client_card.ts` pass.
* `node tests/check_bk4c_browser.cjs 4448`: **45 passed, 1 failed** (see I-1).
* My own walk (Playwright, headless) at 1440, 1024, 720 (1440 at 200 %) and 375 px, plus the keyboard and each index link. Screenshots are in my scratch folder and are not committed.
* The graph tool (`graph.mjs`) ran with G1 0, G2 0, G4 0 and G5 0. GRAPH.md has no IR-6 entry, so it raised nothing for this screen.

## Findings
**I-1 Important: two existing tests are broken (bug class: a pinned test was not updated; BR-5 and §8 say the tests that pin the card are updated in this PR).** `web/src/runtime/cases.tsx:468` changes the card's hand-off from `next=` to `line=`, so the card no longer reads "Next: Client A answers…". These tests still expect that text:
* `tests/check_bk4c_browser.cjs:62` FAILS on this head ("BR-2: the case page names who takes over…"; the text read was "Client A answers on their phone, for everyone travelling.").
* `tests/qa/check_qa427_client_card.cjs:69,77,82,101` read the card for "Next: Client … answers", "Next: confirm the answers" and "Next: prepare the forms". Those words now appear only in the Overview, so steps 1–3 fail. This is from reading the code; I did not run it because it needs the finished story loaded.

Fix: point both tests at `[data-overview-next]`, as `check_qa427_client_card_browser.cjs` already does. Rerun both.

**I-2 Important: the Next step can miss an overdue government step (bug class: the rule gets the wrong input; BR-3, challenge M3).** `cases.tsx:432` passes `due`, the *nearest* of the stage deadline and the steps, into `nextStepOf`. `case-overview-rules.ts:65` only fires when that nearest date is a step. On a submitted case whose missed stage deadline ("Apply by", 1 Oct) is earlier than an overdue biometrics letter (due 1 Dec), the rule returns `submitted`: "Waiting for IRCC: every application is submitted." The overdue step is never named. This is exactly the case the challenge raised in M3. I reproduced it with tsx: `nearestDue(...)` gives `kind:"stage"` and `nextStepOf(...)` gives `key:"submitted"`.

Fix: pick the earliest open step that is missed or has `daysLeft <= 0` directly from `milestones`, independently of the Deadline card's pick. Add a pass/fail pair with a stage date earlier than an overdue step.

**I-3 Important: after a jump to Notes, the index marks "Steps" (bug class: offset mismatch; BR-6 and S2, "the index marks it current").** `case-index.tsx:50` treats a section as current once its top is at or above 56 + index height + 24 = 125 px. The Notes section carries `scroll-mt-4` (`case-notes.tsx:74`), so a jump lands its top at 133 px, below that line. The page does not reach the bottom either, because People who answer and the Agent view follow. Walk result: the jump to notes gave `{top:133, active:"notes", cur:"Steps", hash:"#notes"}`. The other seven links mark correctly. The test only checks Documents.

Fix: set the current section to the clicked target on click, or allow for the target's `scroll-margin-top` in the line. Then make the S2 assertion loop over all 8 links.

**I-4 Important: at 200 % zoom the new title collapses into a 78 px column (bug class: reflow; BIC-20 and EXPERIENCE §6 ask for 1024 px and 200 % zoom; the change makes it worse).** The header column is `min-w-0 flex-1` (`cases.tsx:436`) beside the Client questionnaire card. With the longer title from `cases.tsx:437`, a 720 px viewport (1440 at 200 %) measures `h1w:78`, `h1h:374`, and the Overview starts at 1382 px, below the first two screens. At 1024 and 375 px it reads well.

Fix: give the header column a sensible minimum (for example `basis-[24rem]`) so the card wraps under it. Add a 720 px or zoomed assertion that the Overview top is within the first screen or two.

**N-1 Nit: "Case closed: closed." (wording; BR-3 asks for "Case closed: <decision>").** `cases.tsx:432` passes the literal "closed" for any outcome other than withdrawn. Name the decision (from `decisions.data.case.decisions`) or say "Case closed." alone.

**N-2 Nit: the Overview's line shows an "Agent view" link where §4 asks for "the client questionnaire card's state"** (`cases.tsx:475`). Show the card's state words, for example "Client answering" or "3 to confirm".

**N-3 Nit: at 375 px the index scrolls with no visible cue** (`case-index.tsx:62`, challenge m5 asks for "a fade or arrows").

**P-1 Pre-existing: the Forms panel's "Validated in Adobe…" tag scrolls the page sideways at 375 px** (`forms.tsx`, not touched here). This is the known item and belongs in a later row.

## Judged, not raised
* Questions 1–3 were not answered by the Lead (Definition of ready). The builder took the recommended answer for Q1 and Q3.
* For Q2 the builder used a third source: the current stage's `combination` from the stages read, rather than the API field or the case-list search. This keeps the change inside case-page files, works on a direct link or reload (the challenge's M1 worry), and needs no API change. **Lead to confirm.**
* "Record <step>" became "Answer the <step>: overdue / due today.". This reads plainly and §5 never listed "Record". **Lead to confirm** the words.
* BR-7: due dates come from the stages read, which needs no staff sign-in, so "Sign in to see due dates" is not needed. Notes behave correctly signed in and signed out.
* No new per-row requests: the Overview shares the cache keys for prepare, stages, notes and decisions. No API, schema or migration change, so this is not a risky PR (REVIEW.md §5).

## D1–D20 (1–5)
D1 4 (all 8 BRs built; I-2) · D2 5 (read only) · D3 5 (reuses server reads) · D4 3 (I-2) · D5 4 (hash on load, Back and Retry hold) · D6 N/A · D7 N/A (no AI) · D8 4 (title in words, index; I-3) · D9 4 (one Next, one button; I-2) · D10 4 (N-1, N-2) · D11 5 (skeleton, error and empty per card) · D12 4 (1440 and 1024 shots clean; I-4) · D13 3 (axe clean at 375/1024/1440 and keyboard path works; I-4, I-3) · D14 4 (team components) · D15 4 (Overview drawn about 1.1 s after a cold navigation) · D16 3 (I-1; S2 tests one link only) · D17 simulated only · D18 5 (server figure, Sample marks) · D19 4 · D20 simulated only.

## BIC scorecard (EXPERIENCE §6)
BIC-01–07, 09, 12, 13, 15–17: N/A (those panels moved unchanged, per concept §4c) · BIC-08 Partly (people line plus unchanged People rows; IR-5 is a later row) · BIC-10 Met (sections, no numbers) · BIC-11 Met (one primary button in Overview, walk at 1440) · BIC-14 Partly (deadline `title`; the ring has an aria-label but no visible tip) · BIC-18 Met (loading, error and empty per card in code and walk) · BIC-19 Met (one heading per card) · BIC-20 Partly (keyboard and 1024 px pass; 200 % fails, I-4).

## Journey score
**7.5 / 10: below the pass line.** Details in `journey-test-reviewer-2026-12-07.md`.

## Could not check
A real screen reader. An intended user's unaided walk (D17 and D20 stay with the founder). `tests/qa/check_qa427_client_card.cjs` was not run (I-1 is from reading its code). A closed case was not walked (N-1 is from the code). CLS from the title changing once the stages read arrives was not measured (no JOURNEY_STRICT run).

**Verdict: Block** until I-1 to I-4 are fixed (REVIEW.md: Changes).
Reviewer: Changes c716f70906ea2429738c318a65ec59182cb7a75a

## Round 2 (diff only)

Same fresh reviewer, 7 Dec 2026. Read only `git diff c716f70906..a1e3ad6fcc -- …/prototype/studio` (REVIEW.md §6, P-277). Head **a1e3ad6fcc76ce959dabcef39d76df2d6c8427ce**. Isolated copy `rev2_ir6` on :4448 (AI_LIVE=off, PLATFORM_IDENTITY=local, US$0, no priced button, copy stopped afterwards).

**1 Important, 2 Nit, 0 Pre-existing.**

### Evidence run
* `tests/check_ir6_case_overview_browser.ts 4448 xr_studio_rev2_ir6`: **44/44 passed**.
* `node tests/check_bk4c_browser.cjs 4448`: **46 passed, 0 failed** (was 45/1 in round 1).
* `tests/qa/check_qa427_client_card.cjs` was not run (it needs the finished story). From the code, it now reads `[data-overview-next] [data-client-card-next]` (present at `case-overview.tsx:59,61`), and the case-insensitive patterns match the Overview's words.
* My own Playwright probe at 1440 × 900, 720 × 450 and 375 px (results below).

### Round 1 findings
* **I-1 (pinned tests): fixed.** `check_bk4c_browser.cjs:62` now expects the hand-off words with no "Next:". `check_qa427_client_card.cjs:65` appends the Overview's Next step, so steps 2, 3 and 6 read the line they were written for. `check_csnt1d_panel_browser.cjs:252–257` shortens the window until the tip is below the fold. That keeps the scroll-on-focus test meaningful.
* **I-2 (Next step fed the nearest date): fixed at the root cause.** `urgentStep` (`case-overview-rules.ts:62`) picks the earliest open step that is missed or due today, from the steps themselves. `cases.tsx:439` feeds it from `govSteps`. The stages read carries open steps only (`openMilestoneDeadlines`), so a done step never wins. The new check (`check_ir6…:51`) uses a missed stage on 1 Oct and a letter 5 days overdue. On the old code it would have returned `submitted` and failed. See N-5 for what it does not pin.
* **I-3 (Notes marked "Steps"): fixed for the reported symptom.** A click sets `picked`. The line now subtracts each target's `scroll-margin-top`. Probe: `#notes` on load marks **notes** (top 133 px), and after a wheel scroll the index follows the page again. The 8-link loop (`check_ir6…:129`) would fail on the old code (notes → steps). The fix brings a new regression, I-5.
* **I-4 (200 % zoom): fixed.** `cases.tsx:444` `min-w-[min(100%,26rem)]`. Probe at 720 px: title 427 px wide, Overview top at 447 px (round 1: 78 px and 1382 px). At 375 px the title is 343 px, because `min(100%,…)` holds. The check at `check_ir6…:185` would fail on the old 78 px column.
* **Break I1 (`#%` crashed the page): fixed.** `case-index.tsx:21` wraps the decode in try/catch. `check_ir6…:188`, plus the "no page error" check, would fail on the old code.
* **Nits: fixed.** N-1: "The case is closed." / "The case is withdrawn." (`cases.tsx:439`). N-2: the questionnaire state is in words (`cases.tsx:483`). Break N4: the Deadline card has Retry (`case-overview.tsx:75`). Break N6: "1 needs attention" (`case-overview-rules.ts:43`). Break N9: a 0 % ring draws no arc (`case-overview.tsx:39`). N-3 (no scroll cue at 375 px) is still open. It stays a Nit and does not block.

### New findings (in this diff)
**I-5 Important: after an index click, the index stays on that section while the page moves elsewhere (bug class: stale state, in the I-3 fix; BR-6 "the index marks it current", S3, S4).** `case-index.tsx:55` returns `picked` on every scroll until a `wheel`, `touchstart` or `keydown` (`:66`). Moves that are none of those keep the old mark. That covers in-page links (the Next step button, "How this is worked out", the notes link), the browser's Back and Forward buttons, and dragging the scrollbar. Probe at 1440 × 900 on the family case:
* Index **Overview**, then the Next step button **Open Government steps** → hash `#gov-steps-h`, current **overview**.
* Index **Documents**, then **Notes**, then Back → hash `#documents`, current **notes**.

On c716f70906 both paths marked the section from the scroll position. This is a root-cause problem, not a symptom: the mark trusts the last click instead of the page. Fix: keep `picked` only while its own target is still at the jump line. In `read()`, clear it when `|target.top − scrollMarginTop − (--case-jump)| > 8 px`. Also clear it on `hashchange` and `popstate` when the hash is not the picked target. Then extend the S2 loop (`check_ir6…:123–129`) with these assertions:
* the Next step button marks Steps;
* `goBack()` after Documents → Notes marks Documents.

Both fail on this head.

**N-4 Nit: the S2 loop passes on the click path alone (bug class: weak test).** Because the click sets `current` directly (`case-index.tsx:72`), `check_ir6…:123–129` never exercises the margin-aware line. `#notes` on load (the breaker's second path) is unpinned. Add an assertion that `goto(…#notes)` marks notes.

**N-5 Nit: the wiring of I-2 is unpinned (bug class: weak test).** The new pair (`check_ir6…:51`) tests `urgentStep` and `nextStepOf` only. If `cases.tsx:439` went back to `stepDue: due`, every check would still pass, because no browser case has a stage deadline. One browser assertion would pin it, for example a case with a missed stage deadline and an overdue letter, or a routed response.

### Not raised (outside this diff)
At 375 px the page scrolls sideways (`scrollWidth` 697). The cause is a table cell with "Send… / Keep private…" in a panel this diff does not touch. The Overview and the index fit (the IR-6 375 px check passes). Like P-1, this belongs in a later row.

### Journey score
Not re-run (diff-only round). Round 1's 7.5 / 10 stands. I-2, I-3 and I-4 are its main deductions and are fixed. I-5 is a smaller regression on the same path.

**Verdict: Block (Changes)** until I-5 is fixed. N-4 and N-5 are optional and are cheap to fold into the same fix.
Reviewer: Changes a1e3ad6fcc76ce959dabcef39d76df2d6c8427ce

## Round 3 (diff only)

Same reviewer as rounds 1 and 2, 7 Dec 2026. I read only `git diff a1e3ad6fcc..e4daa2f454 -- …/prototype/studio` (REVIEW.md §6, P-277). That diff is `case-index.tsx` (+16/−8) and `check_ir6_case_overview_browser.ts` (+14). Head **e4daa2f45466edbe3463b9f0e5d7f839130af0a6**. I ran it on an isolated copy, `rev3_ir6` on :4448 (AI_LIVE=off, PLATFORM_IDENTITY=local, US$0, no priced button). The copy is stopped and its database removed.

**Round limit (REVIEW.md §6.3):** this is a third round by the same reviewer. On 7 Dec 2026 there was no `Lead allows round 3:` line on PR #5724 or in the repository. The line below counts only after the tech lead posts one. Otherwise the tech lead sends a fresh reviewer (`Fresh reviewer: <verdict> <sha>`). review-rounds.py enforces this on the PR.

**0 Important, 2 Nit, 0 Pre-existing.**

### Evidence run
* `tests/check_ir6_case_overview_browser.ts 4448 xr_studio_rev3_ir6`: **46/46 passed**. The three new lines (I-5, N-4) and the 8-link loop are green.
* My Playwright probe at 1440 × 900 and 375 × 800 on SAMPLE-VV-FAMILY-1 gave the same results at both sizes:

| Path | Address | Mark |
|---|---|---|
| The 8-link loop | each link's own | each link's own |
| Index Overview, then Next step "Open Government steps" (round-2 path 1) | `#gov-steps-h` | **steps** (round 2: overview) |
| Index Overview, then "How this is worked out" | `#readiness-h` | **forms** |
| Index Documents, then Notes, then Back (round-2 path 2) | `#documents` | **documents** (round 2: notes) |
| Then Forward | `#notes` | notes |
| Index Forms, then a jump to the top with no wheel (as a scrollbar drag does) | | overview |
| Index People, then a wheel scroll | | follows the page (documents) |
| Index Review, then a 3 px wheel | | review (position decides) |
| `#notes` on load | | notes |
| `#steps` on load | | steps |

### Round 2 findings
* **I-5: fixed at the root cause.** In `case-index.tsx:58–63`, `read()` now keeps `picked` only while that section's target sits within 8 px of `jump + scroll-margin-top`. At the page's end it also keeps `picked` while the target sits lower than that but is still on screen. Any other position clears it, and the page's position decides. The page jumps without smooth scrolling (no `scroll-behavior` in `web/src`), so a jump never clears the mark mid-flight. Both of my round-2 paths now mark the right section. A scroll with no input event, standing in for a scrollbar drag, also re-reads the position. The new check (`check_ir6…:131–139`) would fail on a1e3ad6fcc: the mark stayed on overview after the button, and on notes after Back.
* **N-4: fixed.** `check_ir6…:142–143` asserts that `#notes` on load marks Notes.
* **N-5: still open, Nit.** The builder's reason is accepted: no demo stage has a stage deadline to drive it in the browser. It does not block.

### New findings (in this diff)
**N-6 Nit: the button half of the new check only asserts "not Overview" (bug class: weak test).** `check_ir6…:139` tests `afterButton.mark !== "overview"`. A mark that landed on the wrong later section would still pass. The probe shows `forms` for `#readiness-h`. Fix: assert `afterButton.mark === "forms"`. This is optional.

No regression found in the 8-link loop or in a reader's own scroll (wheel, small wheel, programmatic scroll, Back and Forward, on-load addresses).

### Journey score
Not re-run (diff-only round). Round 1's 7.5 / 10 stands. Its main deductions (I-2, I-3, I-4) and round 2's I-5 are fixed.

**Verdict: Approve.** There is no open Important. The two open Nits, N-5 and N-6, are optional. This verdict holds subject to the tech lead's `Lead allows round 3:` line (above).
Reviewer: Approve e4daa2f45466edbe3463b9f0e5d7f839130af0a6

## Round 4 (diff only: merge + type fix)
0 Important, 0 Nit, 0 Pre-existing.

A fresh reviewer context with no earlier round on this PR read only the push after the last approved head, 1a36d97d1e (Lead 50's Approve), up to beb12d2e4d. REVIEW.md §6: a pure merge of main that touches none of the PR's files keeps the approval, and the one-line fix is reviewed here.

### Evidence run
* **(a) The fix is one line.** `git diff 2fa87600f4 beb12d2e4d` changes only `web/src/runtime/case-overview-rules.ts:5`, from `import type { ClientCardState } from "./client-card"` to `"./client-card.ts"`. It is a type-only import, so nothing changes at run time. Both `web/tsconfig.json` and `api/tsconfig.json` set `allowImportingTsExtensions`, and shared web files already use this form (`web/src/modules/platform/saas/plan-change-contract.ts:6` imports `"./billing-contract.ts"`). This fixes the symptom CI reported (TS2835 when the API typecheck reaches the file through `tests/check_ir6_case_overview_browser.ts`) at its cause: the API compile uses NodeNext-style resolution, which needs the extension.
* **(b) The merge does not overlap IR-6.** `git diff 1a36d97d1e 2fa87600f4 --stat` lists 144 files. None of them is an IR-6 file: `cases.tsx`, `case-index.tsx`, `case-overview.tsx`, `case-overview-rules.ts`, `client-card.ts`, `readiness-figure.tsx`, `milestones.tsx`, `case-notes.tsx`, `styles/index.css`, `check_ir6…`, `check_bk4c*`, `check_csnt1d_panel_browser.cjs` and the `check_qa427*` checks are all untouched. Three merged runtime files sit next to IR-6's work:
  * `checklist.tsx`. In QA-866, focus returns to ⋯ only while it is still on that line. `cases.tsx` mounts `DocumentsPanel` from this file, and the change stays inside the panel.
  * `readiness.tsx`. In IR-9, the readiness section shows plain words (a "Must fix" tag replaces "CRITICAL:").
  * `plain-words.ts` is new.
  The Overview reads only `readiness-figure.tsx`, which is unchanged, and the server's step and card words. Neither the Overview nor `check_ir6…` reads a readiness line's words or matches "CRITICAL", so nothing conflicts in meaning.
* **(c) Typecheck.** From the studio folder I ran `node …/product/tools/typecheck.mjs`. The API compile reported 15 errors (exit 2), all already known. The web compile reported 0 errors (exit 0). The tool printed `PASS  no new type errors (15 known, 0 fixed)`.
* I did not start an isolated copy, at the caller's request: the builder runs the suites on :4446.

### Earlier findings
None was open as an Important at 1a36d97. N-5 and N-6 were optional Nits, and this diff does not touch them.

### New findings (in this diff)
None.

### Journey score
Not re-run (diff-only round, no behaviour change). The earlier score stands.

**Verdict: Approve.** There is no open Important.
Fresh reviewer: Approve beb12d2e4dfd32c346afd36bcffb5563106f91c3

## Round 5 (diff only: the sections list below the index)
0 Important, 0 Nit, 0 Pre-existing.

A fresh reviewer context read only `git diff 86500127b0 c31ffe7e17` (86500127b0 is records only after the approved code head beb12d2e4d). It changes one line of code, `web/src/runtime/questionnaire.tsx:916`, plus a two-line comment. This is a fix PR. It fixes the **root cause** of batch #5777 shard 17's axe `target-size` failure in `check_runtime_r1c.cjs`: the Agent view's sticky sections list stuck at `top-4`, so it slid under IR-6's sticky "On this page" index (`case-index.tsx:82`, `sticky top-14 z-20`), and the index covered the list's links. The fix places the list below the index. It does not hide the axe rule or move the test.

### Evidence run
* **(a) The fix is right, and the values compile.** I ran the repository's own Tailwind 4.3.1 (`@tailwindcss/node` `compile`) on both classes. It produced `top: var(--case-jump,1rem);` and `max-height: calc(100vh - var(--case-jump,1rem) - 1rem);`, so the underscores become spaces and the comma fallback holds. `case-index.tsx:44` sets `--case-jump` to 56 px (the frame bar) + the index's measured height + 16 px. It does this in a layout effect, before paint, and a ResizeObserver keeps the value current when the index row wraps. So the list's top edge sits 16 px below the index's bottom edge. The `max-h` subtracts the same offset plus 1rem, so the list's last links stay inside the viewport. Before the fix, `top-4` with `100vh-2rem` gave the same 1rem margin at both ends. The fix keeps that margin and only moves the list's top.
* **(b) No page has a stale or wrong value.** `AgentView` is reached only through `Questionnaire` with `mode="agent"` (`questionnaire.tsx:390`), and that is rendered only at `cases.tsx:515`. `<CaseIndex />` (`cases.tsx:484`) is a sibling in the same branch, so the two mount and unmount together.
  * The client's questionnaire route (`cases.tsx:575`, `mode="sqr"`) renders `Sqr`, not this list. `link-page.tsx` also uses `Sqr`.
  * When the reader leaves the case page, `case-index.tsx:46` removes the property on unmount.
  * When the reader moves from one case to another, either the instance is kept (the value is still correct for the same index) or React runs the old cleanup before the new layout effect.
  * `index.css:18` (`scroll-padding-top`) reads the same variable. It was already reviewed in round 1 and is unchanged.
  * No other file reads `--case-jump`.
* **(c) No test pins `top-4`.** `grep -rn "top-4" …/studio/tests` returns nothing, and neither does `calc(100vh-2rem)`. The only other `top-4` uses are in `branding-page.tsx:214` and `templates-page.tsx:206`. Both are unrelated and unchanged.
* I did not start an isolated copy, at the caller's request (:4430 and :4446 are not mine to use). The builder reports `check_runtime_r1c.cjs` 141/141 with the fix on an isolated copy. The change is a CSS class only, so no typecheck is affected.

### Earlier findings
None was open as an Important at beb12d2. N-5 and N-6 are optional Nits, and this diff does not touch them.

### New findings (in this diff)
None.

### Journey score
Not re-run (diff-only round). The only visible change is that, on the case page, the Agent view's sections list now stops below the index instead of under it. The earlier score stands.

**Verdict: Approve.** There is no open Important.
Fresh reviewer: Approve c31ffe7e179b6743a1b94f138e41afa20bb1519b

## Round 6 (diff only: K13 words)
0 Important, 0 Nit, 0 Pre-existing.

A fresh reviewer context read only `git diff 829e6f65f5 f700cfbced -- …/prototype/studio` (829e6f65f5 is records only after the approved code head c31ffe7e17; 1694ca5143 after f700cfbced is records only, a comments file). The diff changes one constant, `QUESTIONNAIRE_WORDS` in `web/src/runtime/cases.tsx:390-392`: the eight Overview words for the client questionnaire card's state now begin "Client questionnaire:" instead of "Questionnaire:". This is a fix PR. It fixes the **root cause** of batch #5829 (run 47862339977) shard 7's failure in `tests/check_k13_names_browser.cjs` ("Questionnaire as a module or tab name"): the page showed the old bare name, and the fix uses the current name, Client questionnaire (P-271). It does not loosen K13's rule or move the test.

### Evidence run
* **Every new string passes K13.** I ran K13's rule from `tests/check_k13_names_browser.cjs:25`, `/(?<!(Smart|Client|Prospect) )\bQuestionnaire\b(?! \()/`, in node against all seven distinct new strings, together with the neighbouring old-name rules (`Questionnaires`, `Your questionnaire`, `client's questionnaire`). All seven pass. The capital-Q word no longer appears, and "Client questionnaire" matches none of those rules.
* **No test pins the old words.** `grep -rn "Questionnaire: " …/studio/tests` returns nothing, and the same grep over `web/src` also returns nothing. A case-insensitive grep for `questionnaire:` finds only "Remove from questionnaire: …" button names in `check_qa92_95_browser.cjs` and `qa/check_qa_qn_1029.cjs`, which this diff does not touch. `check_ir6_case_overview_browser.ts` reads the state from `data-overview-questionnaire` and does not read the text. Its "still owes answers" line (`:107`) checks `data-overview-next`, not these words.
* **Where the words are used.** `QUESTIONNAIRE_WORDS` is read only at `cases.tsx:483`, and the `data-overview-questionnaire` attribute there is unchanged.
* I did not start an isolated copy, at the caller's request. The builder reports K13 125/125 and `check_ir6_case_overview_browser.ts` 46/46 with the fix. The change is string literals only, so no typecheck is affected.

### Earlier findings
None was open as an Important at c31ffe7. N-5 and N-6 are optional Nits, and this diff does not touch them.

### New findings (in this diff)
None.

### Journey score
Not re-run (diff-only round). The only visible change is the Overview's questionnaire line, which now reads "Client questionnaire: …". The earlier score stands.

**Verdict: Approve.** There is no open Important.
Fresh reviewer: Approve f700cfbced86bc01a310b070951fe2cecb8349bd
