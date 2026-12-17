Tests: tests/check_copy_lint.ts, tests/check_pl10_tokens.ts
Entry points: UI-BAR-ENFORCE (R1.80): the copy lint (`tools/copy-lint.mjs`, words a person sees) and the spacing grid (`tools/type-scale.mjs --space`) read every file here; this Tests: line is how pr-suites' module-suites.py runs both for a change here (select-suites.mjs alone does not pick them; fresh reviewer N1 on #7534).
