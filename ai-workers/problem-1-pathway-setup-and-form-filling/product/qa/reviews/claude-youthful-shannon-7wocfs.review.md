# Review, round 1: claude/youthful-shannon-7wocfs (MINOR-BATCH-R2, runtime lane)

Head reviewed: `bffd867979874239b0a25f67500039570401abbb`, against origin/main `e57e8e959` (`git diff origin/main...bffd867979`).
Rules: root `REVIEW.md` (tags Important / Nit / Pre-existing) and `product/rules/review-judgement-rules.md`.

**0 Important, 3 Nit, 1 Pre-existing**

## What I ran (isolated copies on :4438 and :4439, never :4400 or :4431-4437)
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_minor_batch_r2_browser.ts 4438 xr_studio_rv_mbr2`: **25/25, exit 0** (axe clean on the three dialogs).
* `tsx studio/tests/check_c82_record_browser.ts 4439 xr_studio_rv_c82`: **41/41, exit 0** (it includes the new QA-294 step).
* I did not rerun the mutation (app files reverted to main). I checked it by reading the code instead. Each "pass" step tests something main's code does not do. Main's `plainWhy` matched only "is not" and replaced no keys. Main's `useAction` always raised a toast. Main had no `[data-load-refused]`. Main's channel label covered only the name. Main's `aria-label`s had no filing. So each step would fail on main, which agrees with the PR's 12/19 and 28/30.

## Claims checked
| Claim | Result |
|---|---|
| QA-139: `plainWhy` also matches "are not in the executable set" (`fill-case.ts:101`) | Holds. The only "are not" reason the filler writes is `p5/transforms.ts:366` (North American number parts). |
| QA-171: a fact key inside a reason is named by its question (`fill-case.ts:97,103`), in both callers (`fill-case.ts:315`, `case-prepare.ts:650`) | Holds for the reasons that carry keys: `transforms.ts:247` (m[3]), `:263-264`, `:329`. Prefix coverage: see N2. |
| QA-286: the refusal shows inside the three Demo load dialogs (`App.tsx:283,294,304`), the toast is suppressed (`errorsInPlace`), and Cancel, Escape or a close resets it | Holds. Each of the three actions renders `error.message` in a `Notice tone="danger"` (`role="alert"`, `controls.tsx:173`). Nothing calls these actions outside their dialogs (the menu trigger only reads `isPending`, `App.tsx:260`). So the hidden toast is never the only place the error shows. |
| QA-297: Case team errors show only under their field (`team.tsx:92-94`) | Holds. All three `mutate` calls pass `onError: onErr(...)` (`team.tsx:109,121,131`). `onErr` puts any error without a `userId` or `reason` field (403, 409 `refused`, Zod errors on other fields) under the reason or add field as `e.message`. The `userId` field errors (`api/src/team.ts:74,96`) render under the select (`err.repUser`, `err.addUser`). The end-officer call never gets a `userId` field error. No path hides an error. |
| QA-294: unique accessible names that start with the visible words (`submission.tsx:141,148`) | Holds. Tests that use the old names: `check_c82_record_browser.ts:151` was updated. `:167` matches "Add Sample Spouse E’s UCI" as a non-exact substring, so it still finds the longer name. No other test or journey (`tests/journeys/j_77.ts:109` uses a field label, not the button) matches these buttons. |
| QA-328: the whole option is one `<label>`, and `aria-labelledby` keeps the radio's name (`item-channels.tsx:153-164`) | Holds. The label holds only spans, so there is no nested interactive content. Clicking the words of a disabled or recorded option selects nothing, and the pointer cursor is off for those options. Keyboard behaviour is unchanged (the radio group, `check_c116_channels_browser.ts:68,185`). The note is still the description. |
| No-code closures QA-132, QA-133, QA-166, QA-167 (`qa/BUGS-CLOSED.md`) | Honest. Each row names its check and the main SHA, and says provisional until qa confirms. QA-167's "Confirm stays clickable" part is proved by the earlier QA-446 check (`tests/qa/check_qa446_confirm_rule.cjs`), which the row cites by bug number. This PR's step only proves the "no key in titles" part. That is acceptable as worded. |

## Findings
**N1 · Nit · wrong run instructions** · `studio/tests/check_minor_batch_r2_browser.ts:13`. The usage line (`tsx studio/tests/check_minor_batch_r2_browser.ts 4436 …`) fails as written. The file imports `api/src/fill-case.ts`, and tsx without the api tsconfig stops with "Parameter decorators only work when experimental decorators are enabled" (I reproduced this from both `prototype/` and `studio/`). The suites pass `--tsconfig $S/api/tsconfig.json` (`product/tools/run-suites.sh:159`), so CI is not affected. Fix: add `--tsconfig studio/api/tsconfig.json` to the usage line, the PR body and the `BUGS-CLOSED` proofs.

**N2 · Nit · closed-list regex (it both misses keys and catches words that are not keys)** · `studio/api/src/fill-case.ts:97` (`FACT_KEY`).
* It misses keys: the c1-v3 release (`p3/releases/c1-v3/configuration.json`, loaded by Demo › Start With an LMIA) has `document.in_english_or_french` and `document.translator_is_canadian_certified`. A step that names one of these in "X equals Y" or a tick rule would still show the key.
* It catches non-keys: the reasons that quote a person's own value (`transforms.ts:274` "not a country: …", `:391` `"…" is not in the box's option list`) would turn a value such as `info@employer.ca` into "info@the answer it names".

