Title: records: PRICING-RESEARCH — pricing exercise page with three priced options and one founder question

No migration; no shared contract changed (records only: one design page and this body).

## Explainer
What changed: new page `product/design/pricing-research-2026-12-17.md`, the pricing exercise promised for 17 Dec. It quotes the founder's decided pricing rows word for word (AIW-D142 per firm with user bands, AIW-D144, AIW-D111, AIW-D114, AIW-D115, AIW-D116, AIW-D199), shows what /pricing has today (CAD 49/99/199 Sample, three bands, no allowance), lists competitor prices with URL and date read, the cost to serve per firm and per prepared application (cited file:line), three priced options on the four bands with seats, monthly and yearly price, applications included and the price per extra application, and where prices should live (plan table as master, Stripe as its charging copy). It ends with one founder question and a recommendation (Option B: CAD 149/279/449/599, CAD 29 per extra application).
Why: the founder said on 17 Dec that his pricing changes and the pricing research are not on /pricing; this page lets him choose the figures that PRICING-APPLY then builds.
What could break: nothing. Records only; the app is not touched.

## What and why
* Competitors (read 17 Dec 2026): Visto, Officio, Immicase, CaseEasy, Docketwise, INSZoom, Clio, each with URL and how it was read.
* **Limit, said plainly:** every vendor host failed to resolve under this cloud session's network rules, so prices were read through a web search index (vendor page where the index had it, else a third-party listing, each marked) and cross-checked against our own 3 Nov direct read (`reports/verify-2026-11-03/V4-best-in-class.md`). The private repository (R1 competitor summary) is not attached to this session (HTTP 403); the page says so and works from the vendors' pages.
* All prices on the page are Sample until the founder decides; taxes marked "Unconfirmed: no counsel".

## Plan
1. Read decided rows, plan table migrations, cost notes. Done.
2. Read vendor prices (direct fetch refused; search index). Done.
3. Write the page, check-docs, names. Done.
4. Push; question to the current Lead.

Duplicate check: searched BACKLOG (row PRICING-RESEARCH only, records batch 3 branch lead/2026-12-17-l7-b3b), main's files (`git grep -i pricing-research`), branches on origin; none.

## Done when; stop after 3 tries
Done when:
* the page is pushed on this branch with this body;
* every competitor price carries a URL and the date read (17 Dec 2026, or 3 Nov 2026 for the marked cross-check);
* `bash product/tools/check-docs.sh` prints "docs OK";
* the one founder question with the recommendation is sent to the current Lead.

Stop after 3 tries on any step, then "Question for the tech lead".

Mutation: none (records only; no code or test changed).

## Checks
* **Docs:** `bash product/tools/check-docs.sh`: docs OK, exit 0.
* **Names:** `names-check.sh` on the page: no personal name.

On the demo: nothing (records).
Cost: US$0. Live AI off.
Docs read: none (no new library API)

---
🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpEjRAbBnPs57xr5w6
