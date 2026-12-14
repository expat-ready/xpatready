# Review: WORDING-RUNTIME-FORMS (runtime lane, copy only), round 1

Branch `claude/runtime-wording-forms`, head `50ee2930365fd165e075ee70d37f05b17cce4236`, diff `origin/main...50ee2930`.
Reviewer: a fresh context that did not build it. Rules: root `REVIEW.md` (severity, rounds), `screen-review` and `journey-test` skills.

**1 Important, 3 Nit, 1 Pre-existing**

**Verdict: Ship after fixes**: one Important, a small one: a read-only person is told to prepare a new retainer.
Not a risky PR (REVIEW §5): no money, permissions, schema or CI change. Journey score **8/10** (pass, no 0): `journey-test-reviewer-2026-12-14.md`.

## What I ran
* `npx tsx tests/check_wording_runtime_forms.ts`: 9/9, exit 0.
* An isolated copy `rev_wrf` on :4431 (never :4400), stopped afterwards: `tests/check_fo5sd_declined_browser.ts 4431`: **20/20**
  (the browser suite the PR changed; axe 0 serious at 1440 and 375; the read-only person gets no next-step line and no Edit).
* My own walk (scratch Playwright, owner and READ_ONLY, 1440 and 1024): declined, then Edit, then the hint and Save; withdrawn, then the link. Results are in the journey report.
* Word counts and you/they output of the four new DRAFTED wordings (scratch script against `clientQuestion`).

