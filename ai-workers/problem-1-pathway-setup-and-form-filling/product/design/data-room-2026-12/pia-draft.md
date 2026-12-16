# Privacy impact assessment (PIA), draft 1, 8 Dec 2026

**Format:** the steps of the Office of the Privacy Commissioner of Canada's PIA approach (describe the project, map the data, assess against the ten fair information principles of PIPEDA Schedule 1, list risks and mitigations, sign-off) and the factors Quebec's private-sector act (as amended by Law 25) names for an assessment before personal information is communicated outside Quebec (s. 17: sensitivity, purposes, protection measures, the legal framework of the receiving place) and for an information-system project (s. 3.3). Section numbers to confirm against the official texts. **Sources:** `data-map.md`, `c4-container.md`, qa verdicts in `qa/CAPABILITIES.md`, MVP-CHECKLIST §C refreshed (`mvp-checklist-c-refresh.md`). **Status:** a draft for counsel and the privacy officer; nothing here is a legal opinion. *Every legal point: Unconfirmed: no counsel.*

## 1. The project
A multi-firm SaaS where Canadian immigration firms hold leads, bookings, retainers, client money, cases, documents and IRCC forms (PRODUCT §1 refreshed). The firm is accountable for its clients' information; ExpatReady processes it for the firm (`data-map.md`, Roles). No real personal information is held yet; this PIA is done before the first real firm, as the act asks for a project of this kind.

## 2. Data and flows
`data-map.md` rows 1–13. Most sensitive: rows 3 and 4 (identity documents, family and immigration history), row 7 (money), row 9 when AI reads client documents.

## 3. Assessment against the ten principles (PIPEDA Schedule 1)
| Principle | How the platform supports the firm | Gap (owner) |
|---|---|---|
| 4.1 Accountability | processor agreement (`processor-agreement-template.md`); our access to a firm's data logged and shown (R1.87) | no named privacy officer yet (C25, founder) |
| 4.2 Identifying purposes | consent per purpose recorded (R1.28) | the firm's own privacy notice wording: the firm's |
| 4.3 Consent | consent gate before every send; unsubscribe (R1.49) | — |
| 4.4 Limiting collection | questions shown only when a rule needs them (R1.83) | — |
| 4.5 Limiting use, disclosure, retention | keep periods; a leaving firm closed, not deleted, exported first (R1.105, R1.22); legal hold (R1.85) | AI provider's retention terms (row 9): not known, PL-5 |
| 4.6 Accuracy | one person record, duplicate warning, safe merge (R1.29) | — |
| 4.7 Safeguards | walls between firms (R1.3 Partial, R1.4 Works), two-step sign-in (R1.5 Partial), encryption at rest (R1.65), virus scan (R1.66), audit chain (R1.97), secrets managed (R1.15) | QA-897 (R1.3); outside penetration test (C5); DD-1 security evidence |
| 4.8 Openness | the trust page and its subprocessor list (IR-8, PL-5) | privacy policy not written (C24) |
| 4.9 Individual access | one person's data as a logged export (R1.34); data-request register (R1.85) | — |
| 4.10 Challenging compliance | complaints record (R1.109) | named contact (C25) |

## 4. Communication outside Quebec and outside Canada (Law 25, s. 17 factors)
| Recipient (data-map row) | Sensitivity | Purpose | Protection | Receiving place's legal framework |
|---|---|---|---|---|
| Stripe (7) | payment data; card data never reaches us | collect fees | provider's contract and PCI DSS scope | not assessed: counsel |
| BoldSign (8, when bound) | signer identity, signed documents | e-signature | contract, evidence record | not assessed: counsel |
| Google Calendar (5, opt-in per staff) | meeting times, attendee emails | calendar sync | per-staff connection | not assessed: counsel |
| AI provider (9, when live) | can include client documents (R1.99) | proposed values, document reading | live off by default; spend cap; Canada-hosted model open (P-559, P-561) | not assessed: counsel |
Rows inside Canada (AWS ca-central-1, ca-west-1) still leave Quebec for a Quebec firm's clients: the same assessment applies. *Unconfirmed: no counsel.*

## 5. Risks and mitigations
1. **A firm sees another firm's data.** Mitigation: database walls and per-query firm (R1.3, R1.4); open: QA-897. Residual: medium until R1.3 Works.
2. **Sensitive documents leave Canada through AI.** Mitigation: live AI off; decision on a Canada-hosted model (P-561 open). Residual: high if switched on before the decision.
3. **A breach is not noticed or not reported in time.** Mitigation: alarms (R1.13), audit chain (R1.97), breach register (`breach-register.md`, R1.86). Open: named roles (C17, C18).
4. **Data kept too long.** Mitigation: keep periods and closing (R1.105). Residual: low.
5. **Staff account taken over.** Mitigation: two-step sign-in (R1.5 Partial), lock-out on leaving. Residual: medium until R1.5 Works.

## 6. Sign-off (empty until done)
Privacy officer: not named (C25). Counsel's read: not done (C23). Next review: at the first real firm, and when any row in §4 changes.
