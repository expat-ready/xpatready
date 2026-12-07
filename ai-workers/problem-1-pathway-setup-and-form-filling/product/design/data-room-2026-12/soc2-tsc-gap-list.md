# SOC 2 gap list against the Trust Services Criteria, 8 Dec 2026

**Format:** AICPA, *2017 Trust Services Criteria for Security, Availability, Processing Integrity, Confidentiality, and Privacy* (revised points of focus, 2022): every criterion, in its order, mapped to **met: <evidence>**, **partly met: <evidence>; rest → <row>**, or **gap → <row>**. Criterion names are short paraphrases; the AICPA text governs. **Evidence:** qa verdicts in `qa/CAPABILITIES.md` on `main` 471857333 (R1.n = a Release 1 capability, "Works" only from qa), the estate code `prototype/studio/deploy/`, the other files in this folder. **Rows:** `BACKLOG.md` rows (DD-1, DD-3, DD-5 on the fourth track, P-947; PL-5, IR-8; L-PIPE8, SEC-1), MVP-CHECKLIST §C items (C1–C33) where the owner is the founder, and **proposed rows** (GOV-1 to GOV-4, below) where nothing exists: the Lead decides whether to add them.

**This is readiness, not a report.** No auditor has looked; SOC 2 Type II is out of scope (P-947). The public "SOC 2 readiness" sentence belongs to the trust page (**PL-5 TRUST-EXTRAS**): see it there; it is not repeated here. *Legal points: Unconfirmed: no counsel.*

**Tally (61 criteria):** met 25 · partly met 22 · gap 14.

