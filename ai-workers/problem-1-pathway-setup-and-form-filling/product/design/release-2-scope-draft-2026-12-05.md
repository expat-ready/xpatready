# After 7 Dec / Release 2: scope list for the Pathway Configurator (draft, 5 Dec 2026)

**Status:** Draft by the tech lead (Lead 26), for the founder to confirm.
**Release 1 today:** 81 of 110 capability rows are Works (16 Partial, 13 Not built), counted from the R1 rows of `qa/CAPABILITIES.md` in the Lead's working copy on 5 Dec.

Sources: `qa/CAPABILITIES.md`, `DECISIONS.md` P-916, `design/plan-3day-2026-12-04.md` (plan-3day), `MVP-CHECKLIST.md` (the capability map, draft 6: Build 101, Optional 8, Held 3). No `qa/CAPABILITIES.md` note says "after 7 Dec" in words; the after-7-Dec rows below come from P-916 and plan-3day.

| ID | Plain name | Why after 7 Dec | What it needs | Source |
|---|---|---|---|---|
| **A. Held (3)** | | | | |
| 44 | Pay when booking | Held | Unclear in sources (held under BACKLOG X-22) | MVP-CHECKLIST map line "Held (3)" |
| 94 | Card payment into trust | Held (P-567) | A decision lifting the hold under P-567 | same |
| 103 | Our own signer | Held | Built only if BoldSign fails a P-561 condition | same |
| **B. Optional (8, out of the first build, P-572; BACKLOG X-1 to X-8)** | | | | |
| 7 | Custom roles | Optional | A founder call to bring it in | MVP-CHECKLIST map line "Optional (8)" |
| 17 | Feature switches | Optional | same | same |
| 18 | French and Quebec tax | Optional (also P-568) | same | same |
| 25 | Demo firm | Optional | same (note: R1.118 PF-118, the Demo firm marker, is in Release 1 and in review on #4954; map row 25 is the fuller demo firm) | same |
| 51 | Outgoing webhooks and API keys | Optional | same | same |
| 71 | Reading text from scans | Optional | same | same |
| 78 | Full-text search | Optional | same | same |
| 81 | Ordinary PDF form filling | Optional | same | same |
| **C. Moved after 7 Dec by P-916 or plan-3day** | | | | |
| R1.98 + R1.98a-f | Corporate clients, employers, LMIA casework | P-916: LMIA stays in Release 1, delivered after 7 Dec; plan-3day §2: about 13 parts, at least 7 serial merges | The Corporate screens (FO-4c, still no row, QA-604), CS-98 parts, an R1.98f yes/no (plan-3day §1) | CAPABILITIES R1.98 (Partial, 6/9); P-916; plan-3day §1-2 |
| R1.120 | Our global templates and system emails | P-916: not by 7 Dec; plan-3day: "8 Dec likely", chain 5+ | Four parts; launch Done when is draft, publish, versions, test send | CAPABILITIES R1.120 (Not built); P-916; plan-3day §1-2 |
| R1.120-later | 7-day notice to firms before a template change | Clause 2 moved to a follow-up row by P-916 | Build after R1.120 | P-916 |
| R1.112-later | Video links from the meeting provider | P-916 narrowed to the host's own link | Provider link (Meet part, FO-3v) | P-916; plan-3day §1 |
| R1.43-later | Outlook calendar sync | P-916: Google only on launch day | Outlook connection | P-916 |
| R1.52-later | WhatsApp messages | P-916: clause 2 moved; R1.52 also "not by 7 Dec" | Meta app, test number, business verification | P-916; plan-3day §2 |
| R1.22-later | A suspended or cancelling firm then closes | P-916 moved the "then closes" half of clause 2; R1.22 "not by 7 Dec" | Closure step after hold and cancel | P-916 |
| R1.62 | Client portal | P-916: unchanged but "not by 7 Dec" | Parts PF-4pa, PF-4pw, PF-4pm, FO-14, PF-4ps | P-916; plan-3day §1 |
| R1.91-later, R1.54-later | Plan-change and e-signature pieces cut from the launch text | P-916 lists them as follow-ups | Unclear in sources which pieces (BACKLOG "Follow-ups of P-916" not read) | P-916 |
| **D. MVP-CHECKLIST section C (ready for the first real firm), not listed above** | | | | |
| C1, C2, C4 | Walls between firms (incl. case-side tables); our staff on a separate, logged sign-in | Production readiness | C1, C4 decided, not built; C2 no row | MVP-CHECKLIST C1, C2, C4 |
| C3, C12, C13, C20 | Two-step sign-in on a real pool; hosting in Canada; backups and restore drill; deploy with a way back | Production readiness (R1.5, R1.1 aim at 7 Dec) | AWS account and production stack | MVP-CHECKLIST C3, C12, C13, C20 |
| C5, C6, C8, C9, C10 | Outside security test; ASVS L2 self-check; vulnerable libraries; secrets store; virus scan of uploads | Production readiness | Founder books C5; SEC-1 shape; rows for C9, C10 | MVP-CHECKLIST C5-C10 |
| C7, C11 | GitHub safety settings; private repository | Production readiness | Remaining PRs; switch to private at the gate | MVP-CHECKLIST C7, C11 |
| C14, C15, C16, C22 | Jobs that never run twice; speed under load; alerts; cloud budget alarm | Production readiness | PF-14; load test; budget alarm | MVP-CHECKLIST C14-C16, C22 |
| C17, C18, C19, C21 | On-call people; breach response; support route; outside accounts opened | Production readiness | Named roles (founder); PF-18b, PF-17 | MVP-CHECKLIST C17-C19, C21 |
| C23-C33 | Counsel read; policies; privacy officer; data-leaves statement; consent gate; access requests; keep periods; audit export; trust review; College rules; narrow launch scope | Production readiness (Unconfirmed: no counsel) | Founder engages counsel and accountant; AUD-1, AUD-2, PF-11, PF-19a/b | MVP-CHECKLIST C23-C33 |

Note: section C statuses read as written there and look older than `qa/CAPABILITIES.md` (for example C16 against R1.13 Works, C24 against R1.100 Works). Separately, `design/held-parts.txt` lists 23 case-side parts held by the SA-01B product owner (P-251); they are not map rows and are not counted above.

## Open questions for the founder
1. **Order after 7 Dec.** Recommendation: R1.120 first (no outside block, "8 Dec likely"), then R1.98 with LMIA, then R1.62 and R1.22; the "-later" follow-ups after these.
2. **Optional 8 and Held 3.** Recommendation: keep all 11 out of Release 2 until the first real firm asks; row 103 only if BoldSign fails P-561.
3. **Section C refresh.** Recommendation: qa re-reads the 33 items against `qa/CAPABILITIES.md` before you confirm, and you date the founder-only bookings (C5 security test, C17 on call, C23 counsel, C25 privacy officer, C31 trust review).