No real fixture shows either today. Fix: replace a match only when `nameOf` knows the key, or build the prefix list from the fact registry, with `document` added either way.

**N3 · Nit · same reason in different words on two screens, untested caller** · `studio/api/src/case-prepare.ts:650` against `fill-case.ts:315`. For a fact nobody is asked about, Prepare application falls back to the box's caption (`captionOfFact`). Ready to file does not, so the same reason reads "the answer to “<caption>”" on one screen and "the answer it names" on the other. No step reads Ready to file's `byHand` words: the copy step only reads `GET /runtime/form-copies/:id`. Fix: pass the same caption fallback (the frozen boxes' captions are in `x.snapshot.factsJson`), and add one `ENGINE` assertion on the Ready to file response.

**P1 · Pre-existing · engine words on screen** · `studio/web/src/pages/preview.tsx:167`. The author's Preview table prints `b.why` raw (from `api/src/fill.ts`), so "step "…" is not in the executable set" and similar engine words reach the author. `plainWhy` is not applied there. This is not from this PR. It is for a later screens row (whether a "Field" column showing keys is intended for authors is a separate question).

## Questions (left-out work, for the Lead's rows)
* QA-139 and QA-151 records are left to qa's #6898. I agree with the builder that QA-139 still happened on main for IMM 5257, which C7.7-17 does not read. The Lead decides which PR closes the row.
* QA-171's count part ("5 facts to answer or confirm" beside a draft copy) and QA-168 (needs the immigration expert, none booked, P-541) stay open with their questions. Both are correctly left out.
* `tests/qa/check_qa_vv_1102_probe.ts`: its QA-151 line also refuses the product's own "not valid JSON". This is left to qa and needs a qa row.

## Journey test
Not run as a separate journey-test report. There is no screen item (`screens/NN`) for this batch, and the brief limits my writes to this file. The scripted walks above (1440 px, axe WCAG 2.2 AA on every dialog touched) cover the changed flows. There is no journey score for this check.

Reviewer: Approve bffd867979874239b0a25f67500039570401abbb

## Round 2 (diff only: `git diff bffd867979..cf68334acb`, REVIEW.md §6)
**0 Important, 0 Nit (new), 0 Pre-existing (new)**. Round 1 had no Important finding. The Nits:
* **N1: fixed** in cf68334acb (`check_minor_batch_r2_browser.ts:13`, and the PR body). The usage line now passes `--tsconfig studio/api/tsconfig.json`, the flag round 1's working run used.
* **N2: fixed** in cf68334acb (`fill-case.ts:98`). It now covers `document.` keys. The lookbehind `(?<![@\w.-])` and the lookahead `(?![\w@-])` keep it off e-mail addresses and domain names. I probed the regex with node:
  * "info@employer.ca, x" and "see www.application.gc.ca" stay as they are.
  * "employer.ca-x" and "a-person.x" stay as they are.
  * `document.in_english_or_french`, `(person.x_y.z)` and `case.b,` are still replaced.
  * A key at the end of a sentence ("person.a is not confirmed.") is still replaced.
  * The two new word steps in the check (`check_minor_batch_r2_browser.ts:48`) would fail with the round-1 regex.
  * What is left is small: a bare domain typed on its own ("employer.ca") is still read as a key. That is acceptable for a reason that only quotes a person's value.
* **N3: not fixed, accepted.** The builder's reason: the reason never shows a key either way, and the follow-up is named in the PR body. A Nit does not block.
* **P1:** left to a screens row, as logged.

I did not rerun the browser walks: the diff changes only the regex, one words step and a comment. The coordinator is rerunning `check_minor_batch_r2_browser` on :4436.

Reviewer: Approve cf68334acb1d15c89c1e95122566435968dcc80e
