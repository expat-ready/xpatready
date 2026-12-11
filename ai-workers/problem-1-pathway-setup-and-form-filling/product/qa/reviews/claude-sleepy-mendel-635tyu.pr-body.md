Title: evidence: SEC-1 walls between firms shown live on staging (deploy-smoke check 8)

**SEC-1 (P-999 security pack, due Mon 14 Dec): the walls between firms, shown live on staging by the staging deploy itself.** First line: no migration, no route, no shared contract change; `tools/deploy-smoke.sh` gains check 8 (report only), so the Lead reads it first (`lead-read-paths.txt`: `/prototype/studio/tools/`). No `.github/` file, no access change. Live AI off, US$0.

## What and why
This cloud session cannot reach staging (the network refuses `app.staging.lab.expatready.com`) and holds no AWS role, so the proof runs where both exist: the staging job of `deploy.yml`, which already runs `tools/deploy-smoke.sh` under the staging role (OIDC on main) after every studio merge. Check 6 signs in the smoke staff user there today (run 48758624597: `PASS signed-in`).

* `tools/deploy-smoke.sh` check 8 (`walls`), staging only, **report only** (WARN, never FAIL, like check 7 / QA-1075, so it never rolls staging back):
  * a staff user of a **second** Sample firm (the `"wall"` object `{email, password, totpKey}` inside the **same** secret `xr/staging/SMOKE_STAFF_TOTP`, so the staging role's one read grant `SmokeStaffRead` covers it: no `deploy-access.ts` change, no `cdk deploy`) signs in through our own two doors while check 6's session (firm A) is live; `/api/platform/me` must name two different firms;
  * firm A adds its one Sample probe lead ("Sample Wallprobe", a fixed request id, so every later run re-reads the same lead, never a new one) and reads its first case, if it has one;
  * firm B must hold the lead keys (`agent/prospect:show`, `:create`, `:edit`, `agent/client:show`), so its refusals are the wall and not a missing permission; then, by the API each screen calls (Bearer on the keyed lead routes, the staff session beside `x-actor` on the case reads, as the browser sends each): reads A's lead, its timeline, the person's activity, takes it, closes it, adds a note; its own open and closed lead lists must not hold A's lead; A's case page read and its questionnaire (reads only: nothing is written to a real case of A);
  * **held** = the app's 404 (not Nest's "Cannot GET" for a route the app lacks) with no marker of A's record (the lead's name and email, A's lead, person and case ids; case-insensitive, read from a file). A 2xx, 409 or 422 (the app found A's record) or a marker in the answer is `WARN walls: BREACH`; a 403 or anything else is "not shown", never held;
  * A's lead **and its timeline** (where a landed note, take or close shows) must read the same afterwards; B signs out (never when it is the smoke user's own staff member: that sign-out would end check 6's session); the last line is `walls: N of N walls held` (11 with a case on A, 9 without);
  * by URL (INFO lines, not counted): B types A's `/front-office/leads/<id>` and `/front-office/prospects/<id>` addresses: the bare web app, nothing of A's record.
  * nothing printed holds an id, token, code or any value of the secret.
* `tests/check_sec1_walls_smoke.ts` (new): the script against a fake of our doors with two firms and a fake `aws`.
* `deploy/RUNBOOK-deploy.md` §2: "The wall user (SEC-1)": how the user is made and the one CloudShell command that adds it to the secret.

## Done when; stop after 3 tries on any check
Row SEC-1: "a recorded walk on staging where firm B's staff cannot see, open or change firm A's records (each by URL and API), with the run in the PR".
* Local (CI, no network, no AWS): `tsx --tsconfig api/tsconfig.json tests/check_sec1_walls_smoke.ts` 31/31 exit 0, against a fake that answers as the real app does (Bearer only on keyed routes, the staff session only on case reads, no notes on the lead read, a sign-out ends every session of that person): walls hold (11 of 11, twice; the second run reuses the one probe lead); seven planted breaches each print `WARN walls: BREACH` and a count below the total, with no walls FAIL (B reads A's lead; B's note lands while answering 404; B's open list, B's closed list names A's lead; take answers 409; close answers 422; a 404 whose text holds A's id and email); a wall user without the keys and every probe answering 403 are "not shown", never held; the smoke user as the wall user is refused before any sign-in and check 6 still passes; no wall user SKIP; malformed, empty key, wrong key and same-firm WARN; no case says the case wall was not shown (9 of 9); no leak of passwords, keys, tokens, codes or ids.
* Live: the first staging deploy after the outside step below prints `PASS walls: … N of N walls held` in its smoke step; its run link is added here. **Not met yet: it waits on the one outside step (Questions 1).**

