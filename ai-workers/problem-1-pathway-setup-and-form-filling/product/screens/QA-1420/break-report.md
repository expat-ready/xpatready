# QA-1420 break report, round 2 (screen-breaker)

Target: PR #7741, `claude/runtime-qa1420-change-password`, head `0ed4e3b16a9016707b385daf93203eada9494203`. The fixes are in `c1fb6319a7..0ed4e3b16a`.
Scope: row QA-1420 (staff change their own password; OWASP ASVS 4.0.3 2.1.5; AG-1-67, "a password change ends all other sessions"). There is no concept.md.
Copy: isolated `brk_qa1420` on :4434 with `PLATFORM_IDENTITY=local`, stopped afterwards. Attacks ran over HTTP with psql holding locks, plus Chromium at 1024 px.
The Cognito paths ran in process against the isolated database, using the recorded fake (`tests/fixtures/qa1420-cognito`). Throwaway scripts were kept in the scratchpad only.
The harness `tests/check_qa1420_change_password.ts` passes 36/36.
Working tree: there are uncommitted builder edits, outside this round's fixes, to `change-password.ts:134` (a 2xx the SDK could not read counts as unconfirmed) and to `change-password.tsx` (the unconfirmed state). Findings are against the head commit.

## Round-1 findings
| Round 1 | Now | Evidence |
|---|---|---|
| B1 race with a sign-in elsewhere (Major, Must) | **Closed** for a sign-in that is being recorded. See N1 for a sign-in started earlier and N3 for one in the same second | Over HTTP, psql held the person's row for 1.2 s, then committed a sign-in plus an `another-device` revocation. The change answered 401 SESSION_REVOKED after 926 ms, with 0 `password_changed` lines. A 2.5 s hold gives 503 FIRM_BUSY and nothing changed (see N4). |
| B2 NotAuthorizedException always means "That isn't your current password." (Minor) | **Open**, unchanged | `change-password.ts:130` |
| B3 InvalidParameterException reported as the new-password rule (Minor) | **Closed** | A current password over 256 characters, or with a space at either end, gets 422 CURRENT_PASSWORD_WRONG, is counted, and Cognito is never asked (check case "cog-shape"). It uses the same test as the sign-up rule (`provider.ts:46`), so no password set under our rule is refused. |
| B4 unknown outcome left unrecorded (Major) | **Closed**, with one residual (N2) | A 500 after apply, and a hang past the deadline, both give 503 PASSWORD_CHANGE_UNCONFIRMED, one `password-unconfirmed` revocation and one line. This session's next call answers 401. |
| B5 the rule said twice (Minor) | **Partly closed** | The form's aria-describedby is gone. On screen the rule paragraph and the New password hint still show the same words, one under the other (screenshot below). |

## Broke (round 2)

### N1: a sign-in begun with the old password finishes after the change (Major, not Must)
- Did: on :4434, A signed in through the page (password, then code) and changed Sample to N1. B did the password step with N1 and got an `attempt`. A then changed N1 to N2: 200 `{changed:true, otherSessionsEnded:true}`. N1 at the password step now answered 401. B then sent the code step with the old attempt and a valid code.
- Expected: an attempt opened with a password that has since been changed is refused (sign in again).
- Actual: 200 and a token. B's `GET me` answers 200 and A's answers 401, signed out by B. The attempt stays open for 15 minutes (`sign-in.ts:141` ATTEMPT_MS), and the code step never looks at a password change (`sign-in.ts:265-301`).
- Why it matters: the owner changes their password because they suspect someone has it. A person who had the old password and the second factor, and started a sign-in before the change, gets a fresh session up to 15 minutes later and signs the owner out. On Cognito this is the same while the challenge session lives.
- Not Must: AG-1-67 speaks of sessions, and this one starts after the change, so the 200 answer is not false. It needs the second factor too. The lead may rule otherwise: it is the same threat as round-1 B1, over a longer window.

