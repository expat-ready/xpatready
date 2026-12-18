# TEAM-INVITE-MAIL-PROOF — Part 1: the invite's send path, from the code (qa, 18 Dec)

Brief TEAM-INVITE-MAIL-PROOF (Lead 17, 18 Dec 11:3x IST). Decisions P-1093, P-1096, P-1100, P-1102. Read-only, main at 850c565338. Paths below are under `prototype/studio/`.
Note: the row `TEAM-INVITE-MAIL-PROOF` is not in `product/BACKLOG.md` on main at 850c565338 (grep finds nothing), so this note follows the brief's text.

## Verdict

1. **Same From address and same SES identity as sign-up: yes.** Both paths end in the one SES adapter instance the app builds at start, and that adapter always sends `From: <display name> <PLATFORM_SES_SENDER>`, whatever address the message was rendered with. #7667 changes only `PLATFORM_SES_SENDER` (and the task role's grant) through `deploy/cdk`; it has no app-code change. So once #7667 is merged **and** staging is redeployed with `-c xr:sesSender=no-reply@staging.lab.expatready.com -c xr:sesIdentity=staging.lab.expatready.com`, the invite goes From `no-reply@staging.lab.expatready.com` exactly as sign-up's does.
2. **Display name differs, on purpose:** sign-up is `ExpatReady`; the invite is the firm's Sender name (branding) or else its operating name.
3. **Reply-To: the placeholder `no-reply@expatready.example` cannot reach a real email on the running app.** The invite passes `replyTo: SYSTEM_REPLY_TO`, but the app's MailPort is `MessagesMail`, which drops `MailMessage.replyTo` and renders a firm message with Reply-To = the firm's `contactEmail` (non-null, set at sign-up to the Owner's sign-up address). `SYSTEM_REPLY_TO` is only ever read by the in-memory `LocalMail` (tests). No bug logged for it. Part 2 confirms it on a real email.

## The hops, file:line

| # | Hop | Invite (firm message) | Sign-up (platform account message) |
|---|---|---|---|
| 1 | Caller | `api/src/platform/identity/service.ts:495` `invite` → `:506` `emailInvitation` (also batch `:538`, resend `:577`) → `:476` `this.mail.send({ firmId, replyTo: SYSTEM_REPLY_TO, templateKey: "identity.invitation", … })` | `api/src/platform/firms/cognito-signup.ts:49` `this.mail.send({ platformAccount: true, replyTo: "no-reply@expatready.com", … })` |
| 2 | MailPort bound in the app | `api/src/features/platform-staff-read.ts:53` `{ provide: MAIL_PORT, useExisting: MESSAGES_MAIL }`; `api/src/features/platform-messages.ts:58` `MESSAGES_MAIL` = `new MessagesMail(...)` | same |
| 3 | MessagesMail | `api/src/platform/messages/send/mail.ts:35` `send` → `:78-82` firm input (no `replyTo` field: header comment `:9-10` "MailMessage.replyTo and templateKey are not used") → `:98` `dispatch(firmId, …)` | `mail.ts:67-75`: `PlatformAccountSend`, `dispatch(null, …)` |
| 4 | Outbox row and rendered file | `api/src/platform/messages/send/messages.ts:104` `send` → `:112` reads the firm's `contactEmail` → `:143` `emailBrandOf` (name = Sender name or operating name, `branding/branding.ts:88`) → `:144` `render(…, { name: brand.name, replyTo: firm.contactEmail })` → `ports/messages.ts:210` `from: { name, address: PLATFORM_FROM }, replyTo: sender.replyTo` | `messages.ts:184` `sendPlatform` → `:189` `render(…, ACCOUNT_MAIL_FROM.default)` → `ports/messages.ts:206` `from: { name: "ExpatReady", address }, replyTo: address` (`settings.ts:256`, default `ports/messages.ts:26` `no-reply@expatready.com`) |
| 5 | Job | `messages.ts:274-277` `deliver` → `:302` `deliverFirm` (consent gate, daily cap) → `:321` `this.d.channels.get("EMAIL")` → `:329` `adapter.deliver` | `messages.ts:275` → `:343` `deliverPlatform` → `:372` `sendPlatformRow` → `:384` same `channels.get` → `:386` `adapter.deliver` |
| 6 | Channel registry (one instance per process) | `features/platform-messages.ts:46` `const email = emailAdapter(config, …)`; `:52` `appChannels(withMailbox(email, …))`; `messages/channels/mailbox/adapter.ts:44` no `r.mailbox` (an invite has none) → straight to `email.deliver` | same |
| 7 | Adapter choice | `messages/send/channels.ts:20-21`: SES when `PLATFORM_ENVIRONMENT` ≠ `local` and `PLATFORM_SES_REGION` set, `sender: config.ses.sender` (`config/settings.ts:279` ← `PLATFORM_SES_SENDER`, required in `test` by `:68`) | same |
| 8 | SES send | `messages/channels/email/ses.ts:51` `from: { name: r.from.name, address: o.sender }, replyTo: r.replyTo` (the rendered address is replaced by `o.sender`) | same line |
| 9 | Value of `PLATFORM_SES_SENDER` on staging | `deploy/cdk/lib/service.ts` `sesSenderOf` / `xr:sesSender`; #7667 adds `sesIdentityOf` and the domain identity to the task role's one SES statement | same |

**Correction (Lead 18 on #7714, 12:3x IST):** live staging runs in **domain mode** (staging.lab.expatready.com), not no-domain. In domain mode the stack verifies its own domain identity and the task already sends as `no-reply@staging.lab.expatready.com` (`deploy/cdk/lib/service.ts` `sesSenderOf`, default `no-reply@<domain>`), and `sesIdentityOf` refuses `xr:sesIdentity`, so #7667's hand-deploy line does not apply there. The code verdict above holds either way: whatever `PLATFORM_SES_SENDER` the live task has, the invite and sign-up both send From it (hop 8). The desk is reading the live task definition and running `cdk diff` (read-only) to confirm which value is live.

So on staging, the invite should read: **From** `"<firm Sender name or operating name>" <no-reply@staging.lab.expatready.com>`, **Reply-To** the firm's contact address (the qa firm Owner's sign-up address), **Subject** `You are invited to join <operating name>` (`service.ts:476`).

## Risks for Part 2 (not bugs yet)

* **R1, the link's host (applies only in no-domain mode; Lead 18 says staging is in domain mode, where the link is `https://app.staging.lab.expatready.com`, `service.ts:334`).** The invite link is `publicLink("/invitation#t=…")` (`service.ts:477`, `identity/session/links.ts:21`) on `STUDIO_PUBLIC_URL`. With no domain, the stack sets that to the load balancer's AWS name with a **self-signed** certificate (`deploy/cdk/lib/service.ts:469`), or the CloudFront name in edge mode (`:457`); only a domain stack uses `https://app.<domain>` (`:334`). So the email's link may open on an AWS host behind a certificate warning, not on app.staging.lab.expatready.com. Part 2 reads the host from the real email; a certificate warning on the link would be logged as a break against the staging-domain row (R1.24 / FILM-1-READY), not against this row.
* **R2, daily cap.** A firm message counts against the firm's daily cap (`messages.ts:325-328`); a trial firm's cap could hold the invite ("held by the daily limit"). Use a qa firm that has sent little today.
* **R3, From name for a qa firm.** If the qa firm has no Sender name, the display name is its operating name (no "ExpatReady").

## Side note (sign-up path, not this row)

Sign-up's Reply-To is `ACCOUNT_MAIL_FROM`, default `no-reply@expatready.com` (`ports/messages.ts:26`, labelled Sample in `settings.ts:256`), not the staging sender. It is on the production domain, not a placeholder domain, so it is not logged here; the Lead may want it set on staging to the staging sender. Question for the tech lead on the PR.

## Part 2 status

**Waits on the staging deploy; desk walk.** #7667 merged 18 Dec 06:25Z (11:55 IST); the image deploy (run 50239830073) succeeded 06:51Z. Lead 18 (#7714, 12:3x IST): no hand deploy has run yet, and this cloud qa session gets neither a qa firm sign-in nor a qa mailbox, so Part 2's browser steps (sign in as a qa test firm, never Maple's; invite a qa mailbox from Team; read From, Reply-To, subject, time in IST; follow the set-password link to authenticator enrolment, with screenshots) are a **desk walk after the deploy**, posted on #7714 with no passwords, codes or links. The Lead owns Part 2 in STATE. This qa lane stopped here (checks 1-4 of 12, 11:54-12:42 IST).
