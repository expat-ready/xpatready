# PR comments staged by the runtime lane (P-1018: posted by nobody; read by reviewer-gate and the Lead)

Reviewer: Changes 50ee2930365fd165e075ee70d37f05b17cce4236

Reviewer: Block 1744f2a4a294c51de4766ce21e52a4ce98808de8

Fresh reviewer: Approve f72e45566f78f18170ab46f5fda1c87f9e53568a

## Fresh reviewer's notes (whole head f72e45566f78f18170ab46f5fda1c87f9e53568a; rounds 1 and 2 are in screens/WORDING-RUNTIME-FORMS/review.md)


---

## Fresh reviewer (whole head, REVIEW.md §6): `f72e45566f78f18170ab46f5fda1c87f9e53568a`

**0 Important, 3 Nit, 0 Pre-existing**

A fresh context with no earlier round on this PR. I read the whole diff (`git diff origin/main...f72e45566f`) and the bug rows and formed
my view before reading the rounds above. Not a risky PR (REVIEW §5): the one permission point is a display gate, and it matches the
prospect card's own gate.

### What I ran
* `npx tsx tests/check_wording_runtime_forms.ts` (from `prototype/studio`): **10/10**, exit 0. `npx tsx tests/qa/qa_pl16_wording.ts` (qa's own check for QA-1064 and QA-1065): **4/4**.
* A scratch script against `clientQuestion` for the four new DRAFTED keys as "you" and as "they": 20, 15, 14 and 14 words (the limit is 20). The violent-group question reads "Have you" and "Have they".
  The child question reads "related to you" and "related to them". `case.*` keys are always asked as self (`engine/runtime/case.ts:408,471`: the case subject has role "case"), so the hard-coded "you" in `client-words.ts:122` is right.
* Artefacts: `git ls-tree f72e45566f -- var` is empty. The diff has only `.ts`, `.tsx` and `.md` files: no screenshot, log or binary (the round-2 Important is closed).
* No app copy. This clone has no local PostgreSQL cluster (`start.sh` needs `cloud-setup.sh`), so I did not walk anything, and :4400 was never touched.

### Each point checked
* **Plain, correct, does what its bug asks.**
  - QA-802: the opened line shows "Reason: …". `supportReasonOf` returns a trimmed string or null, rendered as a React text child (`activity-log-page.tsx:51`), so it cannot render as HTML.
    The server alone writes it (`audit-event.ts:67`), and the same readers already saw it in the raw detail. The new `COPY.sessions` sentence matches the page, which marks those lines with a "Support session" pill (`:273`).
  - QA-889: "History (1 run)", "(3 runs)", "(20+ runs)".
  - QA-894: `openDays` really is the setting `n` (`api/.../going-cold.ts:36`), so "7 or more open days" is true.
  - QA-853: "Edit makes …" on the page and in both tips. No "Edit and resend" is left in UI text; it remains only in two code comments.
  - QA-852: the hint shows only while `!changed`, beside the disabled Save, inside the edit form.
  - QA-1163: "The client reads:" now shows the stored text. Typed or refused words show only on a labelled "Preview of your change, not yet accepted" line. The date reads "13 Dec 2026" and "3 Sep 2026" (P-407, dates in words).
  - QA-1144 (a): "must be more than 0" is true for 0 and for -500.
* **Permissions.** The withdrawn link (`retainer-page.tsx:158`, `retainers/contract.ts:50`) needs WITHDRAWN, `mayChange` and `agent/retainer:draft`. That is the same right the prospect card's Prepare asks (`retainer-card.tsx:40`).
  `mayChange` (`service.ts:522`) does not depend on status, so the link does show to an owner on a withdrawn retainer. The save hint sits inside the form, which needs `mayEdit`.
* **Tests prove each fix.** Every line fails on main because the imports are new. The helpers are pure and asserted. The page wiring is pinned by source matches: weak, but enough for copy. The round-1 browser walk and the fo5sd suite cover the retainer states.

### Findings
1. **Nit: one spelling for one word (inconsistent copy).** `engine/runtime/client-words.ts:122` says "organisation". The same table says
   "organization" at `:94`, `:111` and `:112`, so one client questionnaire uses both spellings. The round-2 fix for N2 brought this in. Fix: "organization".
2. **Nit: meaning broadened (drafted wording).** `client-words.ts:121` shortens the official "common-law partner" to "partner". On IRCC forms, "conjugal partner" is a different status from common-law partner.
   Fix: "…not their spouse, common-law partner or dependent child?" (16 words). Low impact: QA-400 no longer asks this key.
3. **Nit: day of a timestamp in UTC (date off by one).** `web/src/pages/client-words-copy.ts:3`: `acceptedDay` formats an instant in UTC. In India, a wording accepted
   before 05:30 IST reads as the day before. The old `toLocaleDateString()` used the viewer's own day. This follows `platform/terms/contract.ts:30`, so it is left as a Nit.
   Fix: drop `timeZone: "UTC"`, and make the test pass a midday timestamp (as `runtime/document-reads.tsx:20`, "in the viewer's own time zone").

### Earlier rounds
I1, N1, N2, N3 (round 1) and the round-2 Important (committed screenshots) are all closed at this head. I found nothing that repeats them.

### Journey score
**8/10 (pass, no 0), carried over, not re-walked.** The round-1 walk (`journey-test-reviewer-2026-12-14.md`, isolated :4431) is still the evidence.
Since then the code has changed only by the permission gate (proved by its pure line), "Sep" and one wording, so no journey step reads differently.
Not re-tested: the activity-log reason and the client wording panel in a browser, a real screen reader, and an intended user (D17 and D20 stay with the founder).

### Questions (left-out work, P-582)
* `tests/runtime/setup_visitor_visa.ts:291` seeds the funds check with `on conflict do nothing`. A database seeded before this PR (the :4400 demo, if it was) keeps the old "is 0" message until it is reseeded.
  The tech lead decides whether QA-1144 (a) closes on merge or on the next reseed.
* The skipped bugs in the PR body (QA-358, QA-108, QA-1119, QA-1143, QA-1144 (b, c), QA-1116, QA-891) need the follow-up row the builder names.

**Verdict: Approve.** No open Important.

Fresh reviewer: Approve f72e45566f78f18170ab46f5fda1c87f9e53568a

## 17 Dec, after the merge with main
Reviewer: Approve f193c57296bc358b77897f04497867e172a085ea

For the tech lead: the PR title on GitHub still names "follow-ups"; the body file's Title line now reads "assessment history" (the going-cold words are main's after the merge). A lane cannot edit the PR, so please set the title from the body file.

