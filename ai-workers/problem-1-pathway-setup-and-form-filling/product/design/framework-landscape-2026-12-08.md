# Framework landscape for due diligence and production readiness

For: multi-tenant B2B SaaS for Canadian immigration firms (NestJS + Prisma + PostgreSQL with row-level security, React + Vite, built by AI agents, GitHub Actions, Mergify, CodeQL, Dependabot). All sources were read on 8 Dec 2026. **Primary** means the framework owner's own page. **Secondary** means a reputable summary. Anything unverified is labelled "unverified". Legal points: Unconfirmed, no counsel.

The rule throughout: use the standard framework as the checklist and a standard tool as the evidence machine. Build nothing bespoke that one of these already covers.

---

## 1. DORA (software delivery performance)
**What it is:** Google's research programme. It measures how fast and how safely a team ships.

**What it checks.** There are five metrics. Primary source: https://dora.dev/guides/dora-metrics/ (page updated 5 Jan 2026).
- Throughput: **change lead time** (commit to production), **deployment frequency**, **failed deployment recovery time**.
- Instability: **change fail rate** (deploys needing a rollback or hotfix), **deployment rework rate** (unplanned deploys triggered by a production incident). Rework rate was added in 2024.

**Bands.** These are the last published fixed bands, from the 2024 report as summarised by Octopus (secondary): https://octopus.com/blog/2024-devops-performance-clusters

| Level | Deploy frequency | Lead time | Change fail rate | Recovery |
|---|---|---|---|---|
| Elite | On demand | < 1 day | 5% | < 1 hour |
| High | Daily to weekly | 1 day to 1 week | 20% | < 1 day |
| Medium | Weekly to monthly | 1 week to 1 month | 10% | < 1 day |
| Low | Monthly to twice a year | 1 to 6 months | 40% | 1 week to 1 month |

Rework rate has no published bands.

**Latest report.** The 2025 report is *State of AI-assisted Software Development*, published 23 Sep 2025: https://cloud.google.com/blog/products/ai-machine-learning/announcing-the-2025-dora-report
- It replaced the four tiers with seven team archetypes from a cluster analysis.
- Its finding is that AI use raises throughput but still raises instability. An AI-built product should therefore show stability evidence, not only speed.
- It also introduces a "DORA AI Capabilities Model" of seven practices.
- The full list of archetypes is unverified, because the PDF was not read.

**Minimum credible evidence in days:**
- A script or dashboard computing the five metrics from GitHub deployments, PRs and reverts over the last 30 to 90 days.
- A one-line definition of a "failed deployment".

**Tool:**
- Free/OSS: the GitHub API with a small script, or the OSS project **Four Keys** (Google, archived; unverified as of today).
- Paid: LinearB, Sleuth, DX.

**Over-engineering now:** a metrics platform, per-developer metrics, or an elite target for recovery time while you have no on-call.

## 2. SPACE (developer productivity)
**What it is:** a 2021 ACM Queue framework saying productivity has five dimensions. Measure at least three at once and never activity alone. Source: https://queue.acm.org/detail.cfm?id=3454124 (search snippet; the page itself was not fetched).

**What it checks:**
- Satisfaction and well-being
- Performance (outcomes)
- Activity
- Communication and collaboration
- Efficiency and flow

**Minimum evidence:** a short page mapping the metrics you already have to SPACE:
- outcomes (merged rows that pass QA),
- flow (PR cycle time, queue wait),
- collaboration (review turnaround).

For human-plus-agent teams, add founder satisfaction or interruptions.

**Tool:** GitHub Insights, with the same script as DORA.

**Over-engineering now:** surveys or productivity tooling. Investors rarely score SPACE directly. It mainly protects you from reporting PR counts as productivity.

## 3. Google SRE Production Readiness Review (PRR)
**What it is:** the gate Google SRE uses before taking on a service: "meets accepted standards of production setup and operational readiness". Primary sources: https://sre.google/sre-book/evolving-sre-engagement-model/ and the Launch Coordination Checklist at https://sre.google/sre-book/launch-checklist/

**What it checks.** These are the checklist sections:
- architecture
- capacity and load testing
- reliability and failover, including backup, restore and disaster recovery (DR)
- monitoring and alerting (including "monitoring the monitoring")
- security review
- automation, change control, canaries and staged rollout
- 10x growth headroom
- external dependencies and graceful degradation
- rollout schedule

