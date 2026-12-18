Title: screens: bulk Minor fixes, group I (validation and limits) — QA-365, QA-232, QA-279

No migration. Shared contracts changed: `contracts/findings.ts` (FindingReason: a reason also needs a letter or digit; additive refusal) and `contracts/document-supplies.ts` (the source rule exported as `SupplySource`, unchanged, so the panel reuses it). Live AI off, US$0.

Touches: prototype/studio/contracts/findings.ts, prototype/studio/contracts/document-supplies.ts (added in review round 1; touch-overlap.py again: exit 0), prototype/studio/web/src/pages/supplies-panel.tsx, prototype/studio/web/src/pages/supplies-source.ts, prototype/studio/web/src/runtime/cases.tsx, prototype/studio/tests/check_qa365_reason_words.ts, prototype/studio/tests/check_qa232_supplies_source.ts, prototype/studio/tests/check_qa279_open_case_errors.ts

**Bulk Minor lane I (validation and limits).** Item: none (lead). The founder asked on 16 Dec for bulk PRs so the open-bug count moves; this lane takes one kind: input validation and limits (missing or wrong length, format and range checks, unworded validation errors, limits the server does not enforce). Started by Founder desk 2 from night list 17 Dec (#7475) row 4. Each bug is fixed in its own commit with a check that fails before and passes after. Builders never edit qa/BUGS.md (P-314): qa closes the rows on its retest.

Duplicate check: searched open PRs' bodies (47 open PRs, REST, 17 Dec ~06:1x IST), the own `qa/reviews/<branch>.pr-body.md` of every origin `claude/` branch with a commit since 14 Dec (42 branches; bulk lanes D, F and G found, E and H have none), `qa/BUGS.md` (main 7f7b7946ff) and main's code; no open PR is bulk Minor lane I or of this kind. Found and skipped below.

## Plan (step 1 map, on origin/main 492972bc0c)
The file list above was checked with `touch-overlap.py` (open PRs' files read over REST into `TOUCH_PRS`: a cloud session cannot use GraphQL): exit 0, no open PR changes any of them.

| Row | Still on main 492972bc0c? | Fix | Check (fails on main, passes here) |
|---|---|---|---|
| QA-365 | yes: `contracts/findings.ts` FindingReason counts 3 characters only ("..." and "---" pass) | a finding's reason (acknowledge, waive, dismiss) also needs a letter or digit, refused on the reason field: "Give the reason in words: it is kept with the finding." (the minimum stays 3, so "x y z" and the suites' reasons still pass) | `tests/check_qa365_reason_words.ts` (new, pure): 4/8 on main, 8/8 here |
| QA-232 | yes: the prefill "IMM 5484, page " is refused only after Send, at the panel's foot | each official line's Source is checked before Send by the contract's own schema, `SupplySource` (`web/src/pages/supplies-source.ts`: the same cleaning, length and page rule and words); the refusal sits on that card's Source box (aria-invalid, aria-describedby), which takes focus; typing clears it | `tests/check_qa232_supplies_source.ts` (new; the panel's rule against `SuppliesBody` on 9 sources, soft hyphen, zero-width and over 120 characters among them, and the panel's wiring): 7/9 on 9160c5b0f4's first form, 14/14 here |
| QA-279 (part 1) | yes: `cases.tsx` Open a case clears the reference's refusal on typing, not the principal's name or the client login's | the name and the client login clear their own refusal on change, as the reference does | `tests/check_qa279_open_case_errors.ts` (new, static): 1/3 on main, 3/3 here |

**QA-334 left this PR at the merge of main (17 Dec ~11:3x IST):** bulk lane H's #7485 fixed the same reason part on main first (6e961c69bc, check `tests/check_minor_batch_h_browser.cjs`, QA-334 lines). The merge took main's `providers-panel.tsx` as it is and removed this PR's `check_qa334_providers_reason.ts` (it read this PR's form of the file); this PR no longer changes `providers-panel.tsx`.

