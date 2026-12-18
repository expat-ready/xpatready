Title: deploy: SIGNUP-NO-EMAIL (PF-5cog, R1.1) — no-domain staging sends from its verified SES domain, not the founder's own address

For the tech lead (Lead 13). Brief SIGNUP-NO-EMAIL, 18 Dec. Rows: PF-5cog (R1.1), FILM-1-READY lines 15 and 27. Decisions: P-1051, P-1045, P-566, P-502.

**State (08:2x IST): the cause is configuration only, and this PR carries the `deploy/cdk` change for it (a `deploy/` path: merged by the founder).**

* **Root cause.** The door, the outbox and the job worked: 00:58:24Z 202, then 00:58:26Z the platform send job `done` on copy 17bfc9cf. There were no error lines, and SES (production access) counts 1 send at 06:28:26 IST with 0% bounces (desk 6's read, PR comments). On no-domain staging every platform email goes out as `From: "ExpatReady" <PLATFORM_SES_SENDER>` (`ports/messages.ts:206`, `channels/email/ses.ts:51`), and `PLATFORM_SES_SENDER` is the founder's own hand-verified address (PF-4bv). The founder signed up with that work address, so SES delivered mail **From his own address to his own Gmail**, signed only for amazonses.com. That is unaligned with his domain's DMARC, and Gmail treats mail "from yourself" as his own. It was in neither his inbox nor spam (founder's read 07:4x IST). The SES and Gmail reads in §4b would name which of the two filters it was. Either way the same change removes it: send from the domain identity SES already lists as Verified, `staging.lab.expatready.com` (Easy DKIM, so DKIM-aligned).
* **Fix (this PR, `deploy/cdk`).** New optional context `-c xr:sesIdentity=<domain>`, no-domain mode only. With it, `xr:sesSender` must be an address at that domain, and the task's one SES statement covers that address and that domain identity, nothing else. Without it, nothing changes. Synth refuses it with a domain, off-shape, or with a sender not at it. `senderFindings` and the bypass check accept exactly the address, or the address plus its own domain. Tests: `test/ses-sender.test.ts` +2, which **fail on main (6 of 8 pass) and pass here (8 of 8)**; `npm test` 303/303; `npm run synth` exit 0. README "No-domain mode" says how to use it.
* **No app-code change.** The send was accepted (P-502: no change without a proven fault). The brief's "never show 'we sent' unless the send was accepted" held for this attempt: SES did accept it.

## 1. The send path, traced in code (main at 5aea3d8)

`POST /api/public/signup` → `PlatformSignUpController.signUp` (`api/src/platform/firms/routes.ts`) → `FirmSignUp.signUpDoor` (`signup.ts:179-200`):

