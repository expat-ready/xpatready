Title: records: Expat Ready's own Google Cloud organisation, routes, cost and downtime (GOOGLE-ORG-SETUP, P-1105)

Status: ready for review (records only; not labelled).

**Records only:** one new file, `product/evidence/google-org-setup-2026-12-18.md`, plus this body. No DNS, Google account, Workspace or Cloud setting was signed in to or changed. Live AI off. Cost: US$0.

**Why.** Lead 15's brief GOOGLE-ORG-SETUP (P-1105: the founder chose "Pause; set up expatready.com first"). Production Google sign-in (CR-735, ~20 Dec) and the Gmail/Calendar review need a project in Expat Ready's own organisation. Today expatready.com is a secondary domain in the other company's Google account. Builds on https://github.com/expat-ready/xpatready/pull/7684 (§5, §8).

**Findings (all quoted from Google's pages, read 18 Dec 2026):**
- An organisation comes only with a Workspace or Cloud Identity account. Each organisation has exactly one domain, and a domain can be in only one Google account. Standalone organisations have no domain and are only for new Cloud customers.
- Cloud Identity Free costs US$0 but has **no Gmail**. To keep the founder's mailbox on the domain, we need **Workspace Business Starter: US$8.40 per user per month** (Flexible) or US$7 (annual).
- **The organisation can exist today without touching mail.** Google's "separate an account" route starts the new account on a placeholder subdomain (`temp.expatready.com`). On the later primary-domain switch Google says "there's no impact to your projects or resources". So the production sign-in project can be created in our organisation before ~20 Dec.
- The mail move means **up to 48 hours** with no mail at `@expatready.com` (24 hours or 48 hours by Google's pages; 7 days if the old account came through a reseller). MX stays `smtp.google.com`. The only zero-downtime route, Domain Transfer Divestiture, is sales-led and needs at least 5 destination users.
- Brand verification needs a Search Console owner who is Owner or Editor on the project. It does not name an organisation as a need.
- What stays with the other company: its account and organisation, the founder's old user (renamed) with its data and licence. Its super admin must click "Authorize" (mail copy) and "Remove domain".
- **Recommendation:** route A, a new Workspace Business Starter account at about US$8.40 a month. Phase 1 (today, no downtime): the organisation and the production project. Phase 3: one weekend window. There are 24 founder steps, 4 where he types passwords, codes or card details, and 4 for the other company's admin.

**Open for the Lead:** (1) `design/accounts-register.md` row 8 calls the Workspace mailbox "Expat Ready's own", but the brief says it is in the other company's account; please correct the register. (2) The GOOGLE-ORG-SETUP row is not in `BACKLOG.md` on `main`. (3) Reseller question for the founder. (4) The new organisation's security-baseline constraints were not read.

**Sources read.** First try: `knowledge.workspace.google.com` and `docs.cloud.google.com` (Google's help pages now redirect there) were refused. Second try: the founder allowed them and `workspace.google.com` on the environment card, and every quote was read then. The pricing page's prices load from a host that is still refused, so the prices are quoted from Google's billing help pages.

Done when: the page is pushed, every claim is cited, there is one recommendation with its cost and downtime, and a one-screen "For the tech lead" summary is in the file. All are met. Stop after 3 tries: none was hit.

Duplicate check: searched `product/evidence/`, `product/design/` and open PRs for "organisation", "Cloud Identity" and "secondary domain". Related: `design/domain-check-2026-12-08.md` (https://github.com/expat-ready/xpatready/pull/5913) and https://github.com/expat-ready/xpatready/pull/7684. Neither covers the organisation or the domain move, so this is not a duplicate.

Checks: records-only (no suites selected). Mutation: none (no code). Explainer: none (records). On the demo: nothing changes on :4400.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqjTLzoa8eZDaLBCqJ
