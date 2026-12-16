# Breach register (ExpatReady as an organisation), 8 Dec 2026

**Format:** the record PIPEDA s. 10.3 asks an organisation to keep of every breach of security safeguards involving personal information under its control, with the content and keeping period set by the *Breach of Security Safeguards Regulations* (SOR/2018-64, s. 6: enough information to let the Commissioner verify compliance; kept 24 months after the day the organisation decides a breach occurred), and the register of confidentiality incidents Quebec's private-sector act as amended by Law 25 asks for (s. 3.8, with its regulation's content list). Section numbers to confirm against the official texts. *Every legal point: Unconfirmed: no counsel* (C18, C23).

**Two registers, not one:**
* **Each firm's register** of breaches of its clients' information: a product feature, R1.86 "Breach register with firm notices", Works (qa, 25 Nov, j_86). The firm is accountable there.
* **This register:** breaches of information ExpatReady itself controls (firm staff accounts, billing contacts, our own staff), and the Provider-side record of any incident touching a firm's data (`processor-agreement-template.md` §8).

**Entries to date: none.** No real personal information is held yet (Sample and test data only, `data-map.md`). The register starts with the first real firm.

## Columns (one row per breach, kept at least 24 months)
| Column | Content |
|---|---|
| Ref | BR-YYYY-NN |
| Found | date and time (IST and UTC) the breach was found; by whom (a role) |
| Occurred | date or period it happened, or "not known" |
| Description | what happened, how it was found |
| Information | which kinds of personal information; how many people (or an estimate) |
| Firms affected | firm ids, or "ExpatReady's own data" |
| Risk assessment | real risk of significant harm (PIPEDA s. 10.1: sensitivity, probability of misuse) and risk of serious injury (Quebec); yes or no, with reasons |
| Reported to | Privacy Commissioner of Canada / Commission d'accès à l'information / none, with date and reason |
| People notified | how and when, or why not |
| Firms notified | date, time, words (processor duty, agreement §8) |
| Other organisations told | who and why (for example a bank), or none |
| Containment and fix | steps, dates, follow-up row |
| Closed | date; who closed it (a role) |

## Roles (to name: C17, C18, C25)
Incident lead: [role, not named]. Privacy officer: [not named; Law 25 defaults it to the person with the highest authority in the enterprise]. Counsel: [not engaged].