**Minimum evidence in days:**
- A one-page PRR doc in the repo answering each section.
- SLOs for 2 or 3 user journeys.
- A k6 load test at 10x expected tenants.
- A tested database restore, with a timestamped log.
- Uptime and alert probes.
- A rollback runbook.
- An on-call or escalation note, even if it is one person.

**Tools:**
- **k6** (OSS) for load.
- Managed Postgres point-in-time recovery (PITR) plus a restore drill script.
- **OpenTelemetry** plus Grafana Cloud free tier or Sentry for errors.
- An uptime checker.
- GitHub Environments with required reviewers for a staged rollout.

**Over-engineering now:** multi-region active-active, N+2 redundancy, chaos engineering, a service mesh, or a formal error-budget policy before you have paying traffic.

## 4. AWS Well-Architected SaaS Lens
**What it is:** an AWS lens on the five-pillar Well-Architected Framework, specific to multi-tenant SaaS. The page dates from 4 Apr 2023 and was later revised. Primary sources: https://docs.aws.amazon.com/wellarchitected/latest/saas-lens/saas-lens.html and the design principles page.

The pillars are the five conceptual areas of the framework at that date: Operational Excellence, Security, Reliability, Performance Efficiency and Cost Optimization. The base framework has since added Sustainability, which is not in the lens.

**What it checks.** These are the lens's own principles:
- **Isolate all tenant resources** at every layer (SEC 2: cross-tenant access).
- **Bind user identity to tenant identity**, so a "SaaS identity" flows through all layers.
- **Limit developer awareness of tenancy**, using shared libraries and RLS rather than hand-written `where tenantId`.
- **Single automated, repeatable tenant onboarding.**
- **Tenant-aware operational views and metrics.**
- **Noisy-neighbour limits** (REL 1).
- **Measure the cost of each tenant.**
- **Customisation through configuration, not forks.**

**Minimum evidence in days:**
- An automated **cross-tenant isolation test suite**: tenant A's token tries every endpoint and query for tenant B's data, and RLS is tested with the app role and not the superuser. Run it in CI.
- A scripted tenant-onboarding command.
- Logs and metrics that carry a `tenant_id` label.
- Per-tenant rate limiting.

**Tools:**
- Postgres RLS (already chosen) with pgTAP or Jest integration tests.
- NestJS throttler.
- OpenTelemetry attributes.
- The AWS Well-Architected Tool, free in the console, if you host on AWS.

**Over-engineering now:** silo (database-per-tenant) for every tenant, tiered deployment models, or a full billing and metering platform before pricing is fixed.

## 5. SOC 2 readiness
**What it is:** an AICPA attestation by a licensed CPA firm against the **Trust Services Criteria (TSC)**.
- There are five categories: **Security**, always in scope ("common criteria"), plus the optional Availability, Processing Integrity, Confidentiality and Privacy.
- Source: secondary summaries, e.g. https://www.vanta.com/resources/soc-2s-trust-service-criteria. The AICPA text was not fetched.

**Type I vs Type II:**
- Type I says controls are suitably designed at a point in time.
- Type II says they operated effectively over an observation window. That is usually 3 to 12 months, often 3 to 6 for a first report. Sources disagree on the minimum: some say 3 months, KirkpatrickPrice says 6. Confirm with your auditor.

**Realistic timeline:**
- About **3 to 5 months to a first Type I from scratch**, or 10 to 12 weeks if basic controls exist. Auditor fieldwork alone takes 5 weeks to 2 months.
- Vanta's "two weeks" is a best case.
- Sources: https://vanta.com/collection/soc-2/soc-2-audit-timeline and https://www.vanta.com/collection/soc-2/soc-2-for-startups
- Type II therefore lands about 6 to 9 months or more after starting.

**What it checks.** The common criteria cover:
- governance and risk assessment
- access control (MFA, least privilege, quarterly reviews)
- change management (PR review, CI) — your Mergify and Approvals flow already counts
- vulnerability management
- logging and monitoring
- incident response
- vendor management
- backup, business continuity and DR
- HR (onboarding, offboarding, training)

