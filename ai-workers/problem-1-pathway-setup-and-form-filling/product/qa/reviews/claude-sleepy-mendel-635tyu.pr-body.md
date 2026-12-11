Title: evidence: SEC-1 walls between firms shown live on staging (deploy-smoke check 8)

**SEC-1 (P-999 security pack, due Mon 14 Dec): the walls between firms, shown live on staging by the staging deploy itself.** First line: no migration, no route, no shared contract change; `tools/deploy-smoke.sh` gains check 8 (report only), so the Lead reads it first (`lead-read-paths.txt`: `/prototype/studio/tools/`). No `.github/` file, no access change. Live AI off, US$0.

## What and why
This cloud session cannot reach staging (the network refuses `app.staging.lab.expatready.com`) and holds no AWS role, so the proof runs where both exist: the staging job of `deploy.yml`, which already runs `tools/deploy-smoke.sh` under the staging role (OIDC on main) after every studio merge. Check 6 signs in the smoke staff user there today (run 48758624597: `PASS signed-in`).

* `tools/deploy-smoke.sh` check 8 (`walls`), staging only, **report only** (WARN, never FAIL, like check 7 / QA-1075, so it never rolls staging back):
  * a staff user of a **second** Sample firm (the `"wall"` object `{email, password, totpKey}` inside the **same** secret `xr/staging/SMOKE_STAFF_TOTP`, so the staging role's one read grant `SmokeStaffRead` covers it: no `deploy-access.ts` change, no `cdk deploy`) signs in through our own two doors while check 6's session (firm A) is live; `/api/platform/me` must name two different firms;
  * firm A adds its one Sample probe lead ("Sample Wallprobe", a fixed request id, so every later run re-reads the same lead, never a new one) and reads its first case, if it has one;
  * firm B, by the API each screen calls: reads A's lead, its timeline, the person's activity, takes it, closes it, adds a note; its own lead list (`view=all`) must not hold A's lead; A's case page read, its questionnaire, a case note (with B's own session, as the browser sends it). Each must be 403/404 with no word of A's record; a 2xx or A's name is `WARN walls: BREACH`;
  * by URL: B types A's `/front-office/leads/<id>` and `/front-office/prospects/<id>` addresses: the bare web app, nothing of A's record (the record only ever comes from the API above);
  * A's lead must read byte-for-byte the same afterwards; B signs out; the last line is `walls: N of N walls held`.
  * nothing printed holds an id, token, code or any value of the secret.
* `tests/check_sec1_walls_smoke.ts` (new): the script against a fake of our doors with two firms and a fake `aws`.
* `deploy/RUNBOOK-deploy.md` §2: "The wall user (SEC-1)": how the user is made and the one CloudShell command that adds it to the secret.

## Done when; stop after 3 tries on any check
Row SEC-1: "a recorded walk on staging where firm B's staff cannot see, open or change firm A's records (each by URL and API), with the run in the PR".
* Local (CI, no network, no AWS): `tsx --tsconfig api/tsconfig.json tests/check_sec1_walls_smoke.ts` 19/19 exit 0: walls hold (13 of 13, twice; the second run reuses the one probe lead); three planted breaches (B reads A's lead; A's lead changes after B's write; B's list names A's lead) each print `WARN walls: BREACH` and a count below the total, with no walls FAIL; no wall user SKIP; malformed, wrong key and same-firm WARN; no case says the case wall was not shown (never a pass); no leak of passwords, keys, tokens, codes or ids.
* Live: the first staging deploy after the outside step below prints `PASS walls: … N of N walls held` in its smoke step; its run link is added here. **Not met yet: it waits on the one outside step (Questions 1).**

Mutation: BREACH branch counted as held (`pass`) -> tests/check_sec1_walls_smoke.ts fails (18/19, exit 1: "planted breach (read)" red)
Mutation: the after-write comparison of A's lead removed -> tests/check_sec1_walls_smoke.ts fails (18/19: "planted breach (write)" red)

## Checks and results (this copy, live AI off, US$0)
* `check_sec1_walls_smoke.ts` 19/19 exit 0; `check_pf8cs_smoke_signin.ts` 34/34 exit 0 (check 6 and 7 unchanged); `eslint` clean; `bash -n tools/deploy-smoke.sh` ok.
* `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 = 413.
* `run-suites.sh --changed` selected ~30 suites by loose "uses tools/…" matches (no code path to them); per `/next` §4 only the touched files' suites were run here; the PR's own check runs the rest.

Docs read: none (no new library API; the script reuses check 6's curl, jq and openssl calls).

On the demo: nothing (staging's deploy log only).

Cost: US$0 (a few more HTTPS calls in each staging smoke run; one Sample lead in staging's Sample firm A).

Duplicate check: searched BACKLOG.md, history/BACKLOG-done-*.md, qa/BUGS.md ("wall", "staging", "SEC-1"), open PRs (REST, title/branch "SEC-1|wall"), origin/main's code (`check_sec1`, "wall user"); none.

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
4. **Report only now, a failure later?** Recommendation: after two green staging runs, a follow-up turns a BREACH into a FAIL (a staging deploy that breaks a wall would then be rolled back).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTv2ys2Mncds9LLeyh
