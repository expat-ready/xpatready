Title: evidence: PL-21 (R1.80) — review round 1 fixes: a stated source or "our choice" for every value, conflict K8 with P-993 (1), today's counts

Records only: `product/design/production-look-patterns-2026-12.md` (edited), `product/screens/PL-21/review.md` (the reviewer's record), `product/qa/reviews/claude-sleepy-wright-lbvo2x.pr-body.md` (#6360's body, round 1 answered) and this body. No migration, no shared contract, no app code. Live AI off; US$0.

## Explainer
What changed: #6360 merged from the records queue before its review finished. The reviewer (Changes on 946c1aac2fdac30c057dd5f69e068296805e44a2) found two Important points and three Nits; this PR fixes them all on the merged page.
Why: row PL-21's Done when ("every recommendation tied to at least one cited source") and P-994 (conflicts named, never overridden).
What could break: nothing in the app. PL-20 (#6354) keeps following P-993 (1) on outside sites unless the Lead rules otherwise (Question 4 on the page).

## What and why
Review round 1 (reviewer: Changes on 946c1aac2fdac30c057dd5f69e068296805e44a2), each finding answered:
* I-1 three values with no source that states them (640 px reading width, 36/32 control heights, 24/24/16 spacing): 32 now cites Carbon `@carbon/layout@11.64.0` `_size.scss` "$size-sm: 2rem;"; 640, 36 and 24/24/16 are labelled "our choice on the 4 px grid (no source states it)", with the brand's 4 px grid (W1 VS-7) and EXPERIENCE's "36–44 px rows" as the frame.
* I-2 rule N3 (outside sites same tab, per GOV.UK and NN/g) differs from P-993 (1) and PL-20's Done when (outside sites in a new tab with a hint), unnamed: now conflict K8 and Question 4 (recommended: keep P-993 (1) for PL-20 now); N3 no longer claims to leave PL-20 unchanged.
* Nit 3 B5 cited STANDARDS for "WCAG 2.2 AA is the floor": now STANDARDS "axe-core on every screen state" and EXPERIENCE line 3.
* Nit 4 hex count 37 was the 7 Dec audit's: now today's 40 in 18 `.tsx` files, with the command.
* Nit 5 the quote count in #6360's body: corrected (15 by my script; 22 web quotes and 7 package lines re-checked by the reviewer).
* The reviewer's questions: the rubric scope (D1, D8, D9) is now Question 5 on the page; the screenshots and the new environment are listed in #6360's body file, Question 6.
Duplicate check: searched BACKLOG*.md (PL-21), open PRs (none for PL-21 after #6360 merged), main's design folder; none.
Docs read: none (no new library API).

## Plan
1. Apply the five fixes (done). 2. Fresh reviewer on this head; `Reviewer: Approve <head>` before the queue.

## Done when; stop after 3 tries on any step, then "Question for the tech lead"
* Every value in the gap table and the token table has a cited source that states it, or is labelled "our choice"; K8 and Question 4 present; the reviewer approves this head; records checks green; merged as records.

## Questions
4. Outside sites (K8): keep P-993 (1) for PL-20 now **(Recommended)**, or a later row moves them to the same tab.
5. Rubric scope: D1, D8, D9 here; the full round in the next UX audit **(Recommended)**.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJsFLTkozAkWw1JvoUS
