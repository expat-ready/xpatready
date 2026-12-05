# AS-2c review, round 7 (diff only): PF-Fp C4 fix

**PR:** #5102 (AS-2c, "Share with client" API) · branch `claude/funny-gauss-hsh1ns` · head `eb30e0b0a9ec03f2b1c967692e03adcb1f31271c`
**Scope:** only `git diff 7b333cd462 eb30e0b0a9` (7b333cd462 approved in `review-r6-contract.md`); root `REVIEW.md` rules. Four files, +10 / -11.
**Reviewer:** reviewer role (agent), 5 Dec 2026. No journey run: this diff changes no screen or user path (the demo and CI already used `docxTextPdf`; only the unset-in-demo `DOCUMENT_PDF=gotenberg` branch is gone), so the round-1 and round-2 journey scores stand.

**Summary: 0 Important, 1 Nit, 0 Pre-existing.**

## What the diff does
* `api/src/features/front-office-assessment-share.ts:13-16`: the import of `render/gotenberg.ts` and the `DOCUMENT_PDF === "gotenberg" ? pdfFromEnv() : docxTextPdf()` choice are gone; the PDF token is always `docxTextPdf()`.
* `api/src/front-office/assessment/share.ts:44`: the token is renamed `SHARE_DOCUMENT_PDF` to `SHARE_PDF`. Its value stays `"FO_ASSESSMENT_SHARE_PDF"`, so nothing else that injects by string changes.
* `tests/check_as2c_client_copy.ts:58,93`: the rename is applied.
* Comments in the feature file, `share.ts:17` and `client-copy-template.ts:117` are updated.

## The questions asked
1. **Was dropping the Gotenberg option a behaviour loss that a decision or test relied on? No.**
   * `DECISIONS.md` has no AS-2c row. The AS-2c row in `BACKLOG.md:916` never mentions Gotenberg or `DOCUMENT_PDF`: it asks for "the PDF's text" checks, which `docxTextPdf` serves.
   * No test outside `check_pffp_pdf.ts` names Gotenberg (searched `prototype/studio/tests`).
   * The option existed only in this PR (pr-body "Rendering" and Question 2). The demo and CI never set `DOCUMENT_PDF`, and `start.sh` runs no container (C4's own reason), so nobody could reach the branch. Behaviour in the demo and CI is unchanged.
   * The rule the old code broke is PF-Fp's C4 (Word to PDF: "only FO-5p part 2 wires `pdfFromEnv`"). Taking the branch out fixes the **root cause**. Renaming the token alone would only have hidden the symptom, and the diff does more than that.
2. **Is the rename complete? Yes.** `git grep SHARE_DOCUMENT_PDF eb30e0b0a9` finds nothing anywhere in the repository, including `product/`.
3. **Does anything else still match C4? No.** I ran the C4 regex `/render\/gotenberg|DOCUMENT_PDF|GOTENBERG_URL/` over `api/src`, `web` and `start.sh` at head. It matches only `render/gotenberg.ts`, which C4 exempts, and `api/src/front-office/MODULE.md:8`, which C4's walk skips because it reads only `.ts|.tsx|.sh|.mjs|.yml`. I ran `npx tsx tests/check_pffp_pdf.ts` at head: all four C4 lines PASS, including "no app file and not start.sh wires Gotenberg". The builder's other evidence (check_as2c 39/39, features registry 27/27, port contracts, typecheck, eslint) is consistent with a rename-only test change. I did not rerun the database suites, as the brief asked.

## Findings
1. **Nit** (bug class: comment claims an owner that does not exist). `client-copy-template.ts:117` says "The real converter replaces it in FO-5p part 2". The feature header (`front-office-assessment-share.ts:2`) and `share.ts:17` say the same. But FO-5p (`BACKLOG.md:357`) is the retainer-agreement preview. Its row has no client-copy line, and "part 2 wires `pdfFromEnv`" is only C4's wording for the retainer side. As written, no row owns a real PDF for the client copy. **Fix:** say "a later row wires the real converter (see Question 2)". Or, if the tech lead wants FO-5p part 2 to cover it, add the client copy to that row (see Questions).

## Questions (left-out work, REVIEW.md §1)
* The client copy now has no path to a real Word-to-PDF converter. The tech lead should add an X-row, or a line on FO-5p part 2, for "bind `pdfFromEnv()` to `SHARE_PDF` once Gotenberg is wired". This also changes the facts behind pr-body Question 2.

## Product text that is now untrue (the builder should fix it; not a finding: records)
* `product/screens/AS-2c/pr-body.md:20`: "with `DOCUMENT_PDF=gotenberg` it is PF-Fp's Gotenberg". **No longer true.** It should say the copy's own text PDF is always used and the real converter is a later row.
* `pr-body.md:21`: "otherwise it is the copy's own text PDF". Drop "otherwise".
* `pr-body.md:80`: deviation 2, "in place of PF-Fp's fake outside Gotenberg". It should say "in place of PF-Fp's fake (Gotenberg is not wired here: PF-Fp C4)".
* `pr-body.md:86`: Question 2, "outside Gotenberg (demo and CI)" and "With `DOCUMENT_PDF=gotenberg`, Gotenberg is used." **The last sentence is now false.** Restate the question: is the text PDF acceptable until a row wires the real converter?
* The earlier review and journey records (`review.md:82`, `review-r2.md:54`, `journey-test-reviewer-2026-12-05.md:64`, `journey-test-reviewer-2026-12-05-r2.md:52`) list "the Gotenberg path" as not tested. Those were true when written and stay as history.

Reviewer: Approve eb30e0b0a9ec03f2b1c967692e03adcb1f31271c

Verdict: Approve eb30e0b0a9ec03f2b1c967692e03adcb1f31271c
