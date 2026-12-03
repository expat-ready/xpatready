# R1.98 Question 1: should LMIA case work get its own capability rows? (30 Nov 2026)

Prepared for the tech lead on the founder's 30 Nov ask ("research competitors, lawyers' websites, rules, Canadian government websites, RCIC rules; best-in-class analysis, decision and recommendation"). Read-only research; nothing built or committed by this note. Legal points are marked **Unconfirmed: no counsel** (P-541). All official values were read on 30 Nov 2026.

## 1. The question

`qa/CAPABILITIES.md` row **R1.98 "Corporate clients, employers, LMIA"** (Partial, qa 20 Nov on main 4a44f5832) has the Done when: *"A corporate prospect with company and contacts is created and won; employer and contacts carry onto the case; LMIA case work gets its own capability rows."* No LMIA capability rows exist, so qa could not give a verdict (P-606 (2)). P-607 (5) (15 Nov) keeps LMIA in Release 1, scheduled last in the case-side lane, amending P-568 for row 98.

What exists on `origin/main` today (checked 30 Nov):

| Part | What it is | State on main |
|---|---|---|
| FO-2b, FO-8 | Corporate prospect, won → company client with contact | Merged, green (61/61, 43/43); no screen for the corporate prospect (QA-604, FO-4c has no row) |
| CS-98r | Cited LMIA rule tables (wage threshold, advertising, validity, refusal and cap lists, fee) | Brief only |
| CS-98a | LMIA file tables (`case-corporate.prisma`) | Brief only |
| CS-98b | Open and set up an LMIA file, stream proposal, warnings | Brief only |
| CS-98c | Recruitment record, advertising clock, candidate log, report | Brief only |
| CS-98d | Submit, officer contacts, decision, validity, fee | Brief only |
| CS-98e | Positions to workers, "Create work permit case" | Brief only |
| CS-98s1, CS-98s2 | LMIA board, file screens | Concept r2 approved (22 Nov, #3002); not built |
| CS-98s3a/b/c | Onboarding lines, quality check and sign-off, their screens | Brief only |
| X-20 | Deferred: after-approval change requests (AG-17-62..68), **inspection pack (AG-17-53)**, dashboard, quick LMIA check, CSV import, portal views | Out of Release 1 (Lead, batch 3) |

No CS-98 code, schema or test is on main. The only LMIA in the app is the Sample employer case stand-in (SI-10) that C1.3 uses.

## 2. What the rules and the market say (summary of evidence)

**Official rules that an LMIA file must prove** (sources in §8):

* **Two wage streams split by a cited threshold**: provincial or territorial median hourly wage plus 20% (e.g. Ontario CAD 36.92, BC 38.40, Alberta 37.50 for LMIAs received as of 17 Jul 2026) [S1].
* **High-wage**: at least 3 recruitment activities, Job Bank plus 2 more, one national; 4 consecutive weeks within the 3 months before applying; one activity ongoing until the decision; Job Match invitations; **transition plan mandatory**; prevailing wage = the higher of the Job Bank median and the wage paid to current employees; business-legitimacy documents [S2].
* **Low-wage**: 8 consecutive weeks within 3 months; youth (15-30) and 2 under-represented groups; 10% cap (20% for some sectors) per work location; **refusal to process** below the threshold in a census metropolitan area with unemployment 6% or more [S3].
* **Fee** CAD 1,000 per position, not refunded on withdrawal, and **cannot be paid by or recovered from the worker** [S2, S3]. Recruitment fees may never be charged to workers [S2].
* **Validity**: a positive LMIA is valid up to 6 months; the expiry is the date by which the worker must have applied for the work permit [S4].
* **Worker side**: the worker needs the job offer and the LMIA number from the employer [S5].
* **After approval**: employers keep records **6 years from the first day of employment**; inspections up to 6 years; penalties up to CAD 100,000 per violation, CAD 1 million a year, or a ban [S6, S7].

**Conduct rules** (§6): the CICC Code defines the client by the consultation or service agreement [S8 s.1], requires a written service agreement with each client [S8 s.24(1)], written disclosure and consent for any conflict [S8 s.15(1)], confidentiality for each client [S8 s.28(1)], and special conditions when the licensee also helps an employer hire the client [S8 s.17]. Lawyers acting for both employer and worker must tell each that nothing is confidential between them [S9 r.3.4-5].

**Competitors** (public pages only; no product trial):

| Product | LMIA or labour-market evidence visible on public pages |
|---|---|
| Mitratech INSZoom | Employer and employee stakeholder portals, reports [C1]; its Canadian must-have list names compliance updates and forms, **no LMIA, recruitment or employer item** [C2] |
| Docketwise (US) | PERM workflow: "from running ads to tracking applicants", interview records, audit readiness [C3]; no Canadian LMIA |
| Officio (Canada) | Case, client, forms, billing, portal [C4]; no LMIA-specific evidence found |
| Clio (Canada) | Retainers, document sharing, e-signature for immigration [C5]; no LMIA workflow |
| Cerenade, Imagility | No public LMIA material found on search (Imagility is US-focused); not confirmed |

The team's own market scan (AG-17 §1, 27 Sep) reached the same view: competitors fill forms; recruitment compliance, a pre-submission quality check, post-approval compliance and wage checks are largely missing. This research did not find a public counter-example.

**Law firms' LMIA services** (what employers buy): stream and eligibility strategy, application preparation, recruitment, wage and record-keeping advice continuing after approval, refusal-risk review, and **audit or inspection response** [L1]; representation during ESDC or IRCC inspections and building compliance practice beforehand [L2]; LMIAs plus "supports audits and inspections" [L3]. Every firm sold inspection support as part of the LMIA service.

**What follows:** the best-in-class edge is evidence: the advertising clock, candidate log, ad/offer/job consistency, and a file an inspector can be shown six years later. Forms and portals are table stakes. The inspection pack that X-20 deferred is the item employers' lawyers sell most visibly after the application itself.

## 3. Options compared

| | A. Keep LMIA as parts inside R1.98 | B. New top-level rows (R1.122 onward) | **C. Sub-rows R1.98a-f that roll up to R1.98 (recommended)** | D. Take LMIA out of Release 1 |
|---|---|---|---|---|
| What changes | Rewrite the Done when to list LMIA clauses | 5-6 new map rows; total 110 → 116 | 6 sub-rows under R1.98; R1.98 is Works only when its front-office clause and all six are Works | Move CS-98* to X |
| Honest status | Poor: one Partial hides 11 parts for weeks | Good | Good: each journey gets its own verdict, walk and evidence | n/a |
| Count and targets (P-874: 78 by 1 Dec, 93 by 3 Dec, of 110) | Unchanged | Denominator grows by 6; targets need re-basing | **Unchanged** (still one counted row) | Count falls; contradicts the team's Release 1 |
| Fits decisions | P-607 (5) yes | P-607 (5) yes; adds rows beyond P-842's list | P-607 (5) yes; no new scope by itself | Breaks P-607 (5) and AG17-D3; SCOPE-TRIAGE requires "one LMIA file" end to end |
| qa effort | One huge walk, hard to score | Six walks | Six walks, one roll-up | None |
| Best-in-class value | Low (no visible progress) | High | High | Lost: the differentiator AG-17 is built around |

## 4. Recommendation

**Choose C: split LMIA into six sub-rows R1.98a to R1.98f under R1.98, keep LMIA in Release 1 (P-607 (5)), and keep R1.98's count as one row.**

Reasons:
1. qa can give a verdict on each journey now, instead of "parts missing" until the last LMIA PR merges. The Done when's own words ("its own capability rows") are met.
2. The count and the P-874 targets stay as set. No re-basing, no new scope from the split itself.
3. The six sub-rows follow ESDC's own sequence (set-up → recruitment → quality check → decision → worker → compliance). Each sub-row is what an employer's lawyer sells (§2) and what an inspector checks.
4. Each sub-row maps to CS-98 parts that are already briefed, so builders get no new design work except §5's three small additions.

**Three additions from the official sources and the conduct rules** (small; data or one part each):
* **Transition plan (gap in the team's requirements).** AG-17 never mentions it, yet ESDC makes it mandatory for high-wage positions [S2]. Add it as a high-wage employer document and readiness item in CS-98r's data and CS-98s3a's action lines. On a re-application for the same position and location, add a "results of the previous plan" item. Under P-797 the Lead settles a requirement gap from official sources. Record it as a departure from AG-17 v0.14.
* **The worker never pays the LMIA fee or recruitment costs.** CS-98d's fee line and any ad-cost expense go to the employer only. A bill-to-worker on those lines is refused in words [S2, S3]. One test in CS-98d.
* **Conduct prompts on "Create work permit case"** (CS-98e amendment): the worker's case opens with its own service agreement step (R1.53's retainer, with the worker as client) and runs the conflict check (R1.108) between the worker and the employer. Both files get a "dual representation disclosure and consent" document item (§6). **Unconfirmed: no counsel.**

**One scope point for the founder:** bring a **light inspection pack** (AG-17-53) and the **six-year record-keeping end date** (AG-17 §3.8 item 1) back from X-20 into Release 1 as a new part, CS-98i (about 1 PR, ~400 lines). It only bundles documents already on the file. The team's requirements put it in Release 1 (AG17-D3). Official sources make inspection the employer's largest risk [S6, S7], and every law firm reviewed sells it [L1-L3]. X-20 deferred it on timing (P-568), so moving it back is a scope change for the founder (AGENTS rule 2). If he declines, R1.98f is dropped and the other five stand.

## 5. Proposed rows (for `qa/CAPABILITIES.md`; the Lead writes them)

| Row | Name | Done when (one line) | Absorbs |
|---|---|---|---|
| **R1.98** (parent) | Corporate clients, employers, LMIA | On screen, a corporate prospect with company and contacts is created and won. Employer and contacts carry onto the case. **R1.98a to R1.98f are all Works.** | FO-2b, FO-8, FO-4c (QA-604) |
| **R1.98a** | LMIA file set-up and stream check | From a company client, staff open an LMIA file with job, location and 3 positions. The stream is proposed from the cited provincial threshold and confirmed by staff. A wage below the prevailing wage (the higher of the Job Bank median and the wage paid to current staff), a refusal-to-process area or the low-wage cap gives a warning that waives with a reason. Values not yet read show "Sample". | CS-98r, CS-98a, CS-98b, CS-98s1 (set-up step) |
| **R1.98b** | Recruitment and advertising evidence | Staff log channels with proof. The clock follows the stream's cited rules (high-wage: Job Bank plus 2, one national, 4 consecutive weeks within 3 months, one still running at decision; low-wage: 8 weeks, youth and 2 under-represented groups) and shows "day X of Y" and the latest submission date. The candidate log requires rejection reasons. Ad, offer and job wage, hours and location must match. The recruitment report downloads. | CS-98c, CS-98s1 (recruitment step) |
| **R1.98c** | Employer onboarding, documents and sign-off | Onboarding items and employer documents are laid out for the stream, including business legitimacy and, for high-wage, the **transition plan**. One quality-check view lists every LMIA, pack and core check. A critical item passes only with a waiver and reason. Sign-off records who, when and what was waived. | CS-98s3a, CS-98s3b, CS-98s3c, plus the transition-plan data in CS-98r |
| **R1.98d** | Submission, ESDC decision and validity | Submit with sign-off. An officer contact becomes a dated task. The decision records positions approved (never more than requested). Withdraw works only before the decision. A refusal can be re-applied as a linked file. The 6-month validity clock starts on approval. The CAD 1,000 per position fee bills to the employer and is refused on the worker. | CS-98d, CS-98s2 (decision part) |
| **R1.98e** | Positions to workers and the work permit case | A position takes a worker. "Create work permit case" opens the worker's own case carrying the employer facts, the LMIA number and the decision letter. The worker's case asks for its own service agreement and runs the conflict check. A position with no permit application warns before validity ends and lapses after it. The employer never sees the worker's case. | CS-98e (with the conduct amendment), CS-98s2 (positions part) |
| **R1.98f** (founder's yes needed) | Compliance record and inspection pack (light) | An approved file shows each worker's record-keeping end date (6 years from start). One click builds the evidence bundle: channels with proof, candidate log, report, offer and contract, application, decision letter, fee receipt, worker milestone dates. Internal waivers and sign-off stay out of the bundle. | New CS-98i (from X-20: AG-17-53, §3.8 item 1) |

The cited values for CS-98r found on 30 Nov can replace Sample now: wage threshold definition and three provinces [S1], high-wage and low-wage advertising rules [S2, S3], cap and refusal-to-process rule [S3], 6-month validity [S4], fee [S2]. The full provincial table, the current refusal-to-process area list (it changes quarterly) and Job Bank medians after the 18 Nov 2026 update must be read on the build day.

## 6. RCIC and lawyer conduct points (all **Unconfirmed: no counsel**)

1. **Who is the client.** Under the CICC Code the client is whoever entered a consultation or service agreement [S8 s.1]. On an LMIA the **employer** is the client of the LMIA file (AG-17, SA1B-D3). The **worker** becomes a client only when the firm takes on the work permit case. Product: the LMIA file's client is the company; the work permit case's client is the worker (CS-98e already does this).
2. **One service agreement per client.** s.24(1) requires a written service agreement with each client. The employer's agreement does not cover the worker's case. Product: the worker's case starts with its own retainer (R1.53) before work on the case.
3. **Conflicts and written consent.** Acting for both employer and worker can conflict (wage, duties, termination, who pays). s.15(1) requires written disclosure and written consent, and s.15(2) bars acting if objectivity or confidentiality would suffer even with consent. Product: conflict check on the worker against the employer, plus a disclosure-and-consent document item on both files. The firm decides whether it may act. The product does not decide.
4. **Lawyers (joint retainer).** FLSC Model Code r.3.4-5: before acting for more than one client the lawyer must say that nothing received from one is confidential from the other, and that an unresolved conflict may force withdrawal [S9]. Provincial codes may differ. The same document item serves lawyers.
5. **Confidentiality between the two files.** s.28(1) covers each client. Product: the worker never sees the employer file and the employer never sees the worker's case (AG-17 BR-10; candidates hidden from the employer, CP1-D7). Only shareable documents are copied, and only on staff action.
6. **Recruitment for the worker.** If the licensee also helps an employer hire its foreign-national client, that is a conflict unless s.17(3) conditions are met. These include no recruitment fee charged to the client and disclosure of fees received from the employer. Release 1: no product mechanism. Note it in the concept as a firm responsibility. A "firm also recruits" flag with a disclosure item can wait (X).
7. **Fees the worker must never bear.** ESDC: the LMIA fee cannot be paid by or recovered from the worker, and recruitment fees may not be charged [S2, S3]. Product: the billing guard in R1.98d.

## 7. Out of Release 1 (stays in X-20 or later)

* After-approval change requests (AG-17-62..68). Release 1 closes the file with a reason (AG-17-86).
* Corporate dashboard (AG-17-56); the LMIA board with saved filters is enough.
* Quick LMIA check on prospects (AG-17-77, -78), the full employer qualifier, and other corporate services (LMIA-exempt offers of employment, employer compliance responses beyond the pack).
* Candidate CSV import (AG-17-80), outstanding-items request (AG-17-82), ad cost as an expense (AG-17-83), filing summary (AG-17-70), employer portal entry and views (AG-17-21 portal part, AG-17-90).
* Recruitment engine (job-board posting, applicant inbox), full post-approval wage and conditions monitoring, inspection response handling (AG17-D51).
* Streams other than high-wage and low-wage as released data (Global Talent, agricultural, seasonal agricultural, in-home caregiver, permanent-residence-only LMIA). They may exist as Sample rows only.
* Integration with Job Bank or LMIA Online: not planned, no sanctioned path (AG-17 §0.1).
* "Firm also recruits" s.17 disclosure flag (§6 point 6).

## 8. Sources (all read 30 Nov 2026)

Official:
* **[S1]** canada.ca, "Hire a temporary foreign worker in a high-wage or low-wage position", https://www.canada.ca/en/employment-social-development/services/foreign-workers/median-wage.html (modified 2026-10-07): "the applicable provincial or territorial median hourly wage plus (+) 20%".
* **[S2]** canada.ca, "Program requirements for high-wage positions", https://www.canada.ca/en/employment-social-development/services/foreign-workers/median-wage/high/requirements.html (modified 2026-11-27): "for a minimum of 4 consecutive weeks"; "a mandatory requirement to hire temporary foreign workers in high-wage positions"; "$1,000 for each position requested".
* **[S3]** canada.ca, "Program requirements for low-wage positions", https://www.canada.ca/en/employment-social-development/services/foreign-workers/median-wage/low/requirements.html (modified 2026-11-10): "minimum of 8 consecutive weeks within the 3 months prior"; "census metropolitan area with an unemployment rate of 6% or higher".
* **[S4]** canada.ca, "Labour Market Impact Assessment valid for a maximum of 6 months", https://www.canada.ca/en/employment-social-development/services/foreign-workers/lmia-expiry.html (modified 2026-04-14): "the date by which the temporary foreign worker must have applied".
* **[S5]** IRCC Help Centre, "I have received a Canadian job offer. What documents do I need from my future employer?", https://ircc.canada.ca/english/helpcentre/answer.asp?qnum=164 (modified 2026-11-03): "the job offer and a Labour Market Impact Assessment (LMIA) number".
* **[S6]** canada.ca, "Compliance information for employers hiring temporary foreign workers", https://www.canada.ca/en/employment-social-development/services/foreign-workers/employer-compliance.html (modified 2026-05-12): "keep all relevant records for 6 years beginning on the first day".
* **[S7]** Immigration and Refugee Protection Regulations, s.209.3(1)(c)(ii), https://laws-lois.justice.gc.ca/eng/regulations/SOR-2002-227/section-209.3.html (current to 2026-11-12): "retain any document that relates to compliance with the conditions".
* **[S8]** Code of Professional Conduct for College of Immigration and Citizenship Consultants Licensees (SOR/2022-128), https://laws-lois.justice.gc.ca/eng/regulations/SOR-2022-128/FullText.html (current to 2026-11-12): s.24(1) "A licensee must enter into a written service agreement with a client"; s.15(1) "disclosed the nature and extent of the conflict to the client in writing"; s.17(1)(c) "assisting or advising an employer or another person with respect to hiring a client"; s.28(1) "must keep confidential all information in relation to a client". College page: https://college-ic.ca/protecting-the-public/code-of-professional-conduct (in force 10 Jun 2022; links an Interpretation Guide, not read).
* **[S9]** Federation of Law Societies of Canada, Model Code of Professional Conduct (as amended April 2024), r.3.4-5, https://flsc.ca/wp-content/uploads/2024/05/2024-Model-Code-of-Professional-Conduct.pdf: "no information received in connection with the matter from one client".

Competitors and firms (marketing pages; not verified by trial):
* **[C1]** Mitratech, INSZoom packages and pricing, https://mitratech.com/inszoom-case-management-packages-and-pricing/ (via search listing): "Employer Stakeholder Portal, Employee Stakeholder Portal".
* **[C2]** Mitratech blog, "5 Must-Have Features in Canadian Immigration Case Management Software", https://mitratech.com/resource-hub/blog/5-must-have-features-in-canadian-immigration-case-management-software (16 Sep 2024): "provide automatic updates on compliance rules and deadlines". No LMIA mention.
* **[C3]** Docketwise, "Mastering immigration law compliance: A guide for attorneys", https://www.docketwise.com/blog/immigration-law-compliance/ (updated 4 Mar 2026): "from running ads to tracking applicants".
* **[C4]** Officio listings, https://www.sourceforge.net/software/product/Officio and https://www.g2.com/products/officio/reviews: case, client, form management, portal; no LMIA feature found.
* **[C5]** Clio Canada, immigration law software, https://www.clio.com/ca/practice-types/immigration-law-software/ (via search): automated retainer agreements, document sharing, e-signatures.
* **[L1]** Achkar Law, "Employer LMIA Services", https://achkarlaw.com/?p=6861: eligibility strategy, application, compliance and record-keeping, refusal risk, audits and inspections.
* **[L2]** Meurrens Law, "Employer Compliance Inspections", https://meurrensonimmigration.com/practice-areas/employer-compliance-inspections/: "extensive experience representing employers who are being inspected".
* **[L3]** Gowling WLG, "Business Immigration & Mobility Lawyers in Canada", https://gowlingwlg.com/en-ca/services/immigration: LMIAs; "supports audits and inspections".

Internal: `qa/CAPABILITIES.md` R1.98; `BACKLOG.md` CS-98r/a-e/s1/s2/s3a-c, X-20 (origin/main, 30 Nov); `domain/requirements-2026-11-02/.../AG-17-corporate-cases-and-lmia_v0.14_2026-10-27.md` §0.1, §1, §3.4-3.8; SCOPE-TRIAGE_2026-10-05 (AG-17 stays list); DECISIONS P-568, P-607 (5), P-797, P-874.

## 9. Risks

* **Size and order.** About 12 PRs (CS-98r, a, b, c, d, e, s1, s2, s3a, s3b, s3c, plus CS-98i), all scheduled last, and none built. R1.98 will very likely not be Works by the 3 Dec target (93 of 110). The sub-rows make that visible early. They do not make it faster.
* **Rule churn.** Thresholds (17 Jul 2026), the Job Bank median update (18 Nov 2026), the quarterly refusal-to-process list, and the 2024-2026 changes to validity and low-wage advertising. Mitigation: dated, cited CS-98r rows with "Sample" when unread; the content team updates data, not code.
* **Requirement gap.** AG-17 v0.14 omits the transition plan. If it is not added, a high-wage file can pass the quality check while missing a mandatory document [S2].
* **Conduct.** The product prompts but cannot judge a conflict; the firm decides. The wording of disclosure items needs counsel before real firms use it. **Unconfirmed: no counsel.**
* **Billing.** Without the worker-fee guard a firm could bill an LMIA fee to the worker, which ESDC forbids. The guard is one test.
* **Competitor evidence is thin.** It comes from public marketing pages only (no trials). The "no competitor tracks LMIA recruitment" view rests on absence of evidence plus the team's 27 Sep scan.
* **Scope creep.** Pulling CS-98i back from X-20 adds about 1 PR. If the founder says no, Release 1 has no inspection support, the item every reviewed firm sells.