1. Checks, any of which **refuses** with a 4xx/5xx (the page then shows an error, never "Check your email"): `ready()` (503 SIGNUP_NOT_SET_UP), per-IP limit (429), fields, password rule, country Active, current terms, plan, form stamp (400 RELOAD).
2. **Answers 202 `check-email` before any send.** `this.later(() => this.signUpWork(...))` (`signup.ts:199`) runs the work after the answer, on purpose (break M1/m4: the answer's time must not say whether the email is known). So the 202 says nothing about the send.
3. `signUpWork` (`signup.ts:203`), in the background:
   * `perEmail` (`signup.ts:460`): more than 3 tries to one address in an hour → **returns silently, nothing sent, no log line** (drop point D1).
   * Email not known → `CognitoSignUp.register` (`cognito-signup.ts:41`) → `MessagesMail.send({ platformAccount: true, templateKey: "platform.signup.verification" })` (`messages/send/mail.ts:37`): one transaction as `asBypass("platform.account.mail")` writes the rendered file (S3, platform space) and one `msg_outbox` row `audience=PLATFORM_ACCOUNT, state=QUEUED`; then the pending row (`platform_signup_pending`).
   * Email known (an existing staff row) → "You already have an account" or a set-password link email, same `MessagesMail` path.
   * **Any throw** here (S3 put, the bypass line, the outbox insert, the pending insert) is caught by `later()` and logged as `[sign-up] background step failed: <ErrorName>` (`signup.ts:249`); the person already saw "Check your email" (drop point D2).
4. After the commit, `dispatch` enqueues one pg-boss job on `messages.send` (key `msg.send:platform:<outboxId>`). An enqueue failure is **swallowed** and logged `messages: dispatch of <id> failed (...); the sweep sends it` (`mail.ts:75`); the minute sweep re-queues a QUEUED platform row older than 2 min (`messages.ts:430-444`) (D3, self-healing if the job runner runs).
5. The job (`Messages.deliverPlatform` → `sendPlatformRow`, `messages.ts:341-390`) sends through the email adapter chosen at start (`send/channels.ts emailAdapter`): **SES when `PLATFORM_ENVIRONMENT` is not `local` and `PLATFORM_SES_REGION` is set, else the `local` adapter** (demo inbox, nothing leaves). Staging's task sets `PLATFORM_ENVIRONMENT=test`, `PLATFORM_SES_REGION=<region>` and `PLATFORM_SES_SENDER` (`deploy/cdk/lib/service.ts:312-326`), and the deploy smoke reads `environment: test`, so on staging this is SES; the demo inbox is not in play.
6. SES refuses (AccessDenied, MessageRejected "not verified", throttling) → `ses.ts:57-61` throws `Error("messages: SES did not take <id> (<SES error name> <status>)")`; the try is counted on the row (`send failed: try n of 5`), one log line `messages: platform account outbox <id> send failed (Error), try n of 5`, a `job_error` line, and pg-boss retries; the 5th ends `FAILED` with one `send_failed` alert (D4). **SES counts no "send" for a refused call**, so the SES dashboard's 0 fits D1–D5 alike.
7. A task stopping (SIGTERM) while step 3 runs: `PlatformJobs`'s signal handler stops pg-boss and re-sends the signal (`platform-jobs.ts:54-56`); `later()` work is **not awaited**, so a sign-up whose work had not committed its outbox row is lost with no line (D5). Staging rolled a new task out **twice inside the attempt window** (below).

Not on this path, ruled out from code: a capture/demo mode (only the `local` adapter, not chosen with `PLATFORM_ENVIRONMENT=test` + region); a missing `PLATFORM_SES_SENDER` (the loader refuses to start in `test` without it, `config/settings.ts:68`, and the smoke reached a running app); the firm daily cap (platform rows have none, `mail.ts:73`).

Diagnosability gap found on the way: the SES error's name is inside the wrapped `Error`'s message, and `safeError` (`observability/redact.ts:102`) logs only `errorName`, so a refused send logs as `Error`, never `AccessDeniedException` / `MessageRejected`. The desk's SES read below covers that for now.

## 2. Is staging running current main? Yes, and it changed twice during the attempt

PF-5cog (#7533) merged 17 Dec 07:33:50 UTC (345d46e); its deploy run 50001834749 succeeded 07:45 UTC. Every later deploy succeeded. The `deploy` workflow's runs in the window:

| run | commit | staging job (UTC) | smoke |
|---|---|---|---|
| 50191048486 | 83aaa3f | 00:20:47 – 00:26:38 | every check passed |
| 50194782022 | 5aea3d8 (main now) | 00:45:03 – 00:50:38 | every check passed |

So the build holds PF-5cog. Each rollout starts a new copy beside the old one and stops the old one (RUNBOOK; staging runs 1 copy), so the founder's request may have landed on a copy stopped seconds later (D5), and the password held in memory for that sign-up (P-566) is lost with it by design. The smoke also prints `SKIP firm address: ... no-domain staging`, so **staging runs in no-domain mode**: no SES domain identity in the stack, `PLATFORM_SES_SENDER` is the hand-verified address (PF-4bv) and the task role may call `ses:SendEmail`/`ses:SendRawEmail` **only on `identity/<that address>`** (`service.ts:396`).

## 3. Can "Check your email" show without a 2xx? No

`web/.../signup/api.ts call()` throws on any non-2xx; `signup-page.tsx:74-76` sets `sentTo` (the "Check your email" screen) only after `post` returns. But the door's 2xx comes before the send (step 2 above), so the screen proves only that the form passed the door's checks. Two silent 202s also send nothing at all: the honeypot field `website` filled (a browser or password-manager autofill would do it; the field is off-screen with `autocomplete=off`) and a fill under 3 s (the page waits 3.3 s itself). Neither writes a log line.

## 4. Question for the tech lead: desk read

Read-only, AWS console, account of `xr-staging`, region ca-central-1. Never paste an email address, a code or a secret into the answer: answer with yes/no, counts, states, error names and times.

**(a) CloudWatch → Logs Insights**, log group `/xr/staging/app`, absolute time **2026-12-18 00:30:00 to 01:05:00 UTC**:

```
fields @timestamp, @logStream, level, event, route, status, queue, outcome, errorName, @message
| filter route like /public\/signup/
    or @message like /\[sign-up\]/
    or @message like /messages: /
    or queue = "messages.send"
    or event in ["job_error", "messages_sweep_platform_skipped", "jobs_stop_failed", "log_failed"]
    or @message like /SIGTERM|cannot start|Nest application successfully started/
| sort @timestamp asc
| limit 1000
```

Then, same group and time, which app copies were alive when:

```
stats count(*) as lines, min(@timestamp) as first, max(@timestamp) as last by @logStream
| sort first asc
```

Answer: each `POST /api/public/signup` line (time, status, log stream); every `[sign-up]` and `messages:` line (time, text with ids only); `messages.send` job lines (time, outcome); and the streams table (stream suffix, first, last).

**(b) SES** (Amazon SES → ca-central-1):
1. Account dashboard: production access (yes/no); Sending statistics for 17–18 Dec: sends, rejects, bounces.
2. Identities: the address staging sends from (the task definition's `PLATFORM_SES_SENDER`, step c): listed as an **email-address identity** (yes/no), status Verified (yes/no); its "Default configuration set" (none / a name). Is the founder's sign-up address the same identity (yes/no)?
3. Configuration sets: any set as the account default (none / name).

**(c) ECS** → cluster of `xr-staging` → the service → its current task definition revision → container `studio` → Environment: `PLATFORM_ENVIRONMENT` value; `PLATFORM_SES_REGION` value; `PLATFORM_SES_SENDER` set (yes/no) and equal to the verified identity in (b)2 letter for letter, case included (yes/no). Deployments tab: the times the two rollouts above reached steady state.

**(d) IAM** → the task role of that revision → its policies: the statement with `ses:SendEmail` — its Resource ARN's identity part equals the address in (c) letter for letter (yes/no).

**(e) If a read-only query editor is available** (else skip): `select state, state_reason, created_at, updated_at, sent_at from msg_outbox where audience = 'PLATFORM_ACCOUNT' and created_at between '2026-12-18 00:30Z' and '2026-12-18 01:05Z' order by created_at;` and `select created_at, used_at, outcome from platform_signup_pending where created_at between '2026-12-18 00:30Z' and '2026-12-18 01:05Z';` (no email column).

## 4b. Reads still open (they confirm, they do not block the fix)

1. CloudWatch → AWS/SES → `Delivery` (Sum, 1 minute), 00:55–01:10 UTC 18 Dec: non-zero minute (proves Gmail took it).
2. The founder's Gmail: search `in:anywhere subject:"ExpatReady verification code"` (this covers Sent, All Mail and Trash). Found (which label) or not.
3. SES → Identities → `staging.lab.expatready.com`: DKIM "Successful" (yes/no); Custom MAIL FROM status and "Behavior on MX failure"; Authorization tab: no policy (yes/no).

## 5. The founder's steps

1. Merge this PR (a `deploy/` path).
2. In the AWS session (RUNBOOK-deploy: estate changes are deployed by hand), run staging's usual `cdk deploy xr-staging …` with its usual values, but change the sender and add one: `-c xr:sesSender=no-reply@staging.lab.expatready.com -c xr:sesIdentity=staging.lab.expatready.com`. The running image takes the new `PLATFORM_SES_SENDER` at the new task revision. No secret changes.
3. **Retry the sign-up** (the one step): wait until the deploy shows the service steady (about 5 min). Open https://app.staging.lab.expatready.com/sign-up, sign up again with the same work address (a new sign-up replaces the pending one), type the fields by hand, and look in the inbox for "Your ExpatReady verification code" from no-reply@staging.lab.expatready.com, for up to 5 minutes.

If step 2 is refused at send time (the job's log line `messages: platform account outbox … send failed`), the domain grant is the place to look: SES's authorization of an address on its domain's identity is Unconfirmed from the docs and was not tried.

Tries so far: code trace 1, deploy history 1, web check 1, desk reads 2, deploy change 1. Nothing blocked.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqEwbYbZ7DxCRTNJMS