Question for the tech lead: I tried the three remaining steps on #7007 myself (LR-176), and the lane's REST rule (P-911) refused each one. There is no built-in browser in this cloud session. The refusals, word for word:

1. Title (`gh api -X PATCH repos/expat-ready/xpatready/pulls/7007 -f "title=…"`): "Rule P-911 (lane REST): only `gh api -X POST <path> ...` is allowed for a write (no --method, PUT, PATCH, DELETE)."
2. Ready (`gh api -X POST repos/expat-ready/xpatready/pulls/7007/ccr/ready_for_review`): "Rule P-911 (lane REST): `repos/expat-ready/xpatready/pulls/7007/ccr/ready_for_review` is not one of the two allowed paths (repos/expat-ready/xpatready/pulls, repos/expat-ready/xpatready/issues/<n>/comments)."
3. Label (`gh api -X POST repos/expat-ready/xpatready/issues/7007/labels -f "labels[]=review: approved"`): "Rule P-911 (lane REST): `repos/expat-ready/xpatready/issues/7007/labels` is not one of the two allowed paths (repos/expat-ready/xpatready/pulls, repos/expat-ready/xpatready/issues/<n>/comments)."

Each refusal ends: "everything else (labels, ready, merge, gate lines) goes in the comments file for the Lead (product/qa/reviews/<branch>.pr-comments.md)". The comments file has these three steps.
Title to set: `runtime: WORDING-RUNTIME-FORMS — plain words in client questions, retainers, activity log, assessment history and the client wording panel`. The approve line is above: `Reviewer: Approve f193c57296bc358b77897f04497867e172a085ea` (round 3 on 6892d8413e, the BK-16 fixture re-capture, approved below).


## 17 Dec, round 3 (Lead allowed)
Reviewer: Approve 6892d8413e080939c0b0186ac4d249f725c09315

## 17 Dec, round 4 (Lead allowed, 12:44 IST)
Reviewer: Approve 23dfa88a7d6385eb0d24c8a57ca3589fa61c9f43 (posted by the reviewer itself, https://github.com/expat-ready/xpatready/pull/7007#issuecomment-7798240788)
