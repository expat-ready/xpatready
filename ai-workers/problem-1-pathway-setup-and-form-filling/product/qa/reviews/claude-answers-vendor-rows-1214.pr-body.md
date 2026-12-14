records: vendor-audit rows: STRIPE-EMAILS-RETRIES, AWS-WAF, CONNECT-DISPUTES-REFUNDS, RDS-ROTATION-INSIGHTS, STRIPE-PROOF-TEST-MODE, plus 6 later rows

**What:** Lead 8's ask (14 Dec 06:4x IST), from desk 5's vendor audit (asked for by the founder). It adds five shaped BACKLOG rows for after M2–M4, each with a dup check, touch list, acceptance tests, a testable Done when, "Stop after 3" and a Size. Three are marked R1 risk: AWS-WAF, CONNECT-DISPUTES-REFUNDS and STRIPE-PROOF-TEST-MODE. It also adds six later rows, not shaped. Records only: BACKLOG.md and this body.

**Found in the dup check and the code (main b98370b0):**
- **Stripe emails:** our app sends only plan-change and cancel billing emails (`billing-emails.ts`), so Stripe's failed-payment, trial, expiring-card and renewal emails duplicate nothing. Smart Retries and tax registrations are already "dashboard" checklist lines in `stripe-setup.ts`; the row adds their state and date.
- **WAF:** PF-8cf had named WAF as the later row with its own cost, and this is that row. It's paid, so it needs the founder's cost yes first.
- **Connect webhook:** it handles account and payment events only. No dispute or refund event is handled.
- **RDS:** the admin secret is generated but never rotated; PF-8s's rotation covers the app's own secrets.
- **Not proven on Stripe:** `stripe-rail.ts` line 4 still says NOT PROVEN ON STRIPE YET. R1.91-4 and J91-PORTAL prove only the hosted portal.
- **AWS accounts:** separate accounts are already GTM-1 (TRK-8D-73), so they're tracked there, with no new row.
- **STANDARDS §1:** it says pino and a Redis-backed worker. package.json has pg-boss and no pino or Redis.

**Not yet:** desk 5's audit file isn't in the repository yet, so the section heading cites the ask. The path goes in when desk 5 gives it.

**Lead 8 approves the batch.** Docs check exit 0.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
