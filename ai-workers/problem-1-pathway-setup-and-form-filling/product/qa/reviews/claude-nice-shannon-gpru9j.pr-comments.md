# PF-120 part 1 (branch claude/nice-shannon-gpru9j): comments for the PR

Posted by: runtime lane (cloud), for Lead 32's brief "merge origin/main, re-stamp, re-run suites, diff-only re-review". The PR is not open yet (the qa PR opener App opens it from `claude-nice-shannon-gpru9j.pr-body.md`); these lines are for the PR once it exists.

## Line 1 (post as is)
Reviewer: Approve b7e92ac417ab794f5a52b0495eeb3ae4292b8c9f

Since 0914b44 (Lead 33): one line, the catalogue schema file's first-line rule comment (`check_prisma_schema.ts` check F); `check_prisma_schema.ts` 8/8 exit 0, `check_pf120_templates.ts` 32/32; diff-only re-review Approve b7e92ac, no findings. Rounds: round 1 on 361fac6efd (reviewer Changes, breaker Block: all findings fixed, each with a fail test); round 2 on 24310219158e71ce29eac48c8bd9a0723c0e8548 (reviewer Approve, breaker Pass; their new Nit and five Minors are answered in the PR body as follow-ups, not changed here); diff-only re-review after the merge of main on 0914b44ae4650ec0d1e3ca382457aced406b0a4f: Approve, no findings. Since 2431021: records, the merge of main (25 commits, clean) and the migration's re-stamp to `20261205213010_shared__pf120_templates` (after main's newest `20261205213000_shared__pf118_analytics`; migration.sql byte-identical). At 0914b44: `check_pf120_templates.ts` 32/32 twice on fresh isolated copies, eight neighbouring suites exit 0, typecheck PASS, graph 0, any 413 = 413.

## Line 2 (post as is)
Question for the tech lead 1 (firm features, SA-5-49): R1.121's firm capability switches are not built, so `FIRM_TEMPLATE_FEATURES` is bound to an adapter that answers "no": a feature-only template is offered to no firm until R1.121 binds the real one. Recommendation: keep it fail closed and name `FIRM_TEMPLATE_FEATURES` in R1.121's row (also: PF-19b's send path does not read `feature_only`).

## Line 3 (post as is)
Question for the tech lead 2 (the catalogue's content): the catalogue starts empty. Recommendation: a small follow-up row after part 3 that seeds it from SA-05 Appendix A and B, cataloguing `platform.*` wording as ExpatReady emails and having the database refuse any other kind under a `platform.` key (closes the breaker's round-2 n1).

## Line 4 (post as is)
Hand-over: state: PF-120 part 1 built, reviewed (Approve) and broken (Pass); merge of main reviewed clean. Next step: post lines 1-3 once the PR opens, answer Copilot's findings; the lane never marks the PR ready, labels or merges it (P-911). Head: b7e92ac417ab794f5a52b0495eeb3ae4292b8c9f (code); the PR head is the records-only commit on top that adds this file and the PR body copy (`qa/reviews/` and `product/qa/reviews/` only). If the label guard needs the exact head, name that commit in the Reviewer line.
