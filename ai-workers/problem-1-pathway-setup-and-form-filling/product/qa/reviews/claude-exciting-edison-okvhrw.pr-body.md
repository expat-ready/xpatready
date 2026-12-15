**What and why.** QA-1127 (UX · Major; PL-17; BIC-19: "client pages hold at most five inputs per page"). The tech lead (Lead 3, 15 Dec) set the bar: every client part holds at most 5 answer boxes, part 1 included; the number of parts is not a bar. On main, PL-17 cut the client's parts by **questions**. That let one part hold an address (7 boxes) and 3 more questions: 10 boxes. QA's every-part check on main faf4ac0629 found 35 of 105 parts over 5, the worst at 16.

Now the parts are cut by **boxes**, counted as the client's page draws them (shared contract, `contracts/runtime.ts` `clientBoxes`):
* A date counts 3, a month 2, a phone 2, a name 3, each choice of a "choose all" 1, anything else 1.
* An address over the cap is asked in two parts. The first shows street number, street name, apartment and city; the next shows province, postal code and country. The legend reads "(1 of 2)" and "(2 of 2)".
  * Each half saves the whole answer: drafts hold all the address's parts.
  * Each half shows only its own boxes' problems; "Enter the country." is on the second.
  * The view's totals, checks, "Still needed", the pre-qualification result and the link page's list read the first half only.
* A relative the forms describe (a parent) is cut like a person; each relative was one part before. Their parts are still named by who they are ("Client A's father (1 of 3)"), never by the release's shared section title (round 5).
* A list whose entry is over 5 boxes continues in a later part. An employment entry is 9 boxes, cut as 5 then 4.
  * The first part keeps the list: add an entry, remove one, "none apply".
  * The later part (key `<group>~e<n>`, contract `list_piece`) shows the same entries' other questions, with no list controls. With no entry yet, it says entries are added in the part before.
* The parts are still cut once, with no answers given, and never move while the client answers (QA-388).

**Plan.** `engine/runtime/client-parts.ts`: the cutter weighs each question by its boxes, cuts addresses into pieces and cuts lists into pieces. `contracts/runtime.ts` (shared contract, additive):
* `ADDRESS_BOXES`, `ADDRESS_NEEDS`, `clientBoxes`;
* `ViewQuestion.piece` and `ViewSection.list_piece`.

`engine/runtime/case.ts`: one list of required address parts, and the pre-qualification result lists an address once. Web:
* `questionnaire.tsx` draws only a piece's boxes and hides the list controls on later list pieces.
* `scope-tag.tsx` and `link-page.tsx` list an address once.

**Checks and results** (each command and its exit code):
* `npx tsx studio/tests/runtime/check_qa1127_client_boxes.ts`: 32/32, exit 0 (tests 9 to 11 added in rounds 4 and 5).
  * On main it fails with exit 1 (no `clientBoxes`).
  * Mutations: count every question as 1 box, and lines 1 and 2 fail. Route every problem to piece 1, and line 4 fails.
* `npx tsx studio/tests/runtime/check_pl17_grouping.ts`: 32/32, exit 0. Two old rules changed with the bar: "one part per relative" and "a list is one part".
* QA's `tests/qa/check_qa1127_client_parts.cjs` (from claude/modest-tesla-snpwwf, not in this PR), on an isolated copy with the configured checkpoint, as Client A at 375 px. It opens every part by `?part=n`.
  * On `6e1441cd03`: **200 parts, 0 over 5 boxes, most 5**, 3/3, exit 0.
  * A re-run on the head after review round 1 follows in a comment.
* eslint on the changed files: exit 0. `count-any`: 413 (base 413). `utc-day-check.py`: ok. `product/tools/typecheck.mjs`: no new type errors (15 known), web 0.
* Browser suites (`check_pl17_grouping_browser.ts`, `check_qa445_every_part_browser.cjs`, `check_c44_question_types_browser.cjs`, `check_pl16_client_words.ts`, `check_qa441_next_not_done_browser.cjs` by `run-suites.sh --only`): results follow in a comment.

Mutation: count every question as one box in clientBoxes -> check_qa1127_client_boxes.ts fails (exit 1)
Mutation: route an address problem to piece 1 always -> check_qa1127_client_boxes.ts fails (exit 1)

**Before and after:** before, "Part 1 of 105" showed an address of 7 boxes plus 3 questions. After, at 375 px:
* Part 34 shows "Current mailing address (1 of 2)": street number, street name, apartment, city.
* Part 35 shows "(2 of 2)": province, postal code, country, then the e-mail address.
* A later list part shows its entries' other questions, or "No entries yet: entries are added in the part before this one."

**On the demo:** as Client A, open the questionnaire. No part shows more than 5 answer boxes. "Current mailing address" is asked over two parts.