Partly fixed rows stay open for qa: **QA-365** (its "one reason rule" part: a finding's reason still needs 3 characters, Ready to file's pass 5 (`readiness.ts:308`); raising the finding's to 5 changes what staff may type today, a call for the tech lead, so the words rule alone is fixed here; qa's own `tests/qa/check_qa365_finding_reason_words.ts` was recorded on 15 Dec as not compiling and needs mending before it can prove the close) and **QA-279** (release picker without the program name, "Sign 359" beside another count, the file name's UTC minute: not this kind).

**Already fixed on main (qa can close them on retest):**
* **QA-832:** `session/sign-in.ts` answers `endedByCodes()`, "Too many wrong codes. Start again.", after the fifth wrong code (`SIGN_IN_WORDS.wrongCodes`).
* **QA-840:** `session/sign-in.ts` strips spaces from the code before `/^\d{6}$/` ("123 456" and "123456 " are a code).
* **QA-284** and **QA-433:** `runtime/filing-changes.tsx` `addRoleOffer`: a role the case already holds in full has its Add button disabled with the reason beside it (sponsor and spouse alike).
* **QA-1320:** `runtime/questionnaire.tsx` + `minor-batch-b.ts` `invalidBoxes`: a bad postal code marks only the postal code box (MINOR-BATCH-B).

Skipped or dropped (for qa and the tech lead):
* **Named by an open PR or a lane branch's body:** QA-187, QA-541 (lane G, #7453); QA-759 (lanes D #7449 and F #7450); QA-1144 (open #7007, and the bulk C retest branch); QA-1142 (the bulk C retest branch `claude/dazzling-franklin-xvejt7`); QA-1129 (`claude/runtime-one-formatter`).
* **QA-387** (a wrong UCI is kept and the client cannot clear it): keeping what was typed is the rule (QA-36, "never lost"); clearing needs a new door to remove an answer, with its audit line and who may do it: its own row, not a Minor. Recommendation: the tech lead writes the row.
* **QA-521** (a PNG or JPEG judged by its header only): a structure walk (PNG chunks to IEND, JPEG segments to the scan) refuses the header-only PNGs several suites upload as fixtures (`check_c64_storage_api.ts`, `check_csd5_preview.ts` and others); a fix with those fixtures is its own row.
* **QA-389** ("No" to a Yes/No still asks its list): which Yes/No governs which list is configuration data the questionnaire does not hold; its own row.
* **QA-292** (focus to the Reason in error): a focus fix, left to bulk lane H (accessibility), which starts alongside.
* **QA-419** (seven rehearsal Minors, M1 to M7, three lanes): M1's "Save with nothing chosen" is one of seven; not closable by this lane.
* **QA-755:** not a code fault on main (403 before 422 is the safe order); needs the Mac's demo database.
* QA-443, QA-406, QA-248: need a cited list (provinces, P-170) or a founder decision, not a check.
* Pool: 10 to 15 was the aim; after lanes A to G and the open PRs' files, 4 rows of this kind were free, still failing and fixable in a Minor's size (2 of them in part), and 5 more are already fixed on main for qa's retest.

## Hand-over (finisher F5, founder full-power run, 17 Dec 15:45 IST)
* **State:** main merged in again at 5d8ff2126f (clean, no conflict; main touched none of this PR's files since da6199e656). Every check below was re-run on that merged head. The last Approve (9554a51d88) predates both merges, so a fresh reviewer (no earlier round on this PR) reviews the whole head; its line is under "Review".
* **Next step:** the ready opener (P-1018) and the tech lead's gate lines (`claude-loving-heisenberg-l00604.pr-comments.md`, P-911); nothing is marked ready by hand.

## Done when; stop after 3 tries
* Each row's check above exits 0 here and fails on main's code.
* `run-suites.sh --only` on the touched areas' suites exits 0.
* The reviewer agent's normal round says Approve on the head.
* Stop after 3 tries on any one bug, then drop it and say why here.

Mutation: QA-365 — remove the `.refine((x) => /[\p{L}\p{N}]/u.test(x), …)` line from `contracts/findings.ts` FindingReason → `check_qa365_reason_words.ts` fails (4/8: "...", "---" and "- - - -" accepted).

Docs read: none (no new library API)

Card unchanged: web-pages, web-runtime and api-cases cards: no entry point, invariant, table or test line changes (the new checks are pure or static and named here).

## Explainer
What changed: a finding's reason must have words; the supplies panel says on the Source box that it needs a page number, before sending; Open a case's name and client login errors go when you change them.
Why: open Minor rows of one kind (validation people meet on a form), the founder's ask of 16 Dec.
What could break: acknowledging, waiving or dismissing a finding with a reason of only punctuation (now refused, by design); Send on "Change the facts it supplies…"; Open a case's errors.

## Checks and results
All on this cloud lane's own copies (never :4400), live AI off, 17 Dec, on the merged head 5d8ff2126f (finisher F5).

**Proof per QA row** (each check run on main 00f07e28a8 with the PR's check copied in, and on this head):

| Row | Check | On main | On this head |
|---|---|---|---|
| QA-365 | `check_qa365_reason_words.ts` | exit 1, 4 passed 4 failed ("...", "---", "- - - -" accepted as reasons) | exit 0, 8 passed 0 failed |
| QA-232 | `check_qa232_supplies_source.ts` | exit 1: `web/src/pages/supplies-source.ts` does not exist on main (no Source check before Send; the refusal comes only after Send, at the panel's foot) | exit 0, 14 passed 0 failed |
| QA-279 (part 1) | `check_qa279_open_case_errors.ts` | exit 1, 1 passed 2 failed (the name's and the client login's refusals do not clear on change) | exit 0, 3 passed 0 failed |
| QA-334 (reason part) | `check_minor_batch_h_browser.cjs` (main's, #7485) | fixed on main by bulk lane H; this PR no longer changes it | not in this PR |

* Mutation (QA-365): `.refine((x) => /[\p{L}\p{N}]/u.test(x), …)` made `.refine((x) => true, …)` → `check_qa365_reason_words.ts` exit 1, 4 passed 4 failed; restored → 8/8.
* `run-suites.sh --only` on the touched areas, 10 suites (findings.ts in contracts makes `--changed` pick every suite; the PR's GitHub check runs the rest), exit 0: check_a24_2_case_list_browser 39/39 (Open a case), check_c45_supplies_release 10/10, check_c45_supplies_browser 29/29 (the supplies panel, Send), check_b112_merge_supplies_browser 7/7, check_c75_findings_api 55/55 and check_c75_findings_browser 28/28 (acknowledge, waive, dismiss), check_m3s4_blocking_api 20/20 (waivers), check_qa232_supplies_source 14/14, check_qa279_open_case_errors 3/3, check_qa365_reason_words 8/8.
* `npm run typecheck`: PASS, no new type errors (api 15 known, 0 new; web 0). `count-any.mjs --against origin/main`: 413, the same as the base. `graph.mjs --check`: exit 0, G1 0, G2 0.
* Walk: the supplies panel's Send and the Open a case dialog are walked by check_c45_supplies_browser and check_a24_2_case_list_browser at their sizes; no new screen.
* Earlier runs (9160c5b0f4, 7398fac6ba, da6199e656): the same suites, exit 0 (git history of this file).

## Review
* Round 1 (`9160c5b0f40f231fc3b4278fa37fcde4eebb29ee`): **Changes**, 1 Important, 3 Nit, 1 Pre-existing (`qa/reviews/claude-loving-heisenberg-l00604.review.md`).
  * Important 1 (QA-232's panel rule drifted from the contract: a soft hyphen or zero-width in "page" refused, over 120 characters let through): fixed in the next commit; the panel now parses with the contract's exported `SupplySource`; the check adds the three cases (14/14).
  * Nit 2 (the Source error inside its label, read twice): fixed in the same commit; the message sits after the label, tied by aria-describedby; a check line.
  * Nit 3 (QA-365's 3 against 5 characters not named as open): named under "Partly fixed rows" with the reason.
  * Nit 4 (QA-334's and QA-279's checks read the source, not the behaviour): kept for these Minors; a browser check per row is a heavier suite than the row; said here so qa's retest walks them.
  * Pre-existing 5 (the providers editor decides a reason error by its words, `/reason|Say why/i`, not `ApiError.field("reason")`): left; a candidate row for the tech lead.

* **Fresh reviewer (whole head 6ea887400e2c536ea97def6aa35b3c32e6de7cca, after the merge of main 00f07e28a8; finisher F5, 17 Dec): Approve**, 0 Important, 2 Nit, 0 Pre-existing; journey 8/10 (`claude-loving-heisenberg-l00604.review.md`, last section). It re-ran each row's check on main and on the head, matching the table under "Checks and results"; walked the supplies panel's Source + Send on an isolated copy (:4486, 1024 px); Open a case's errors and a finding's reason judged on the code, the checks and the suites.
  * Nit 1 (QA-279's and QA-232's wiring lines read the source text): the same as round 1's Nit 4; browser lines go in check_a24_2 and check_c45 the next time those suites are touched.
  * Nit 2 (`supplies-panel.tsx:61`'s `c.source.trim().length < 3` can no longer be true for a line with facts): left, harmless; not worth a new round on a Minor.
  * `Fresh reviewer: Approve 6ea887400e2c536ea97def6aa35b3c32e6de7cca` (REVIEW.md §6); commits after it are this PR's records only.

## Questions
None.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJs4HhhKDNjqf4BN9nj
