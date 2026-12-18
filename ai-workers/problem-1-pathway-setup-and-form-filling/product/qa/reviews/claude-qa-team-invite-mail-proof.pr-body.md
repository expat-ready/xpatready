Title: qa: TEAM-INVITE-MAIL-PROOF — Part 1, the Team invite's send path matches sign-up's From and SES identity after #7667

For the tech lead (Lead 17). Brief TEAM-INVITE-MAIL-PROOF, 18 Dec. Decisions P-1093, P-1096, P-1100, P-1102. qa files only.

**Part 1 (code, read-only, main 850c565338):** `qa/reports/2026-12-18-team-invite-mail-proof.md`.

* The invite (`identity/service.ts:476`) and sign-up (`firms/cognito-signup.ts:49`) both go MailPort → `MessagesMail` → `Messages` outbox → the one `email` adapter (`features/platform-messages.ts:46`) → `ses.ts:51`, which always sends From `PLATFORM_SES_SENDER`. #7667 changes only that value (deploy/cdk), so after its merge and the redeploy the invite is From `no-reply@staging.lab.expatready.com`, display name = the firm's.
* Reply-To: `SYSTEM_REPLY_TO` (`no-reply@expatready.example`) is passed but dropped by `MessagesMail` (`messages/send/mail.ts:9-10`, `:78-82`); a firm message's Reply-To is the firm's `contactEmail` (`messages.ts:144`, non-null). It cannot reach a real email: no bug logged.
* Risk R1 for Part 2: with no domain, the invite link's host is the load balancer's AWS name with a self-signed certificate (`deploy/cdk/lib/service.ts:469`), not app.staging.lab.expatready.com.

**Part 2:** waits for #7667 merged and deployed; checked every 15 min up to 3 h.

Question for the tech lead: the `TEAM-INVITE-MAIL-PROOF` row is not in `product/BACKLOG.md` on main (850c565338); is it on an open branch?

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrYAxd8m6VcacmiiJL
