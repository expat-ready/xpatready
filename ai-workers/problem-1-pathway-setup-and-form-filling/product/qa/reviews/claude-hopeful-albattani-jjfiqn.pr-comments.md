# QA-860 — PR comments for Lead 31 (#5218)

The PR was opened by the qa PR opener App from `qa/reviews/claude-hopeful-albattani-jjfiqn.pr-body.md`. The lane never marks it ready, labels or merges it (P-911).

**Steps for the Lead**
1. Post the Reviewer line below as its own PR comment.
2. Mark the PR ready, then add the label `review: approved`.
3. The Reviewer line names e16746add4 (the code head). The one commit after it holds only records: this file and `screens/QA-860/review.md` with its journey score, no code. If any other commit follows (other than a pure merge of main), ask for a new review.

**Comment 1 (round 1; screen-reviewer Approve: 0 Important, 2 Nit, 1 Pre-existing; no breaker: no money, schema or permissions change)**
```
Reviewer: Approve e16746add43af19a7f20c1319c38150dbf86fd9a
```

**Findings answered** (also posted on the PR):
- Nit 1 (T3 goes back by the menu, not the tab strip): not changed in this PR; the reviewer walked the strip path and it passes. Carried to the next push if there is one.
- Nit 2 (fixed 300/500 ms waits before reading focus): not changed; the same shape as qa's check. Carried to the next push if there is one.
- Pre-existing (`web/src/pages/programs.tsx:148-151`: Ctrl/Cmd+K has no hidden-tab guard, the same class as QA-860): outside QA-860's scope; Question for the tech lead below.

**Comment 2**
```
Question for the tech lead: the reviewer found the same bug class outside QA-860: pages/programs.tsx's Ctrl/Cmd+K listener has no hidden-tab guard, so with Programs open in a hidden tab, Ctrl/Cmd+K on another page is swallowed. Recommendation: a qa row (or a screens Minor) to guard page-level document key listeners with useTabActive(), as the bell and now FindBox do; not in this PR. Also: no `Completes: R1.102` here (reviewer agrees); qa's retest of QA-860 and its R1.102 walk decide.
```