**Minimum evidence in days:**
- A policy set of about 10 short documents.
- A risk register.
- A vendor list with each vendor's SOC 2.
- Branch protection exports.
- An MFA screenshot.
- A backup-restore log.
- An incident runbook.
- A one-page "SOC 2 readiness gap list" with the target audit date.

**Tools:**
- **Vanta, Drata, Secureframe** (paid, about US$7k to 20k+ per year; unverified pricing).
- Free/OSS alternative: **Comp AI / Probo** OSS (unverified maturity). A spreadsheet mapped to the TSC also works.

**Over-engineering now:** a Type II before revenue, or Processing Integrity and Privacy categories in the first scope. Start with Security, plus perhaps Confidentiality. Do not buy ISO 27001 on top.

## 6. WCAG 2.2 AA (accessibility)
**What it is:** the W3C Recommendation for web accessibility. Version 2.2 was published 12 Dec 2024 (it was first published Oct 2023). Primary source: https://www.w3.org/TR/WCAG22/

**What it checks:**
- Four principles: Perceivable, Operable, Understandable, Robust.
- A and AA success criteria: contrast, keyboard use, focus, labels, errors, resize and reflow.
- New in 2.2 at A and AA: Focus Not Obscured (2.4.11), Dragging Movements (2.5.7), **Target Size Minimum 24px (2.5.8)**, Consistent Help (3.2.6), Redundant Entry (3.3.7) and **Accessible Authentication (3.3.8)**.
- 4.1.1 Parsing was removed.

**Minimum evidence:**
- axe-core runs in Playwright against every main screen in CI, with zero serious or critical violations.
- A Lighthouse CI accessibility score.
- A one-hour manual keyboard and screen-reader pass on the 3 key journeys.
- A short **accessibility conformance statement**, a light VPAT/ACR, listing known gaps.

**Tools:** **@axe-core/playwright**, **Lighthouse CI**, and the free NVDA or VoiceOver screen readers.

**Over-engineering now:** AAA, a paid third-party audit before the first enterprise RFP, or a full VPAT 2.5 for all four editions.

## 7. OWASP ASVS 5.0 (application security)
**What it is:** OWASP's testable list of application-security requirements. Version 5.0.0 was released May 2025: https://github.com/OWASP/ASVS. It has about 350 requirements in 17 chapters (secondary).