## Findings
1. **Important: wrong-role prompt (missing permission gate).** `web/src/modules/front-office/retainers/retainer-page.tsx:158`: the
   QA-854 link reads "Open prospect P-00002 to prepare a new retainer" to a READ_ONLY person. Walked: READ_ONLY on a
   withdrawn retainer at 1440 and 1024 saw the link. The gate is `r.mayChange`, which is visibility only (`service.ts:522`,
   `visible(ctx, id, true)`), not the right to prepare. The same page keeps the "Edit makes version n" line from people who
   may not edit (`declined.tsx:36`, "review I1: only to who may edit", proved by fo5sd's read-only line). The prospect card
   offers Prepare only on `can(me, R_KEY.draft)` (`retainer-card.tsx:40`). Fix: add `&& can(me, R_KEY.draft)` to the
   condition, or word it "Open prospect P-…" for someone without that right. Add a test line: the read-only person sees no
   `[data-withdrawn-prospect]`, which fails if the gate is removed. Root cause, not symptom, once gated.
2. **Nit: date format drift.** `web/src/pages/client-words-copy.ts:3` `acceptedDay`: `toLocaleDateString("en-GB", {month:"short"})`
   gives "13 Sept 2026" in September (checked: Node ICU 78.3). The team writes "Sep", and `platform/terms/contract.ts:30`
   already adds `.replace("Sept", "Sep")`. Fix: the same replace, plus one test case for a September date.
3. **Nit: one name for one thing; meaning drift.** `engine/runtime/client-words.ts:122` `case.visit_contact_relationship`:
   the official "person or institution" becomes "person or place". The question just above it in the same row
   (`setup_visitor_visa.ts:74`) says "person or organisation". Fix: "How is the person or organisation you will visit in
   Canada related to you?" (14 words). Hard-coded "you" is right here: case-level facts are always asked as self (`case.ts:471`, role "case").
4. **Nit: unfilled evidence.** PR body `qa/reviews/claude-runtime-wording-forms.pr-body.md:41` ends in the placeholder
   `SUITES_RESULT`, so the Done-when clause "the touched pages' suites pass" has no recorded result. Fix: write the result.
   (I ran fo5sd: 20/20. The rest go through CI `pr-suites`.)
5. **Pre-existing: date format drift.** Many `en-GB` short-month dates in `web/src` show "Sept" (for example
   `modules/platform/audit/contract.ts:84`, `tasks/contract.ts:135`). Only `terms/contract.ts:30` corrects it. This is for a later row, not this PR.

## The points I was asked to check
* **Four DRAFTED wordings** (`client-words.ts:103,121,122,126`): all 20 words or fewer (20, 14, 14, 15; MAX_CLIENT_WORDS = 20,
  the library refuses more at `library-client-words-seed.ts:72`). Each is labelled Sample by the table's header (P-170).
  - The violent-group one is word for word the same as its two sister facts. It reads "Have you" and "Have they".
  - The child one uses `{them}`: "related to you" and "related to them" (never "to they"). Its meaning is kept.
  - `case.subject_is_principal_applicant` is case-level, so it is always "you". QA-400 already retired it from being asked.
    These words are harmless and keep the official meaning.
  - On `case.visit_contact_relationship`, see finding 3.
* **`supportReasonOf`** (`audit/contract.ts:40`): it returns a trimmed string or null and is rendered as a React text
  child (`activity-log-page.tsx:51`), so nothing in it can run as HTML. Only the server writes `detail.supportReason`
  (`observability/hook.ts:51`). The reason was already visible to the same readers under the raw "Advanced" detail. Safe.
* **Save hint**: shown only while `!changed`, inside the edit form. Walked: disabled Save with "Change something above to
  save version 2." The hint goes and Save turns on after a change. Read-only users never reach the form. Correct.
* **Withdrawn link**: right state (WITHDRAWN only, with a prospect), wrong people (finding 1). Keyboard reaches it and Enter opens the prospect.
* **Client-words preview** (`client-words-copy.ts:6`, panel `:47-48`): "The client reads:" shows the stored text. A typed
  or refused text appears only on its own line, "Preview of your change, not yet accepted:", and only when it differs from
  the stored text. That fits qa's own check `check_qa1160_qa1164_m3_ui.cjs:52-53`, which reads the "The client reads:" `<p>`.
* **Dates**: "13 Dec 2026" (P-407), except September (finding 2). UTC is used, as `audit/contract.ts:84` and `terms` do.
* **Going cold** (QA-894): `openDays` really is the firm's setting n (`going-cold.ts:36`), so "n or more" is true. Every other screen
  is unaffected: the only use is `follow-ups.tsx:69`.

## Does each test line prove its fix?
* WRF-1 (you/they, no staff words, no "to they"): proves it. Reverting `{them}` or removing a key fails it.
* WRF-2 QA-802, QA-889, QA-894: proved through the pure helpers. The activity-log wiring is only a source grep for `data-audit-reason`. That is acceptable for copy.
* WRF-3 and WRF-4 QA-1144 (a): **source greps**. They prove the words exist, not when they show. The browser suite and my
  walk cover the declined text and the hint's state. No test covers who sees the withdrawn link (finding 1 asks for one).
* WRF-4 QA-1163: proves both the preview split and the date. A mutation back to `toLocaleDateString()` fails it.
* Every line fails on main (the imports are new). I re-did none of the mutation runs. The PR's notes match what the assertions read.

## Could not check
Activity-log reason and the client wording panel in a browser: no support session or configured checkpoint loaded; pure lines only.
Assessment History and Going cold were not walked. BIC scorecard (EXPERIENCE §6): N/A. This is a copy row spread over pages, not one
case-side screen, and there is no concept.md. D1–D20: N/A for the same reason. D17 and D20 stay with the founder.
Graph (P-86): no new page, route or capability. The PR reports `graph.mjs --check` exit 0, and I did not re-run it.

## Questions (left-out work, P-582)
The PR body lists QA-358, QA-108, QA-1119, QA-1143, QA-1144 (b, c), QA-1116 and QA-891 as skipped because open PRs hold their files.
The tech lead should keep a row for the follow-up PR.

**Verdict: Block** until finding 1 is fixed (REVIEW §4 calls this "Changes").

Reviewer: Changes 50ee2930365fd165e075ee70d37f05b17cce4236