Mutation: 409 and 422 no longer read as BREACH -> tests/check_sec1_walls_smoke.ts fails (29/31, exit 1: "planted breach (conflict)" and "(reason)" red)
Mutation: the after-write comparison of A's lead and timeline removed -> tests/check_sec1_walls_smoke.ts fails (30/31, exit 1: "planted breach (write)" red)

## Checks and results (this copy, live AI off, US$0)
* `check_sec1_walls_smoke.ts` 31/31 exit 0; `check_pf8cs_smoke_signin.ts` 34/34 exit 0 (check 6 and 7 unchanged); `eslint` clean; `bash -n tools/deploy-smoke.sh` ok.
* `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 = 413.
* `run-suites.sh --changed` selected ~30 suites by loose "uses tools/…" matches (no code path to them); per `/next` §4 only the touched files' suites were run here; the PR's own check runs the rest.

Docs read: none (no new library API; the script reuses check 6's curl, jq and openssl calls).

On the demo: nothing (staging's deploy log only).

Cost: US$0 (a few more HTTPS calls in each staging smoke run; one Sample lead in staging's Sample firm A).

Duplicate check: searched BACKLOG.md, history/BACKLOG-done-*.md, qa/BUGS.md ("wall", "staging", "SEC-1"), open PRs (REST, title/branch "SEC-1|wall"), origin/main's code (`check_sec1`, "wall user"); none.

## Review round 1 (at 8f14f02d24f86777685ffdf5bd2b1e04958fee78; `screens/SEC-1/review.md`, `screens/SEC-1/break-report.md`)
Reviewer: Changes (2 Important, 2 Nit). Breaker: Changes (4 Major, 6 Minor). Each fixed in the next commit unless said:
* Reviewer I1 (a 403 counted as held; 409/422 not a breach): fixed: held is a 404 only; 403 "not shown"; 409/422 BREACH; the wall user's keys are checked first; fake modes for 403, 409, 422.
* Reviewer I2 (the case note probe sent only the staff session; the fake accepted any header): fixed by removing the case write (breaker F2), and the fake now takes Bearer only on keyed routes and the staff session only on case reads.
* Reviewer N3 / breaker F8 (the address lines padded the count): fixed: INFO lines, not counted. N4 (`path` not local): fixed.
* Breaker F1 (a landed note not seen: the lead read has no notes): fixed: A's state is the lead plus its timeline; the fake's lead read no longer returns notes.
* Breaker F2 (a case note could land on a real case of A): fixed: no write to the case at all; case reads only.
* Breaker F3 (only "Wallprobe" was looked for, case-sensitive): fixed: markers (name, email, lead, person, case ids) from a file, case-insensitive.
* Breaker F4 (the smoke user as the wall user would sign check 6 out and roll staging back): fixed: refused before any sign-in when the emails match (any case), no sign-out when `/me` names the same staff member, and the runbook's merge command refuses it.
* Breaker F5 (open list only): fixed: open and closed lists. The 500-row cap of the list stays (staging's Sample firm B has a handful of leads): resolved with that reason.
* Breaker F6 (close reason not uuid-shaped): fixed: a uuid-shaped reason no firm has; a reached close (422) is a BREACH.
* Breaker F7 (on a broken wall B's take keeps A's probe lead): resolved: that is the breach the line reports, on the one Sample probe lead only; the runbook says so.
* Breaker F9 (ids on curl/grep command lines): grep now reads them from a file; the URLs keep them, as check 7 already does (ids, not secrets): resolved with that reason.
* Breaker F10 (no person id skipped silently; an empty key named the wrong cause): fixed: a WARN line; an empty key is the malformed WARN.

## Review round 2 (diff only, 8f14f02..fbd7716b0cc43d93223715809b4fcc4a777d9d59)
Reviewer: Approve fbd7716 (I1, I2, N3, N4 fixed or resolved; 1 new Nit). Breaker: Approve fbd7716 (F1-F10 fixed or resolved; 3 new Minors, no Major). The commits after fbd7716 are records only (review.md, break-report.md, this body). Not changed here (a third round needs the Lead's word); kept for one small follow-up, Question 5:
* N5: the "same staff member" flag is also set when firm A's own `/me` read fails, so firm B is then not signed out and the message names the wrong reason (report only; no wall counted).
* G1: two WARN lines print a hash of A's lead and timeline (not a secret, but the header says no value of A's record is printed).
* G2: the runbook's merge command refuses a same-email wall user silently, still deleting `wall.json`; its email check does not trim spaces (the script's `/me` staff check covers that).
* G3: an automatic follow-up line written to the timeline between the two reads, on the run that first makes the probe lead, would give a false "BREACH?" WARN (report only, never a false PASS).

## Questions for the tech lead
1. **The one outside step (the second staff user with an authenticator; founder or Lead, CloudShell in ca-central-1).** Made the way the smoke user was (PF-8cs, PF-4bs part 4). Recommendation: firm B = the seed's second Sample firm `sample-solo` (never the smoke user's firm).
   a. Invite its first Owner from the service's own task definition (the address must receive mail; SES is in sandbox, so use a verified address, or verify one first with `aws ses verify-email-identity --email-address <address> --region ca-central-1` and click its link):
   ```bash
   C=$(aws ecs list-clusters --region ca-central-1 --query "clusterArns[?contains(@, 'staging')] | [0]" --output text)
   S=$(aws ecs list-services --cluster "$C" --region ca-central-1 --query 'serviceArns[0]' --output text)
   TD=$(aws ecs describe-services --cluster "$C" --services "$S" --region ca-central-1 --query 'services[0].taskDefinition' --output text)
   NET=$(aws ecs describe-services --cluster "$C" --services "$S" --region ca-central-1 --query 'services[0].networkConfiguration' --output json | jq -c .)
   NAME=$(aws ecs describe-task-definition --task-definition "$TD" --region ca-central-1 --query 'taskDefinition.containerDefinitions[0].name' --output text)
   aws ecs run-task --cluster "$C" --task-definition "$TD" --launch-type FARGATE --count 1 --region ca-central-1 --network-configuration "$NET" \
     --overrides "{\"containerOverrides\":[{\"name\":\"$NAME\",\"command\":[\"./node_modules/.bin/tsx\",\"--tsconfig\",\"api/tsconfig.json\",\"tools/first-owner.ts\",\"--firm\",\"sample-solo\",\"--email\",\"<address>\",\"--name\",\"Sample Wall Owner\"]}]}"
   ```
   (exit 0 sent; 2 refused with its reason, e.g. a firm key staging does not have: then tell this lane the firm keys staging has.)
   b. Open the email's link within its time, set a password, set up the authenticator app on our page; keep the base32 key it shows.
   c. Add the user to the same secret, printing nothing (`wall.json` = `{"email": "…", "password": "…", "totpKey": "<base32 key>"}`, deleted by the command):
   ```bash
   aws secretsmanager get-secret-value --region ca-central-1 --secret-id xr/staging/SMOKE_STAFF_TOTP --query SecretString --output text | jq -ce --slurpfile w wall.json '. + {wall: $w[0]} | select((.email|type)=="string" and (.wall.totpKey|type)=="string")' > merged.json && aws secretsmanager put-secret-value --region ca-central-1 --secret-id xr/staging/SMOKE_STAFF_TOTP --secret-string file://merged.json; rm -f merged.json wall.json
   ```
   Then the next staging deploy (any studio merge, or Actions → deploy → Run workflow) runs check 8; this lane reads its log and adds the link here.
2. **No case on staging's firm A** (run 48758624597, check 7: the case list answered 200 with no case), so the case wall shows as "not shown live" until firm A has a case. The case wall is proven locally (j_3 W2/W3, check_csw4_walls 65/65). Recommendation: accept for the 14 Dec pack, or a small follow-up row to open one Sample case on staging.
3. **Screens with a browser and video** are not in this PR: the deploy job has no browser and this session cannot reach staging. Check 8 shows what each screen calls and that each address serves no record. Recommendation: accept; a browser recording would need a new workflow job (a founder-merged pipeline PR, P-1002 (2)).
5. **Round 2's Nit and Minors (above):** recommendation: one small follow-up row with check 8's FAIL switch (Question 4), so the script is touched once.
4. **Report only now, a failure later?** Recommendation: after two green staging runs, a follow-up turns a BREACH into a FAIL (a staging deploy that breaks a wall would then be rolled back).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTv2ys2Mncds9LLeyh
