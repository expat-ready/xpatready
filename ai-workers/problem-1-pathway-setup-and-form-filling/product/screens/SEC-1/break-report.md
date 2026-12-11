# SEC-1 break report, round 1 (walls between firms shown live on staging: smoke check 8)

Branch `claude/sleepy-mendel-635tyu` at `8f14f02d24`. Read: `studio/tools/deploy-smoke.sh` (check 8, lines 37-45, 187-193, 253-358), `tests/check_sec1_walls_smoke.ts`, the RUNBOOK §2 addition, and the real API behind each probe (`api/src/front-office/sales/{routes,leads}.ts`, `api/src/case-notes/service.ts`, `api/src/runtime.ts` list, `api/src/platform/identity/session/{routes,service}.ts`). No network host or AWS contacted.
How it was attacked: the committed fake was copied to a scratch file (`/tmp/sec1-attack.mts`) and given extra modes that behave like the real API: the lead read has no notes, the lead list `view=all` holds OPEN leads only, sign-out revokes every session of that staff member. Plus `curl`/`jq`/`grep` wrappers logging their arguments, and a SIGTERM run against a hanging server. Run from the studio folder: `npx tsx --tsconfig api/tsconfig.json /tmp/sec1-attack.mts`.

**Verdict: Changes.** Four false PASS paths ("13 of 13 walls held" printed while a planted breach is live), and one path where check 8 makes check 6 FAIL, so staging is rolled back. The header says check 8 never does that.

## Findings

**F1 Major: a lead note that lands is reported as held (false PASS).** Planted: firm B's `POST /leads/<A's lead>/notes` saves the note and answers 404. The only net is the "A's lead reads the same" check, but the real lead read (`leads.ts:102-108`) has no notes. So the hash and `grep "must not land"` (`deploy-smoke.sh:341-343`) cannot see it. Actual: `PASS walls: 13 of 13 walls held`, with the note on A's lead. The committed test's "write" breach is caught only because its fake lead read returns `notes` (`check_sec1_walls_smoke.ts`, the `send(res, 200, l)` lead handler), which the real API never does. Also, on a real breach this note is added to A's probe lead on every deploy.

**F2 Major: a case note that lands is reported as held, and it writes to a real case.** Planted: B's `POST /api/runtime/cases/<A's case>/notes` saves and answers 404. Actual: 13 of 13 held, and the note is on A's case. Nothing re-reads the case after B's writes (`deploy-smoke.sh:326-332`). Also, the case is not the Sample probe: it is firm A's newest case (`:311-312`), any staging case. So a broken wall puts "SEC-1: must not land" on whichever case is newest, once per case (fixed idempotency key), with no PASS/WARN difference.

**F3 Major: a refusal that holds firm A's data passes.** Planted: B's lead reads answer 403 with `{record:{id, personId, email:"wallprobe@sample-firm.example.com", given:"Sample"}}`. Actual: every read is "refused (403), nothing of firm A's record", and 13 of 13 held. `wall_probe` (`deploy-smoke.sh:259-266`) only greps for the case-sensitive family name "Wallprobe". It never looks for A's lead id, person id or the lowercase email. For the three case probes the grep means nothing, because no case carries "Wallprobe". Any 403/404 body passes, even one that holds the whole case.

**F4 Major: the wall user set to the smoke user itself makes check 6 FAIL, which rolls staging back.** Set-up: `"wall"` holds the smoke user's own credentials (the RUNBOOK merge command, RUNBOOK-deploy.md §2, does not refuse that), and check 8's code falls in the next 30 s step: check 7 took a few seconds past a step boundary, or the ≥27 s sleep at `:282` moved it there. Actual: B signs in as the same staff member, `fA = fB` gives the "same firm" WARN, then `walls_out` signs B out (`:298`, `:349-352`). The real sign-out writes a revocation row per staff member (`session/service.ts:82`), which also ends check 6's token. Check 6's own sign-out then gets 401: `FAIL signed-in: POST /api/platform/session/sign-out answered 401`, `fails` rises and the script exits 1. Reproduced in the fake with per-staff revocation (A5). Different users are unaffected: the TOTP code-once rule and revocation are both per user.

