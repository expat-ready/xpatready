Tests: tests/check_copy_lint.ts, tests/check_pl10_tokens.ts
Entry points: UI-BAR-ENFORCE (R1.80): the copy lint (`tools/copy-lint.mjs`, words a person sees) and the spacing grid (`tools/type-scale.mjs --space`) read every file here, so a change here runs both.