### N2: the fail-safe itself can fail and leave the other sessions alive (Minor)
- Did: in process, with Cognito on the fake (`applyThenHang` 3 s, deadline 1.5 s). While the first transaction waited on Cognito, psql queued `select … for update` on the person's row and held it for 8 s.
- Expected: 503 PASSWORD_CHANGE_UNCONFIRMED, with every session ended.
- Actual: a Prisma P2028 error, which is not an HttpException, so the person gets a 500 after 9.8 s. The password **was** changed at Cognito, there is no `password-unconfirmed` revocation and no line, and the other sessions live on: this is the B4 outcome again. With a 3 s hold it works: 503, one row.
- Cause: the second transaction (`change-password.ts:190-197`) has no lock bound and no fallback. It runs on Prisma's 5 s default and needs the same row a slow holder may keep. It also throws from inside the `catch`, so this try is not given back. Rare: today's row holders keep the row for a few seconds at most.

### N3: on Cognito, a second sign-in in the same second outlives the change (Minor, read in code)
- Cognito's `auth_time` counts whole seconds. When a second door sign-in has the same `auth_time` as the recorded one, it is not recorded (`service.ts:178`, `lastSignInAt < authMs` is false), so both sessions live. The change then writes `authTime*1000 - 1` (`change-password.ts:175`), which leaves any session with the same second alive, and `lockPerson` finds no newer revocation. The answer still says `otherSessionsEnded: true`.
- This hole in one-session-at-a-time (AG-1-55) is older than this PR. It is noted because this row's answer now depends on it. The unconfirmed path does not have it: it uses `max(now, last, authTime)` with `<=`.

### N4: wrong words when the person's own row is busy (Minor)
- If a sign-in elsewhere holds the person's row longer than the 1.5 s lock wait, the change answers 503 FIRM_BUSY with "Someone else in your firm is changing staff right now. Try again in a moment." (`firm-lock.ts:22`, through `inFirm`). Nobody was changing staff. The person retries and gets 401, because that sign-in ended this session.

### N5: after "Not confirmed" the page still looks signed in, with both passwords in the fields (Minor; the uncommitted work addresses it)
- Did: at 1024 px with Chromium, the person signed in through the page. The answer to `me/password` was replaced with the server's 503 PASSWORD_CHANGE_UNCONFIRMED body, and the matching revocation row was written.
- Actual at head: the warning shows inside the open form. The Current password (14 characters) and New password (17 characters) fields keep what was typed, Save stays active, the header still shows the person's name, and nothing offers sign-in. The next Save, or a reload, lands on the sign-in page. There were no page errors, and the notice has role=status.
- Screenshot: `/tmp/claude-0/s/461097391814/scratchpad/shots/unconfirmed-1024.png` (scratchpad, not committed).
- The working tree's uncommitted `change-password.tsx` closes the form, clears the fields and adds a "Sign in again" button. Re-check this on the next head. With the form gone, also check where focus lands.

## Held
- **Deadlock**: I ran 60 rounds of 4 parallel requests for one person: 2 changes, a sign-in (at staggered offsets) and sign-out or admin sign-out-everywhere. There were 11 changes answering 200 and 109 answering 401, with no 500, no `40P01` and no `55P03` in api.log. The lock order is the same everywhere (firm FOR NO KEY UPDATE, then the person's row). Sign-in takes only the person's row, and its foreign-key KEY SHARE on the firm does not conflict with NO KEY UPDATE.
- **Two changes at once from one session**: they are taken one after the other under the firm lock, with 2 lines and no error. On the stand-in both answer 200, because the Sample password stays valid; this is local only. On Cognito the second would be refused as a wrong current password.
- **Refresh after a change**: this session's refresh cookie keeps working (200). After a `password-unconfirmed` row, refresh answers 401 SIGN_IN_AGAIN, `GET me` answers 401 and a further change answers 401 SESSION_REVOKED.
- **Unconfirmed racing a sign-in** (read in code): a sign-in recorded before the fail-safe sets `lastSignInAt`, and the revocation is at or after it. A sign-in recorded after it is dated later on the stand-in. On Cognito it is refused if its `auth_time` falls at or before the revocation, so the result is safe either way.
- **Permissions**: a garbage bearer, or a token sent only in the body, gets 401. `GET me/password` and `POST staff/:id/password` get 404, so no target id is possible. A suspended person gets 401 STAFF_NOT_ACTIVE, and a firm under security lock gets 401 FIRM_LOCKED. A role added mid-session does not block the change: the guard reads roles fresh and they agree. The sample-solo owner's change is written only to their own firm.
- Round-1 holds were not re-run except where touched (tries, secrets in lines, keyboard): the harness covers them and they pass.