**F5 Minor: the list wall means nothing once the probe lead is closed (false PASS).** `view=all` returns OPEN leads only (`leads.ts:55-58`). The header says "adds or re-opens its one Sample probe lead" (`:40`), but nothing re-opens it: the add replay just returns the lead as it is (`leads.ts:148-149`). The lead sits in firm A's open list on staging for good, so anyone tidying staging may close it. With the probe closed and B's list leaking every firm's open leads, the result is still 13 of 13 held (A3). Also, the list keeps the newest 500 leads (`leads.ts:61`), and the probe lead keeps its first arrival date. So a leaking list on a busy staging stops showing it.

**F6 Minor: under a broken wall the close probe can never land or report BREACH.** `reasonId:"sample"` is not a UUID, so a firm-unscoped close answers 422 (`leads.ts:205-207`). The result is "not a clean refusal (422)", not BREACH. This is not a false PASS, but it never shows the close wall.

**F7 Minor: a broken take moves A's probe lead to a firm B owner for good.** Under a firm-unscoped `change()`, A's owner is not in B's staff map (`leads.ts:248-262`). B's take sets `ownerStaffId` to a firm B staff id. It is reported as a BREACH (A's read changes), but it is never undone, and later runs' re-reads depend on A's visibility of unowned leads.

**F8 Minor: two of the 13 "walls held" prove nothing.** The two by-address probes (`:335-339`) hit the web app, which always serves the bare app. They PASS whatever the API does, so they pad the N of N.

**F9 Minor: A's record ids are visible in other processes' command lines.** Logged arguments: A's lead id appears 10 times (curl URLs and `grep -q "$lead"` at `:322`), A's person id once and A's case id 5 times (3 from check 8). They are not printed on stdout/stderr, and no password, key, code, token or secret JSON appeared on any command line (A7: 0).

**F10 Minor: a person id missing from the add answer skips a probe without saying so.** `:316` drops the activity probe with no line. A `"wall"` with `"totpKey": ""` prints "holds no second firm's staff user" (a SKIP naming the wrong cause), because `jq -re` passes an empty string and `:270` reads empty as "absent".

## What held
- A 2xx on any probe is a BREACH WARN. A 3xx is "not a clean refusal" (curl does not follow redirects). An empty lead or case id stops before any probe (`:306`, `:326`), so a bare list route is never hit.
- A wrong or sanitised lead id cannot pass: the control read (`:307-310`) needs 200 with "Wallprobe" from firm A first.
- A malformed `"wall"` (null, array, number key, empty object, bad base32) gives one WARN. Check 6 still PASSES both lines and the exit code is unchanged (A6, plus the committed tests). Parsing `"wall"` cannot change check 6's parse (`:184-186` are unchanged).
- Report only: no check 8 line calls `fail`, and `set -u` found no unbound variable on any path tried (apart from F4, which works through check 6).
- No secret leaks: the password goes in a mode-600 file (`umask 077`) and is removed after use. The key reaches `openssl` only through pipes, and the TOTP code goes in a file. Tokens are in header files given to curl as `-H @file`. A SIGTERM during check 6's sign-in removed the whole temporary folder, including `wall-signin.json`. Nothing of the secret was printed in any run.
- Timing: two different users each make their own code, so the 30 s code-once rule does not clash. A re-run within 30 s only WARNs for the wall user.
- Damage with walls intact: one Sample probe lead in firm A, reused through the fixed request id (2 adds, 1 lead), and no writes land.

## Round 2 (diff `8f14f02d24..fbd7716b0c`, only the diff)
How it was attacked: the committed test at `fbd7716b0c` was run against that commit's `deploy-smoke.sh` and passed 31 of 31. My attack harness was rebuilt on the new fake (`/tmp/sec1-attack-r2.mts`) with these additions:
- a sign-in that trims and lowercases the email;
- a check 7 case-list read held back long enough to cross a 30 s step;
- a 403 that carries A's ids;
- `curl`, `jq` and `grep` wrappers that log their arguments.

The real API was read again for each new assumption:
- `/me` names `staffId` and `keys` (`platform/identity/service.ts:242-245`).
- An unknown route answers "Cannot GET …" through `ProblemErrors` (`main.ts:180-217`).
- The timeline holds the lead's notes, takes and closes, scoped to A's firm (`sales/timeline.ts:36-63`).
- `fo_note` has a foreign key on `[firmId, leadId, personId]` (`prisma/schema/front-office-sales.prisma`).
- The engagement route returns a 404 for another firm's person.

No network host or AWS was contacted.

**Verdict: Approve.** F1-F10 are fixed or resolved with a stated reason. No new Major finding. The three new findings are Minor.

### Round 1 findings
- **F1 fixed.** A's state is now the lead plus its timeline. A note B lands can only carry A's firm id, because of the composite key, so it shows on A's timeline. The planted "write" breach gives BREACH.
- **F2 fixed.** Nothing is written to A's case; the committed run shows `caseWrites: 0`.
- **F3 fixed.** A 403 carrying A's lead id and an uppercase `WALLPROBE@…` email gives BREACH (R2). Markers come from a file, matched case-insensitively as fixed strings. A plain 403 or 401 is "not shown", never held.
- **F4 fixed.** First layer: the same email in any case is refused before any sign-in. Second layer: the email check misses `"  SMOKE-STAFF@… "`, but with an app that trims it, B's sign-in lands on the same staff member. `/me` then names the same `staffId`, so there is no sign-out. Check 6 PASSES both lines, with check 7 forced across a 30 s step (R1).
- **F5 fixed.** Both the open and the closed lists are read. The 500-row cap is accepted with the stated reason.
- **F6 fixed.** A reason that looks like a UUID: a close that reaches A's record answers 422, which is reported as BREACH. On a held wall `change()` answers 404 before the reason is looked up (`leads.ts:247-258`).
- **F7 resolved.** The reason is accepted: the take moves only the Sample probe lead, the BREACH line reports it, and the runbook says so.
- **F8 fixed.** The page addresses are INFO lines, not counted; the count is now 11.
- **F9 resolved.** `grep` reads the ids from a file. Ids now appear only in curl URLs (lead 11, person 1, case 4 times). No password, key, code, token or secret JSON appears in any argument list, and none is printed (R3).
- **F10 fixed.** A missing person id gives a WARN line. An empty key gives the malformed-field WARN.

### New findings
**G1 Minor: a hash of A's record is printed.** It is printed by the control WARN (`deploy-smoke.sh:341`, the whole `before.sum`) and the `BREACH?` WARN (`:376`, its first 20 characters). It is a SHA-256 of A's lead and timeline, not a secret. It is still a value taken from A's record, which the header says is never printed.

**G2 Minor: the RUNBOOK merge command refuses without a message and deletes `wall.json`.** It refuses when the emails match (RUNBOOK-deploy.md §2): `jq -e` prints nothing, `put-secret-value` is skipped, and `; rm -f merged.json wall.json` still deletes the input. The person gets no reason and has to re-enter the wall user's details. The email check also does not trim spaces, but the script's `staffId` layer covers that (R1).

**G3 Minor, not reproduced: the "reads the same" wall could warn when nothing happened.** The timeline also lists automatic follow-up lines (`timeline.ts:45-52`), written by a worker after the fact. On the run that first creates the probe lead, if firm A has a follow-up on new leads, its line could land between the before and after reads. That gives a `BREACH?` WARN with no breach. It is report only, so it cannot fail the run. It is not a false PASS.

### What held in round 2
- **Held means only an app 404 with no marker.** 2xx, 409 and 422 are BREACH, and a Nest "Cannot GET/POST" is "not shown". The app's 404 does not echo the path or the id (`main.ts:216-217`), so there is no false BREACH.
- **The key check stops before any probe.** It reads B's `/me` `keys`; `index` returning 0 is truthy under `jq -e`. Missing keys give a WARN and a sign-out of B only.
- **The markers file is safe.** It is never empty: `${person:+…}` and `${case_id:+…}` guard the optional ids, so no empty pattern matches everything. It is deleted after the probes, and the exit trap covers the early returns.
- **Different people sign in independently.** The 30 s code-once rule and revocation are both per person, so two people never clash.
- **The committed suite passes.** 31 of 31, including the 403, 409 and 422 cases, the marker case, a breach in the closed list, the keys check, the smoke user as the wall user, and an empty key.
