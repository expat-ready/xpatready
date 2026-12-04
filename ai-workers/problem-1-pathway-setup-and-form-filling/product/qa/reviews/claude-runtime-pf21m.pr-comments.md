Reviewer: Changes 5c1831ff92b112e721bbfdf2d871e9634df2fef6
Reviewer: Block d7a9852abb987617b59d91d8ced9ee9996cb18a8
Question for the tech lead: round 2 reviewer Block on one path of I1 (a new email on an erased record clears the "erased before" marker; fix: drop `AND email IS NULL` with a failing test first). Lead allows round 3? Breaker round 2 pending.
Reviewer: Changes d7a9852abb987617b59d91d8ced9ee9996cb18a8 (breaker round 2: R2-M1, the same path as the reviewer's open I1; worse of the two stays Block)
Question for the tech lead: round 3 fix for I1 / R2-M1 pushed (its test failed first); Lead allows round 3?
Suites: run-suites.sh --changed origin/main..d7a9852abb (round 2 head; round 3 changes one eraser clause): exit 0, 80 suites PASS, 0 FAIL, check_screen01_api.ts quarantined (P-205); check_pf21d_fo_eraser and check_pf26_person_export green; this cloud copy, live AI off, US$0.
Hand-over (fresh runtime lane, 4 Dec): round 3 fix pushed, review round 3 held: no 'Lead allows round 3' line on this PR yet (comments are unreadable from the cloud; GraphQL 403); next step: run round 3 on the head once the Lead's line appears; head 15dc82182bc719821e274d9021e38958346ac083.