## Common criteria (Security), CC1–CC9
| Criterion | Short name | Mapping |
|---|---|---|
| CC1.1 | Commitment to integrity and ethics | gap → GOV-1 (code of conduct) |
| CC1.2 | Board independence and oversight | gap → GOV-1 (an oversight line for a founder-led company) |
| CC1.3 | Structures, reporting lines, authority | partly met: roles in `WAY-OF-WORKING.md` (product owner, tech lead, reviewer, qa); rest → GOV-1 for company roles |
| CC1.4 | Attract, develop, retain competent people | gap → GOV-2 |
| CC1.5 | Accountability for internal control | partly met: rule register with an enforcer per rule (`RULES.md`, P-611a); rest → GOV-1 |
| CC2.1 | Relevant quality information | met: qa register with run ids (`qa/CAPABILITIES.md`), DORA tool (`dora-snapshot.md`) |
| CC2.2 | Internal communication of objectives and responsibilities | met: `WAY-OF-WORKING.md`, `RULES.md`, `DECISIONS.md` (one line per decision) |
| CC2.3 | External communication | partly met: trust page (IR-8), SECURITY.md (C11); rest → PL-5 (subprocessors, security.txt) |
| CC3.1 | Objectives specified | met: Release 1 list `MVP-CHECKLIST.md`, launch conditions `RULES.md` |
| CC3.2 | Risks identified and analysed | partly met: `pia-draft.md` §5, `aws-staging-needs-2026-12-03.md` §5; rest → GOV-3 (one risk register) |
| CC3.3 | Fraud risk considered | partly met: trust/operating split and money arithmetic (R1.58, R1.59), audit chain (R1.97); rest → GOV-3 |
| CC3.4 | Changes that affect control identified | met: change rules with impact lines (P-254 in `DECISIONS.md`), STANDARDS §1 gate for new technology |
| CC4.1 | Ongoing and separate evaluations | partly met: qa after each merge batch, nightly suites; rest → C5 (outside penetration test) |
| CC4.2 | Deficiencies communicated and fixed | met: `qa/BUGS.md` with severities; Majors jump the queue (WAY-OF-WORKING step 6) |
| CC5.1 | Control activities selected | met: merge guard (ci, pr-rules, reviewer Approve on the exact head), push guard |
| CC5.2 | General controls over technology | met: pinned versions with lockfile hashes, branch rules, gate files merged only by the founder |
| CC5.3 | Policies and procedures deployed | partly met: runbooks `deploy/RUNBOOK-*.md`; rest → GOV-1 (written security policies) |
| CC6.1 | Logical access security | partly met: deny by default (R1.6 Works), walls per query (R1.4 Works); rest → R1.3 (QA-897), R1.5 |
| CC6.2 | Registering and authorising users | met: firm owner invites staff (R1.92, R1.20 seats); our staff invited on company domains (R1.117) |
| CC6.3 | Access changed and removed | met: lock-out on leaving and handover (R1.5 clause, R1.117 deactivate, check_pf117_deactivate_handover) |
| CC6.4 | Physical access | partly met: carried by AWS (no premises hold data); rest → GOV-4 (obtain and file AWS's own SOC 2 report) |
| CC6.5 | Disposal of data and assets | met: keep periods and closing (R1.105), legal hold (R1.85) |
| CC6.6 | Protection from outside threats | partly met: CloudFront, load balancer answers CloudFront only (PF-8cf); rest → DD-1 (headers, ZAP baseline) |
| CC6.7 | Data in transit and movement restricted | partly met: HTTPS end to end, TLS-only buckets (AUD-2c); rest → DD-1 (HSTS, CSP) |
| CC6.8 | Unauthorised or malicious software prevented | partly met: virus scan and type check (R1.66, R1.67), pinned dependencies; rest → DD-1 (gitleaks), SEC-1, DD-3 (image without dev packages) |
| CC7.1 | Vulnerabilities and configuration detected | gap → DD-1 (Scorecard, ZAP), L-PIPE8 (dependency audit), C6 (ASVS L2 self-check) |
| CC7.2 | Anomalies monitored | met: alarms reach a person (R1.13 Works), chain checker every 30 min (R1.97) |
| CC7.3 | Security events evaluated | partly met: breach register product (R1.86); rest → C18 (roles), `breach-register.md` |
| CC7.4 | Incident response | gap → C18 (incident plan with named roles), C17 (on call) |
| CC7.5 | Recovery from incidents | partly met: restore drill (R1.14), rollback to the last good image (C20); rest → DD-5 (drill on the deployed stack) |
| CC8.1 | Change management | met: one PR per row, reviewer Approve on the exact head, ci and pr-rules, founder approves production deploys (P-875) |
| CC9.1 | Business disruption risk mitigated | partly met: backups in two Canadian regions (R1.14); rest → GOV-3 (continuity plan) |
| CC9.2 | Vendor and partner risk | gap → GOV-4 (vendor reviews), PL-5 (subprocessor list) |

## Availability, A1
| Criterion | Short name | Mapping |
|---|---|---|
| A1.1 | Capacity managed | gap → DD-5 (k6 at 10× firms) |
| A1.2 | Environmental protections, backups, recovery infrastructure | met: AWS Backup with point-in-time restore, copy in ca-west-1 (R1.14) |
| A1.3 | Recovery plan tested | partly met: restore drill 10/10 (R1.14); rest → DD-5 (RPO and RTO measured on staging) |

## Confidentiality, C1
| Criterion | Short name | Mapping |
|---|---|---|
| C1.1 | Confidential information identified and protected | met: firm walls and private storage (R1.4, R1.65), secrets managed (R1.15) |
| C1.2 | Confidential information disposed of | met: keep periods, closing after 90 days (R1.105) |

## Processing integrity, PI1
| Criterion | Short name | Mapping |
|---|---|---|
| PI1.1 | Processing specifications defined | met: zod contracts on every input (R1.10), pathway rules with citations (R1.84) |
| PI1.2 | Inputs complete and accurate | met: checking every input (R1.10 Works) |
| PI1.3 | Processing complete and accurate | met: money arithmetic (R1.59), readiness check before a form is filed (R1.82) |
| PI1.4 | Outputs complete, accurate, timely | met: forms filled from one set of answers, checked (R1.80); statements (R1.111) |
| PI1.5 | Stored inputs and outputs protected | met: audit trail nobody can edit (R1.8), versions (R1.65) |

## Privacy, P1–P8
| Criterion | Short name | Mapping |
|---|---|---|
| P1.1 | Notice of privacy practices | gap → C24 (privacy policy), PL-5 |
| P2.1 | Choice and consent | met: consent per purpose (R1.28), gate before every send (R1.49) |
| P3.1 | Collection consistent with objectives | partly met: conditional questions (R1.83); rest → C24 (stated purposes) |
| P3.2 | Explicit consent for sensitive information | gap → C24, C26 (AI on client documents needs a stated basis) |
| P4.1 | Use limited to stated purposes | partly met: consent gate (R1.49); rest → C24 |
| P4.2 | Retention | met: keep periods (R1.105), legal hold (R1.85) |
| P4.3 | Secure disposal | met: closing and deletion after export (R1.105, R1.22) |
| P5.1 | Access for data subjects | met: one person's data as a logged export (R1.34) |
| P5.2 | Correction | partly met: one person record, safe merge (R1.29); rest → C24 (stated process) |
| P6.1 | Disclosure to third parties with consent | gap → C26 (statement of what leaves), PL-5 |
| P6.2 | Record of authorised disclosures | gap → GOV-4 (disclosure log beyond the audit trail) |
| P6.3 | Record of unauthorised disclosures | partly met: breach register (R1.86, `breach-register.md`); rest → C18 |
| P6.4 | Third parties' commitments obtained | gap → GOV-4, `processor-agreement-template.md` for our own subprocessors |
| P6.5 | Third parties report unauthorised disclosures | gap → GOV-4 |
| P6.6 | Notice of breaches to data subjects | partly met: firm notices (R1.86); rest → C18 |
| P6.7 | Accounting of disclosures on request | gap → C28 extension (none yet) and GOV-4 |
| P7.1 | Quality of personal information | met: duplicate warning and safe merge (R1.29) |
| P8.1 | Inquiries, complaints, disputes | partly met: complaints record (R1.109), data-request register (R1.85); rest → C25 (privacy officer) |

## Proposed rows (no row exists; for the Lead, P-526 dup check: `grep -ci` in `BACKLOG.md` for "security policy", "vendor review", "risk register", "background check", "code of conduct", "continuity plan", "GOV-1": 0 each)
* **GOV-1 POLICIES:** information-security policy set (code of conduct, access, change, incident, acceptable use) from a standard template (for example the open-source policy sets SOC 2 tools publish); oversight line; company roles. Founder and counsel. *Unconfirmed: no counsel.*
* **GOV-2 PEOPLE:** hiring checks, security training, contractor terms. Founder.
* **GOV-3 RISK AND CONTINUITY:** one risk register (folding `pia-draft.md` §5 and `aws-staging-needs` §5), a business-continuity page.
* **GOV-4 VENDORS:** a review per subprocessor (its SOC 2 or ISO report, its terms, data location), feeding PL-5's list.