**Levels.** They are cumulative:
- **L1** is a basic baseline and was made easier to reach in 5.0.
- **L2** ("Standard") is the recommended level for most apps holding sensitive data (OWASP Developer Guide, https://devguide.owasp.org/03-requirements/05-asvs).
- **L3** is for the most critical systems, such as high-value transactions or medical data.
- The exact 5.0 wording was not read, so it is unverified.

**Fit:** immigration PII covers passports, family, finances and sometimes health or criminal history. Target **L2**, plus selected L3 items for tenant isolation, encryption of sensitive fields, and audit logging.

**What it checks:**
- encoding and injection
- validation and business logic
- authentication and session management
- authorisation (including object-level, which is where cross-tenant bugs live)
- cryptography and secrets
- secure files and uploads
- API and web-service security
- logging and error handling
- data protection
- configuration and dependencies

**Minimum evidence:**
- A spreadsheet of L2 requirements marked met, partial or not applicable, with links to code or tests. AI agents can draft it in a day; a human spot-checks it.
- A **ZAP baseline** scan in CI.
- CodeQL with zero high-severity alerts.
- **gitleaks** in CI.
- Dependabot with an SLA, e.g. criticals within 7 days.
- An external pentest letter later.

**Tools:** **CodeQL**, **ZAP baseline GitHub Action**, **gitleaks**, Dependabot, **OpenSSF Scorecard** (repo hygiene score) and Semgrep CE.

**Over-engineering now:** full L3, a bug bounty, or a WAF rules programme. Plan **one external pentest**, about US$5k to 15k (unverified), before the first large customer or the data room.

## 8. Technical due diligence (investor and acquirer)
**What it is:** a reviewer's scored look at whether the codebase and team can carry the business plan. There is no single standard checklist, but published ones agree closely:
- madewithlove TDD checklist (https://madewithlove.com/guides/technical-due-diligence-checklist/): team and leadership (key-person risk), process (delivery, review, incidents, debt), codebase health (architecture at scale, tests, CI/CD, dependency risk), security and compliance, and fit with roadmap and total cost of ownership.
- TechCrunch checklist by the CEO of an M&A code-analytics firm (https://techcrunch.com/2022/10/26/a-prep-checklist-for-startups-about-to-undergo-technical-due-diligence/): roadmap, code quality, **IP** (assignment, licences, escrow, domains, backups and DR), security (incidents, pentests, certifications, data access), development process, **contributor concentration**, and DevOps and licence compliance.
- Newer checklists add **AI-assisted code generation risk** (secondary, dev.to).

**Minimum evidence:** a **data-room folder** in the repo:
- architecture diagram (C4)
- one-page PRR and security overview
- DORA snapshot
- test-coverage report
- SBOM and licence report
- IP assignment confirmation (founder and contractors; also confirm the AI tool terms assign output to you)
- infra cost per tenant
- risk register

**Tools:**
- SBOM: **GitHub dependency graph SBOM export** or **syft**.
- Licences: **ScanCode** or **license-checker**.
- Code health: CodeScene or SonarQube Community (OSS).
- Architecture: Structurizr (C4).

## 9. Canadian privacy: PIPEDA and Quebec Law 25
**PIPEDA (federal, private sector).** OPC breach guidance: https://www.priv.gc.ca/en/privacy-topics/business-privacy/breaches-and-safeguards/privacy-breaches-at-your-business/gd_pb_201810/
- It has 10 fair information principles: accountability, purposes, consent, limiting collection, limiting use and retention, accuracy, safeguards, openness, access, and challenging compliance. These come from Schedule 1, cited from general knowledge.
- **Breach duties:** report to the OPC and notify individuals "as soon as feasible" when there is a *real risk of significant harm*.
- **Keep a record of every breach of security safeguards for 24 months**, whether or not it was reportable.

**Quebec Law 25** (Act respecting the protection of personal information in the private sector, P-39.1). Mostly secondary law-firm sources plus the Légis Québec text: https://www.legisquebec.gouv.qc.ca/en/pdf/cs/P-39.1.pdf
- A named **person in charge** of personal information, published on the website.
- A **privacy impact assessment** for any new or overhauled information system, and before personal information leaves Quebec, which includes other provinces and foreign cloud regions.
- A **confidentiality incident register** covering all incidents, not only notifiable ones. Report "risk of serious injury" incidents to the CAI.
- Privacy by default, with the highest settings on.
- **Data portability** in a structured, commonly used format, since 22 Sep 2024.
- Penalties of up to C$25M or 4% of worldwide turnover.

**Role split:** your customers (the firms) are the controllers ("enterprises"). You are their service provider. You need a **DPA**, sub-processor list, data residency statement (a Canadian region such as AWS ca-central-1), retention and deletion, and export features.

**Minimum evidence:**
- A data inventory or map listing the PII fields.
- A PIA template completed for the product, which Quebec customers will ask for.
- A DPA template and sub-processor list.
- An incident and breach register that meets both the 24-month and Law 25 rules.
- Per-tenant export and deletion tested in CI.
- Encryption in transit and at rest.
- An audit log of who viewed which client file.

**Tools:** a free template PIA (CAI guide, in French) and a Markdown register. OneTrust and similar tools are over-engineering now.

**Over-engineering now:** a GDPR programme (unless EU clients), a full consent-management platform, or a DPO hire.

---

## Merged due-diligence scorecard (14 dimensions)

| # | Dimension | Source frameworks | What the reviewer looks at | 7/10 evidence | 9/10 evidence |
|---|---|---|---|---|---|
| 1 | Architecture and scalability | SaaS Lens, PRR (growth), TDD | Fit for 10x tenants without a rewrite; clear modules; no silos built for one customer | C4 diagram; one modular monolith; config not forks; k6 shows 10x expected load within SLO | Plus a written scaling path (named bottlenecks, when to shard or split); architecture decision records (ADRs) for major choices; repeatable load test in CI |
| 2 | Security and tenant isolation | ASVS L2, SaaS Lens SEC, SOC 2 CC6 | Cross-tenant access, authentication and authorisation, secrets, vulnerability scanning | RLS everywhere; isolation test suite in CI; CodeQL, gitleaks, Dependabot and ZAP baseline green; MFA | ASVS L2 mapping signed off; external pentest with criticals fixed; OpenSSF Scorecard ≥ 7; vulnerability-fix SLA met for 90 days |
| 3 | Code quality and tests | TDD | Readability, debt, coverage of business rules, type safety | Strict TypeScript; lint clean; ~70% coverage on domain logic; end-to-end tests for key journeys | Mutation or contract tests on rules; debt register with trend; static-analysis grade A |
| 4 | Delivery (DORA) | DORA, SPACE | Speed with stability, review discipline | 30-day DORA snapshot at High; every change through PR plus CI plus review | Elite throughput **and** change fail rate ≤ 10%; rework rate tracked; 90-day trend; AI-instability controls shown |
| 5 | Reliability, observability, operations | Google PRR, SaaS Lens Ops/REL | SLOs, monitoring, backups, incident handling | Uptime probe; error tracking; logs carry tenant_id; PITR backups; one restore drill logged; incident runbook | SLOs with burn alerts; tenant-aware dashboards; quarterly restore drill with RTO/RPO met; postmortems for incidents |
| 6 | Data protection and privacy | PIPEDA, Law 25, ASVS data protection | PII handling, residency, retention, breach readiness | Canadian region; encryption at rest and in transit; data map; breach register; DPA template | Product PIA done; per-tenant export and delete tested; field-level encryption for passport and ID data; access audit log visible to customers |
| 7 | Compliance readiness | SOC 2 TSC | Path to the certificate customers will ask for | Policies plus a gap list mapped to TSC Security; vendor list | Type I report issued, or auditor engaged with a dated plan; evidence collected automatically |
| 8 | Accessibility | WCAG 2.2 AA | Legal and procurement risk (public-sector and enterprise buyers) | axe-core zero serious issues in CI on all screens; keyboard pass | Manual audit of key journeys; published conformance statement or ACR; 2.2-specific criteria (target size, accessible authentication) verified |
| 9 | UX and product polish | TDD (product fit), journey tests | Does it look and work like a product a firm would pay for | Consistent design system; key journeys pass usability walk-throughs; clear errors | Measured task success and time on real user sessions; zero dead ends; French support for Quebec (unverified need, ask) |
| 10 | Documentation and onboarding | TDD, SaaS Lens (onboarding) | Can a new engineer or tenant get going fast | README to a running app in < 30 min; API docs (OpenAPI); one-command tenant onboarding | ADRs; runbooks; customer help docs; new engineer ships on day 1 |
| 11 | IP, licences, open source | TDD (IP) | Ownership of code, no copyleft traps, AI-output rights | IP assignment from all contributors; SBOM; licence scan with no GPL/AGPL in shipped code | Licence policy enforced in CI; AI vendor terms (output ownership, no training on your code) on file; domains and accounts owned by the company |
| 12 | Team, process, bus factor | TDD (team), SPACE | Key-person risk, can the process survive a departure | Written way of working; everything in the repo; two people can deploy | Agents reproducible from repo config; documented hand-over test passed by a new person; access managed by groups |
| 13 | Infrastructure cost | SaaS Lens (cost per tenant), TDD (TCO) | Gross-margin risk | Monthly cost known; cost per tenant estimated; budgets and alerts | Cost per tenant measured from tagged usage; unit economics at 10x and 100x; AI/LLM spend per tenant metered and capped |
| 14 | AI-specific risk | DORA 2025 (AI instability), ASVS, TDD | Quality of AI-written code; LLM features leaking PII | Human or independent review gate on every AI PR; CI security gates; no PII sent to models without a DPA | Measured AI-change fail rate vs baseline; prompt-injection and data-leak tests on AI features; model vendor zero-retention terms; AI use policy |

**How to use it:** score yourself every month. A 7 is "credible at seed DD"; a 9 is "credible at Series A or acquisition". Every 7 above can be produced with free GitHub-native tools in days. The items that need weeks or money are the SOC 2 Type I, the external pentest and the manual accessibility audit. Put those three on a dated plan rather than doing them now.

**Unverified items:**
- full list of the 2025 DORA archetypes
- exact wording of the ASVS 5.0 levels
- Vanta, Drata and pentest prices
- the Comp AI / Probo OSS projects
- status of the Four Keys project
- the SOC 2 Type II minimum period
- Law 25 details taken from law-firm summaries rather than the CAI guide
