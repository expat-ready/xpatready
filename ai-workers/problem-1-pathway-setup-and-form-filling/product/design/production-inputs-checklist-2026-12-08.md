# Production inputs: the founder's one sitting (P-938, P-957; Lead 60, 8 Dec 2026)

The founder types every secret himself, in the AWS console, GitHub settings or Cloudflare; never the Lead, never a desk, never into a chat. The desk guides the sitting. Needed-by dates are the Lead's proposal, working back from the 28 Feb 2027 date with two weeks' buffer; each is IST.

Source of the list: P-938 (Lead 45's read of main a09207351e, 7 Dec): `xr-production` is in code (`deploy/cdk/lib/app.ts:14-16`) but never deployed; its first create fails by design until PF-PRD1 merges (`service.ts:139`).

| # | Item | Why | Who does it | Needed by (IST) |
|---|---|---|---|---|
| 0 | **The monthly cost figure** for `xr-production` (Multi-AZ m7g.large, 2 NAT gateways, 2 tasks, load balancer), from AWS's pricing calculator, cited | P-938: production is a second always-on estate outside the US$25/week staging cap (P-875); he decides with the number in front of him | Lead (a read-only lane computes it before the sitting) | 11 Dec 18:00 |
| 1 | **Yes or no to that monthly cost** | Nothing is created in production until he says yes (P-938) | Founder | 12 Dec 12:00 |
| 2 | **Merge PF-PRD1** (production's first create with 0 tasks) | Without it the first create fails and a rollback blocks the retry (`cdk/README.md:92`); deploy/ paths are merged by the founder | Founder (a lane builds it first) | 13 Dec |
| 3 | **Cloudflare NS record** delegating the production subdomain to Route 53 | The certificate and the app's address need the zone; DNS is his account | Founder, in Cloudflare | 15 Dec |
| 4 | **GitHub `production` environment** with required reviewer = founder | The deploy workflow only reaches production through it; a person approves each production deploy | Founder, in GitHub settings | 15 Dec |
| 5 | **Alarm email address** for production alarms | Alarms must reach a person; budget and health alarms (DD rows) send there | Founder | 15 Dec |
| 6 | **Production Stripe keys** (live secret key, webhook secret) into AWS Secrets Manager `xr/production/…` | Real card payments (R1.57, R1.91); test keys never go to production | Founder types them | 20 Dec |
| 7 | **Production BoldSign key** | Real e-signatures (R1.54) | Founder types it | 20 Dec |
| 8 | **Production Zoom credentials** | Real meeting links (bookings) | Founder types them | 20 Dec |
| 9 | **Secret-box key** for production | Encrypts stored secrets; one per environment, never copied from staging | Founder generates and types it (the runbook's command) | 20 Dec |
| 10 | **How the first real firm is created** (sign-up by the firm, or created by our Platform Owner) | Not in code today (P-938 (3)); decides the first-owner path in production | Founder decides; Lead shapes the row | 20 Dec |
| 11 | **First production deploy** and smoke against the production address | Proves R1.1 on production, not only staging | Lane runs it; founder approves the GitHub environment step | 22 Dec |

Not in this sitting: staging items (R1.1's staging deploy and sign-up today) and outside-dependency items already tracked by the Enforcer (C18).