**Cost:** US$0 (no model call; live AI off).

**Risk:** medium.
* The client's questionnaire gets more parts: 200 instead of 105 on the checkpoint.
* A part key of a saved link `?part=n` changes number.
* Answers, forms and staff views are unchanged.

**How to revert:** revert this PR.

**Explainer**
What changed: the client's questionnaire holds at most 5 answer boxes on every page; a long address and a long list entry go over two pages.
Why: QA-1127 (Major), BIC-19.
What could break: a test that expects one part per parent or one part per list.

**Questions** (each with your recommendation):
1. For the tech lead: some cases still go over 5 boxes.
   * A list with **two or more entries** shows every entry on each of its parts, for example 2 jobs × 5 boxes.
   * A "choose all" with **more than 5 choices**.
   * An **address inside a list**.

   None is in the checkpoint's data. One page per entry would change the part total when the client adds an entry, which breaks QA-388. Recommendation: accept these three as the bar's exceptions and record them in BIC-19. The other option is a follow-up row for one page per entry, with "Part n of N" counting entries.

**Review round 4** (Lead's go, I1 and I2 only), commit c8339f4501:
* I1: the Preview and the Questionnaires chips count an address asked in two parts once (`engine/runtime/question-count.ts` skips a later piece). Test 9: 4 questions count 4.
* I2: each address format problem shows on the part that holds its box. `engine/field-format.ts` `formatProblems` names the part; the answer carries it as additive `problem_parts` (`contracts/runtime.ts`); `client-parts.ts` routes by it. Test 10: a Canadian postal code problem is on the second part only.

**Round 5** (Lead's go, the red suites only). Root cause of each, and what changed:
* `fast`: `check_qa1127_client_boxes.ts` ended on a bare `summary()`, so a FAIL line never failed it. It now ends with `process.exitCode = summary() ? 1 : 0`.
* Part 9, QA-439 (`check_qa439_question_order_api.ts`): **code**. The cutter moves a screening question (date of birth, marital status) into its section's first piece, but parts were then sorted by their first question's place in the section, so `personal_details~2` (the 3-box name) came before the date of birth. A screening question now sorts at its section's start (`client-parts.ts`). Pure test 11 (fails without the fix).
* Part 16, CP1 F2 (`check_cp1_stillneeded_family_browser.ts`): **code**. A parent cut like a person took the release's shared section title ("Your parent 1 (mother or father) (2 of 3)"), so the client could not tell the father's part from the mother's. Their parts are named by who they are again. `check_pl17_grouping.ts` line "2 fail" now checks that name (it checked the old section titles).
* Part 9, QA-446 (`check_qa446_confirm_counts_browser.ts`, 21 of 354 refused): **check stale**. Its loop answers each question of the client's view read once, with `expectedId: null`. An address over 5 boxes is listed in two parts, so the second save of the same answer was refused (409, already answered); 17 and 21 refusals are the addresses. It now answers a question once (skips `piece.index > 1`); every question is still answered and every refusal still fails it.
* Part 17, R1c (`check_runtime_r1c.cjs`): **check stale**, plus one small **code** fix it found.
  * "Your visit" holds two 3-box dates, more than 5 answer boxes, so it is asked in two parts: purpose and start date, then end date and money (BIC-19, the point of this PR). The check requires exactly "Your visit (1 of n)" and "(2 of n)", and walks them in that order.
  * The list of people to visit is 9 boxes an entry, so an entry's address is asked in the list's next part. The walk fills the name and relationship, then the address on the next part, which has no list controls. Every later part number moves on by 2.
  * Both visit checks ("ends before it starts", "money is 0") still show on the part where the end date and the money are.
  * Code: "Each entry asks" on a list's first part named only that part's questions, so the client was not told an entry also asks the address. It now names every question of an entry, the later parts' included (`questionnaire.tsx`).
* Part 17, R1d review m6 (`check_runtime_r1d.ts`): **check stale**. Its list of the principal's groups took every section with a `group`, which now includes a list's later piece (`<group>~e2`); that key is not a group, so Confirm section answered "No such section". The list now takes a group's piece 1 only. The confirm and answer routes are unchanged; the client's page never sends a later piece's key (its list controls are on piece 1).

Card unchanged: the web-runtime card's entry points, invariants and tests do not change (a piece reads "(1 of 2)", never "box").

**Done when:**
* QA's every-part check passes on the head: no part over 5 boxes.
* The new pure check passes and fails on main.
* CI is green, and a fresh reviewer has approved the exact head.

Duplicate check: open PRs naming QA-1127. #7198 (qa) only retests it, #6805 is merged (CP1-PORTAL-Q), and none changes `client-parts.ts`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKJrsCzjUrucsUmq4Uc
