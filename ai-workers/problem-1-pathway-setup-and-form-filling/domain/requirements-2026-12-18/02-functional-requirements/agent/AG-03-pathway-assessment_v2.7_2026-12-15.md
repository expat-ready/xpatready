# AG-03 Pathway Assessment

Version 2.7 · 15 Dec 2026 · Status: **approved build source** (product owner, 16 Nov 2026); v2.7 (15 Dec, later, in place): the small points answered as one list (the product owner: "Yes, all"), AG03-D13 applied, a client's Assessment tab has no button and the "Rules changed" notice shows each date; v2.7 applies three points of the engine audit's approved fix list (the product owner, 15 Dec: "A, all 194"): a lead has no Assessment tab (AG-3-36 rule 6; AG02-D93); how the "Rules changed" check works out its list is the backend lead's choice (AG-3-29 field 7; SA1B-D225); every code reference is at one commit per repository (BUILD-60). No new rule; old version moved to `_archive/`; later the same day, in place: AG17-D95, AG17-D96 and SA11-D17 (the product owner, 15 Dec: "Yes, all"): the LMIA advertising rule and three more LMIA rules join what Chapter 4 shows, and the disclaimer's starter text is in SA-05; previously, v2.6: 13 Dec (late evening), in place: AG17-D94 adds the LMIA wage threshold that picks the stream to the figures Chapter 4 shows (it leaves the LMIA file); 13 Dec (evening), in place: SA1B-D228 adds Chapter 4, the reference and checker area (design first, then build; no card yet); v2.6 applies SA1B-D225 (the product owner, 13 Dec: "C: One pack, rule + label"; boundary D0): "Rules changed since this check" compares only the item versions the run used, never the whole pack version, so a form publish never flags an assessment (AG-3-29); it also applies AG07-D49 to three stale pointers (a case has no score; SA-1B-204 is withdrawn); old version moved to `_archive/`; previously, v2.5 applied from BUILD-VS-ADOPT v0.4 and FIELD-STANDARD v0.4 (the product owner's rulings of 2026-12-05): targeted edit only, one sentence added (firm custom fields never appear in the prospect questionnaire and never feed a verdict); old version moved to `_archive/`; previously, v2.4 adds two pointers for the prospect screen (AG02-D39, AG02-D40; the product owner, 30 Nov; no rule change); batch 7 part 2 (30 Nov): AG02-D91 changes the Assessment card pointer, which now opens the person screen's Assessment tab (this module's shared component; no rule change); previously, v2.3 replaces one CP-01 section reference with CP-01 v1.0 card IDs (no rule change); previously, v2.2 applies the AG-09 knock-on of 18 Nov 2026 (AG03-D8(3): the assessment PDF is filed on the person with the PROSPECT context tag, AG-9-76); previously, v2.1 applied the AG-10 v2.1 knock-ons of 17 Nov 2026 (AG10-D17(5), AG10-D19 item 41). Replaces v2.6, which is frozen in `_archive/`. Do not build from v2.6 or earlier.
Previous version: `_archive/AG-03-pathway-assessment_v2.6_2026-12-13.md` (v2.5 is `_archive/AG-03-pathway-assessment_v2.5_2026-12-05.md`; v2.4 is `_archive/AG-03-pathway-assessment_v2.4_2026-11-30.md`; v2.3 is `_archive/AG-03-pathway-assessment_v2.3_2026-11-25.md`; v2.2 is `_archive/AG-03-pathway-assessment_v2.2_2026-11-18.md`; v2.1 is `_archive/AG-03-pathway-assessment_v2.1_2026-11-17.md`; v2.0 is `_archive/AG-03-pathway-assessment_v2.0_2026-11-16.md`)

> **Changed in v2.1 (17 Nov, AG-10 v2.1 knock-ons).** Each changed rule ends with "*(changed v2.1 — decision ID)*". Two small changes. (1) The prospect's questionnaire link is one of the no-login links listed in AG-10-85; AG-10 holds a pointer line, and the page, the token and the 14-day life stay in AG-3-42 (AG10-D19 item 41; AG03-D6). (2) The assessment download link is a no-login link of AG-10-85 too. It keeps working whatever any portal status, because a prospect has no portal. Its lifetime, its expired page and who holds its token are not decided: they are a new open question in D3 (AG10-D17(5); AG-10 Part D7 item 42). No requirement ID changed or added.

What this version does: it rewrites AG-03 to SA-01B card SA-1B-203 and the decisions already made, as ruled on 14 Nov 2026 (build plan v1.2 §9, rulings queue item 1). It applies AG03-D1 (no override of an outcome), AG03-D2 (a "Rules changed since this check" notice) and AG03-D3 (AG-03 holds the prospect questionnaire card). It follows X-1: Start here → build cards → rules and tests → appendix. It also applies AG03-D4 to AG03-D9 (15–16 Nov), which answered the draft's open questions and accepted its author defaults. Old requirement IDs keep their meaning in the ID map (D2). New cards take the next free IDs, AG-3-42 and AG-3-43.

Every code reference in this file is at backend `ERv2-sanitized` `origin/dev` `249414f66` and frontend `ERv2-frontend` `origin/dev` `4d211f37` (BUILD-60), checked read-only on 15 Dec 2026. The history (D7) keeps the references of its day.

---

# Part A — Start here

**Read Part A, then the chapter you build.** Part A gives the purpose, the words, the flow, one worked example and the build order.

## How this file is laid out

| Part | What it holds |
|---|---|
| **A. Start here** | Purpose, key terms, the main flow, the Client E example, build order. |
| **B. Build cards** | Four chapters. One card per requirement, with 14 fields. Chapter 4 has no card yet: it is designed first (SA1B-D228). |
| **C. Rules and tests** | Rules that cross cards, states, data, permissions, non-functional rules, what is built today, tests that cross cards. |
| **D. Appendix** | Decisions that change this epic, the ID map from v1.5, open questions, author defaults, knock-ons to other documents, history. Nothing in D is a build instruction. |

| Ch | Chapter | Cards |
|---|---|---|
| 1 | The prospect questionnaire | AG-3-42 |
| 2 | Assess and the result | AG-3-2, AG-3-1, AG-3-10, AG-3-43, AG-3-25, AG-3-28, AG-3-29 |
| 3 | Where the result goes | AG-3-36, AG-3-38, AG-3-37 |
| 4 | Reference and checker area (SA1B-D228) | None yet: design first |

**Single home.** AG-03 owns the **screens**. SA-01B owns the **rules and the content**: which questions the prospect questionnaire asks (SA-1B-201), how a result is worked out (SA-1B-203), the scoring tables and tests (SA-1B-190 to SA-1B-200), and what carries to a case (SA-1B-202). A card here names the SA-01B rule it shows and does not restate its values (AG16-11; SA1B-D140: "Home: AG-03 (screens), SA-01B SA-1B-203 (rules)"). Firm custom fields never appear in the prospect questionnaire and never feed a verdict (SA1B-D64; the product owner, 5 Dec).

## How to read a card

Every card has 14 fields: 1 Outcome, 2 Why, 3 Where, 4 Engine, 5 Rules, 6 States, 7 Data, 8 Access, 9 Events, 10 Safety, 11 Tests, 12 Edge cases, 13 Non-goals, 14 Mode (`standards/BUILD-CARD-STANDARD_2026-10-17.md`). Field 5 starts with a Client E example. A rule marked *(AG03-D9)* is the writer's simplest answer to a case no decision covers; D4 lists each one for the product owner to confirm.

---

## A1 — Purpose in five lines

1. **What it is.** AG-03 lets staff check, in one click, which immigration programmes a prospect can be assessed for, and why.
2. **What it covers.** The prospect questionnaire (sent by link or filled on a call), the Assess button, the result screen, the staff note, sharing the result as a PDF, the verdict badge on the prospect, what happens to the assessment when the prospect becomes a client, and the reference and checker area for government figures (Chapter 4, SA1B-D228).
3. **The outcome.** Before the first consult, staff know which programmes the person qualifies for, which are unclear and what is missing, and what would change each result.
4. **How.** The questions and the rules come from the country pack (SA-01B). AG-03 asks the pack and shows the answer. Nothing about a country is written in AG-03 code.
5. **What it never does.** It never shows a result to the prospect by itself (AG02-D9(3)). It never replaces a professional's judgement: there is no override of an outcome (AG03-D1). It never re-runs by itself (SA1B-D140(e), AG03-D2). It never blocks a sale or a case: the assessment is optional (AG02-D0 S4, SA1B-D87).

**Who uses it.** The salesperson or intake staff send the questionnaire, or fill it with the person on a call. Staff with the run key press Assess. A licensed professional reviews the result and decides what to tell the person. Staff with the share key send the PDF.

## A2 — Key terms

One word per idea. Each term has one example from the Client E family (A4).

- **Lead** (`Lead`) — a person who showed interest. Owned by AG-02. *Example:* Client B's Meta ad form of Mon 12 Oct 2026 is lead L-00031 (AG-02 A2).
- **Prospect** (`Prospect`) — a lead that staff have vetted and engaged. Owned by AG-02. An assessment belongs to one prospect (SA1B-D62b). *Example:* prospect P-00017 (AG-02 §A4).
- **Engage** — AG-02's action that turns a lead into a prospect. Key `agent/prospect:edit` (AG-02 C4, AG02-D9(5)).
- **Prospect questionnaire** (PQR) — the short questionnaire for a prospect, one per country. Its questions are the case questionnaire's own field definitions (a true subset; SA-1B-201 rule 2, SA1B-D74). Firm custom fields never appear in the prospect questionnaire and never feed a verdict (SA1B-D64; the product owner, 5 Dec). *Example:* Client B's prospect questionnaire opens block 0, then the Work and Permanent residence blocks.
- **Case questionnaire** (SQR) — the questionnaire on a case, after the person is a client (AG-07 Chapter 13). Prospect answers do not fill it (SA1B-D87).
- **Block** — a group of questions in the prospect questionnaire. Block 0 asks where the person is, their status, what they want, their timeline and family. Other blocks open from block 0 (SA-1B-201 rules 1 and 3). *Example:* Client B answers "Work" and "Permanent residence", so those two blocks open.
- **Send questionnaire** — one click that emails the prospect a no-login link to their prospect questionnaire (AG-3-42).
- **Fill with the person** — staff type the prospect's answers into the same questionnaire, usually on a call (AG-3-42).
- **Engage and assess** — the button on a **lead**. One click engages the lead and opens Fill with the person. Assess runs when the answers are saved (SA1B-D140(a), SA1B-D144(7)).
- **Assess** — the button that runs the rules over the prospect's answers for every programme their answers open (SA-1B-203 rule 1). Doer: **Qualifier**.
- **Assessment run** (run) — one press of Assess. It holds one result per programme. The newest run is the **current run**; older runs are **earlier runs**, kept read-only (SA1B-D140(b)).
- **Result** — what one run says about one programme: outcome, reason, score where there is one, and "To change it" (SA-1B-203 rules 2–5).
- **Outcome** — one of three words: **Qualifies** · **Can't tell yet** · **Does not qualify** (SA-1B-203 rule 2; SA1B-D140). *Example:* Canadian Experience Class — Qualifies.
- **Reason** — the deciding rule in plain words, with the values. *Example:* "Needs a Manitoba connection; none recorded" (SA-1B-203 rule 4).
- **To change it** — what would change a result: the needed value, the points short, and up to three levers (SA-1B-203 rule 5). *Example:* "Learn French to CLB 7 (+62)".
- **Lever** — pack content: a named change to answers, with its effort. The engine re-scores with it and shows the points gained (SA-1B-203 rule 5).
- **Rules date** — "Rules as at <date>": which rules a run used (SA-1B-203 rule 6, SA-1B-198).
- **Verdict badge** — the one word staff see on the prospect for its current run: Qualifies · Can't tell yet · Does not qualify · Not assessed (AG-3-36).
- **Staff note** — staff's own view, written on the result and printed on the shared summary. The way a professional records "the engine says X, but…" (AG03-D1).
- **Assessment summary** — the PDF made when staff press Share. SA-05 Appendix A.13 row 1 owns its wording (SA5-X21).
- **Country pack** — the versioned rules and questions for the firm's one country (SA-01B). A firm has one country (FD-68).

## A3 — The main flow

```mermaid
flowchart LR
    L[Lead<br/>AG-02] -->|Engage and assess<br/>one click| F[Fill with the person<br/>staff screen]
    L -->|Engage<br/>AG-02| P[Prospect<br/>AG-02]
    P -->|Send questionnaire<br/>one click| E[Email with<br/>no-login link]
    E --> W[Prospect's page<br/>save and resume]
    P -->|Fill with the person| F
    W -->|Submit| A{{Assess<br/>Qualifier}}
    F -->|Save on Engage and assess<br/>or press Assess| A
    A --> R[Result screen<br/>current run]
    R --> B[Verdict badge<br/>on the prospect]
    R -->|Share| S[Assessment summary PDF<br/>Reviewed by / Seen by]
    R -->|prospect becomes a client| K[Run locked in Prospects<br/>link on the client's history]
```

The prospect never sees a result unless a person presses Share (AG02-D9(3), SA-1B-203 rule 7).

## A4 — Worked example: Client B

All values come from the cards cited. A value no epic gives is marked *(new example)*.

1. **Mon 12 Oct 2026.** Client B's Meta lead ad arrives as lead L-00031 (AG-02 A2, §A4).
2. **15 Oct.** Client C engages the lead as prospect P-00017 (AG-02 §A4). Client C presses **Send questionnaire**. Client B gets one email with a no-login link (SA-1B-201 rule 5).
3. Client B opens the link. Block 0 shows. He picks "Work" and "Permanent residence", so those two blocks open; Study does not (SA-1B-201 example and test). He stops halfway and comes back by the same link the next day. His answers are still there. He presses Submit *(new example: the day he submits)*.
4. **24 Oct.** Client F presses **Assess**. The result screen shows three results, in this order (SA-1B-203 example):
   - Canadian Experience Class — **Qualifies**. CRS 478. Rules as at 24 Oct 2026. To change it: learn French to CLB 7 (+62); a Master's degree (+14); one more year of Canadian work (+7).
   - Alberta advantage stream — **Can't tell yet**. "Alberta job offer or work in Alberta not answered."
   - Manitoba skilled worker — **Does not qualify**. "Needs a Manitoba connection; none recorded."
   - Under the results, the fixed line: "Rules check from confirmed facts. Your professional judgement decides." (SA1B-D126).
   - The verdict badge on P-00017 reads **Qualifies** (AG-3-36).
5. Client F writes in the staff note: "Earlier refusal: we need to discuss before applying" (AG03-D1 example).
6. Client F presses **Share**. The Assessment summary PDF goes to Client B by email. The record reads "Reviewed by Client F (licence)" (SA-1B-203 test; SA1B-D140(d)).
7. **3 Nov.** A CRS rule change starts. **10 Nov.** Client F opens Client B's result and sees "Rules changed since this check (3 Nov 2026). Re-run". Nothing re-ran by itself, nobody was alerted and the badge did not change (AG03-D2 example; see D4 note on the run date).
8. When Client B becomes a client, his current run is locked in Prospects. His history shows "Sales assessment, 24 Oct 2026 → open in Prospects". The case asks its own questions fresh (SA-1B-202).

**Known conflicts in the example (open in `PRODUCT-GUIDE/OPEN-QUESTIONS_2026-11-16.md`).** Q24: AG03-D1's example has Client B qualify for Canadian Experience Class, while AG-07 §A4 files an employer-specific work permit for him. This version keeps SA-1B-203's example as written, because SA-1B-203 is the rule's home.

## A5 — Build order and dependencies

**Before AG-03 starts (build plan v1.2 §5, Stage 2 row "AG-03 Pathway assessment and prospect questionnaire"):** CF3 scoring tables (SA-1B-190 to SA-1B-200); AG02-ME3 Engage; this rewrite approved (AG03-D3).

**Also needed:** F4 send path (the questionnaire email, AG-3-42; the share email, AG-3-38). The questionnaire renderer shared with CP-01's client questionnaire (SA1B-D74). AG-03 needs it in Stage 2, before CP-01's client questionnaire (J6). D5 asks the build plan to say which package builds it first.

**Order inside AG-03:**

| Step | Cards | Why this order |
|---|---|---|
| 1 | AG-3-2, AG-3-1 | Store answers per prospect; one run over every programme. Backend first; the engine and API exist for one programme (C6). |
| 2 | AG-3-10, AG-3-25 | The result screen and its rules date. |
| 3 | AG-3-42 | The questionnaire screens and Engage and assess. |
| 4 | AG-3-28, AG-3-29 | The two notices. |
| 5 | AG-3-36 | The verdict badge. |
| 6 | AG-3-43, AG-3-38 | Staff note and Share. |
| 7 | AG-3-37 | Lock at conversion and the history link. |
| 8 | Chapter 4 | Reference and checker area: designed with the product owner first; build cards follow (SA1B-D228). |

AG-02 builds the buttons behind a port in AG02-ME4 (AG03-D3). A case has no score and no eligibility verdict (AG07-D49); the qualifier runs only here, at the consultation (SA-01B SA-1B-203). AG-03 holds no case screen.

---

# Part B — Build cards

## Chapter 1 — The prospect questionnaire

You build how the prospect's answers arrive: staff send a link, or fill it with the person. You also build Engage and assess on a lead. The questions themselves come from SA-01B (SA-1B-201).

#### AG-3-42 — The prospect questionnaire: send it, fill it with the person, Engage and assess   Decision: AG03-D3, AG03-D5, AG03-D6, AG10-D19 (item 41), SA1B-D74, SA1B-D108, SA1B-D117, SA1B-D140(a), SA1B-D144(7), AG02-D9(3), AG16-92, AG03-D13   Status: Partly built (answer capture API only; no screens)

- **1. Outcome.** Staff get a prospect's answers to the prospect questionnaire in one of two ways: one click sends the prospect a no-login link, or staff fill it with the person on a call. On a lead, one click ("Engage and assess") engages it and opens the questionnaire for staff to fill.
- **2. Why.** AG03-D3 makes AG-03 the home of these screens; AG-02 keeps only the buttons (AG-2-94). SA-1B-201 rule 5 fixes when a questionnaire may go out: only after staff vet a lead into a prospect, one click, never by itself (SA1B-D108, SA1B-D117). Today the backend can capture answers (`POST /pack-assessment-inputs`), but no questionnaire screen exists: **Send questionnaire** and **Fill with the person** open a preview. **Engage and assess** engages the lead for real, and the questionnaire it then opens is a preview (C6).
- **3. Where.**
  - Buttons: AG-02's lead and prospect screen, action bar (AG-2-94). AG-02 places them; this card says what they do.
  - Staff fill screen: NEW, opened from the prospect.
  - Prospect's page: NEW public page. It uses the same questionnaire renderer as CP-01's client questionnaire: same field definitions, same unfolding, autosave and resume (SA1B-D74; CP-1-103 carrying CP-1-45, CP-1-46 carrying CP-1-109).
  - Existing: answer capture `POST /pack-assessment-inputs` (`apps/api/src/spine/pack-assessment.controller.ts:123-127`, key `agent/assessment:run`); `PackAssessmentInputService` (`apps/api/src/spine/pack-assessment-input.service.ts:343`); the question list `pqrCanonicalFieldKeys` (`packages/contracts/src/schemas/pack-domain-bodies.ts:230`).
  - Questions, blocks and unfolding: SA-01B SA-1B-201 (single home).
- **4. Engine.** Rules. Doer: **Mailer** sends the link email. No AI step. AI OFF: identical.
- **5. Rules.** Example: on 15 Oct 2026 Client C engages lead L-00031 as prospect P-00017 and presses Send questionnaire. Client B gets one email with a link. He answers block 0 and the Work block, leaves, returns the next day by the same link, finishes and presses Submit. P-00017 shows "Questionnaire: Submitted (by link)".
  1. **Which buttons show.** On a prospect: "Send questionnaire" and "Fill with the person". On a lead: "Engage and assess" only. A lead never gets a questionnaire link (SA1B-D108). On a client: none (AG-3-36 rule 6; AG03-D13 (1)).
     e.g. lead L-00031 → only "Engage and assess"; prospect P-00017 → "Send questionnaire" and "Fill with the person".
  2. **Send questionnaire.** One click sends one email to the prospect's email address, with a no-login link to their questionnaire. The email is SA-05's automatic message "Your questionnaire" (Appendix A.13 row 3; AG03-D5): class 1, a direct response to a staff click (SA5-D22). The firm can edit its wording on the Automatic messages page (AG-12).
     e.g. Client C clicks → one email to Client B → status Not started.
  3. **One questionnaire per prospect.** A firm has one country (FD-68), so a prospect has one prospect questionnaire (SA-1B-201 rule 1). Sending again sends a fresh 14-day link to the **same** answers; nothing is lost (CP-1-110 pattern; AG03-D6).
     e.g. Client C presses Send questionnaire again on 18 Oct → new link; Client B's saved answers are still there.
  4. **The prospect's page.** Block 0 shows first. Other blocks open from block 0's answers (SA-1B-201 rules 1 and 3). Each answer saves as it is given. The same link resumes where the person stopped. Submit ends it.
     e.g. "Not sure" in block 0 → Permanent residence, Work and Study open (SA-1B-201 rule 3).
  5. **Link safety.** The link is unguessable and expiring, rate-limited, size-capped and schema-checked; it resolves link → prospect → `firm_id` only. These are CP-1-110's rules, applied to this page. A link works for **14 days** from when it is sent; there is no firm setting (AG03-D6; Rule 9). An expired link shows "This link has expired — contact <firm>" and shows no answers. The prospect screen shows "Link expires <date>"; shown, never pushed (AG16-42).
     e.g. sent 15 Oct → works until 29 Oct; opened 2 Nov → "This link has expired — contact Maple".
  5a. **Link stops on win or loss.** When the prospect is won or lost, its link stops at once, even inside the 14 days, and shows the same expired page (AG03-D6).
  5b. **A no-login door of AG-10-85** *(changed v2.1 — AG10-D19 item 41)*. The prospect's questionnaire link is listed in the door list of AG-10-85 as a pointer only. This card keeps the page, the token and the 14-day life (rules 5 and 5a). The link needs no portal, and a prospect has none, so a portal status never stops it. It ends only by its own rule: after 14 days, on a fresh send, or when the prospect is won or lost.
  6. **Fill with the person.** Staff open the same questionnaire on the staff screen and type the answers. Save keeps them (status In progress). Staff press Assess when ready (AG-3-1).
     e.g. Client F fills block 0 with Client B on a call and presses Save → In progress.
  7. **Engage and assess (on a lead).** One click does two things: AG-02's Engage (the lead becomes a prospect), then it opens Fill with the person for that prospect. When staff save the answers, Assess runs and the result screen opens (AG-3-10). No link is sent (SA1B-D140(a), SA1B-D144(7)).
     e.g. Client F presses Engage and assess on a new lead → it becomes a prospect → she fills block 0 and the Work block on the call → Save → three results show.
  8. **Nothing sends by itself.** No link in a lead's thanks email, no link to an unvetted lead, no automatic reminder to finish (SA1B-D108, SA1B-D117). AG-02 may **show** staff "Resend the questionnaire" after 3 days without a submit; it never sends it (AG-2-37 rule 10; AG03-D3).
  9. **Under 18.** Nothing is sent to a person under 18 (SA-1B-201 field 10; SA-1B-75 rule 5). "Send questionnaire" is disabled with "Not sent to a person under 18" *(AG03-D9)*. Fill with the person still works.
  10. **After Submit.** The prospect sees "Thank you. <Firm> will be in touch." and no result (AG02-D9(3)) *(AG03-D9)*. Opening the link again shows "Already submitted. Contact <firm> to change an answer." *(AG03-D9)*. Staff can still edit answers with Fill with the person.
  11. **Shown, not pushed.** A submit adds a timeline entry and changes the status on the prospect screen. It raises no notification. AG-02's next step on the prospect shows "Questionnaire submitted → Assess" until a run exists (AG-2-37; AG03-D9 (3); AG16-42, SA1B-D117).
- **6. States.** Prospect questionnaire: Not started → In progress → Submitted (by link | by staff) (SA-1B-201 field 6). Sending again keeps the state and the answers. A staff edit after Submit keeps Submitted.
- **7. Data.**
  - Answers: the existing answer snapshot (`AnswerSnapshot`, `apps/api/prisma/models/client-spine.prisma:494-526`, keyed by `partyId`). NEW: the prospect it belongs to (`prospectId: uuid`), so a person with two prospects has two sets (SA1B-D62b).
  - NEW: questionnaire status (`pqrStatus: NOT_STARTED | IN_PROGRESS | SUBMITTED`), how it was submitted (`pqrSubmittedVia: LINK | STAFF`), submitted at (`pqrSubmittedAt: timestamptz`).
  - NEW: link record (`tokenHash: text`, `expiresAt: timestamptz` = send time + 14 days, `revokedAt: timestamptz?` set on win or loss, `prospectId`), as CP-1-110 and AG03-D6. A fresh send ends the previous link *(AG03-D9)*.
  - Every row carries `firm_id`. Answers are personal data; they stay in the prospect module and are not case answers (SA-1B-201 rule 8).
- **8. Access.** Send questionnaire, Fill with the person, Save: `agent/assessment:run` (SA-1B-201 field 8, with SA-06's canonical name, SA-06 v3.17:1102). Engage and assess: `agent/prospect:edit` (AG-02 Engage) **and** `agent/assessment:run`; a person with only `agent/prospect:edit` sees AG-02's plain "Engage" *(AG03-D9)*. The prospect's page needs no login; the link token is the only access.
- **9. Events.** Audit: questionnaire sent (who, when); questionnaire submitted (how: link or staff). Never the answers (SA-1B-201 field 9). Domain event `pqr.submitted` (prospectId) for the timeline.
- **10. Safety.** Person decides: staff decide whether and when to send; the prospect decides what to answer; staff decide whether to press Assess (SA-1B-201 field 10; AG16-76). Quiet by default: no alert on submit, no reminder to the prospect (AG16-42, SA1B-D117). No new automatic client message: the link email goes only when a person clicks. Answers are never logged.
- **11. Tests.**
  - Given prospect P-00017 with an email, when Client C presses Send questionnaire, then one email with a no-login link goes to Client B and the status is Not started.
  - Given Client B answers block 0 and leaves, when he opens the same link later, then his answers are there and the status is In progress.
  - Given a new web lead, then no questionnaire link is sent and the lead shows only "Engage and assess" (SA-1B-201 test).
  - Given a lead, when Client F presses Engage and assess, fills the answers and saves, then the lead is a prospect, Assess runs and the result screen opens; no email is sent.
  - Failure: given a link sent 15 Oct, when Client B opens it on 2 Nov, then "This link has expired — contact <firm>" shows and no answer is shown; when Client C presses Send questionnaire again, then a new link works and Client B's answers are still there.
  - Failure: given the prospect is lost on 20 Oct, when Client B opens his 15 Oct link on 21 Oct, then the expired page shows.
  - Failure: given a prospect under 18, then Send questionnaire is disabled.
  - AI OFF: identical.
- **12. Edge cases.**
  - The prospect has no email address → Send questionnaire is disabled with "Add an email address first"; Fill with the person works *(AG03-D9)*.
  - The firm has switched "Your questionnaire" off on the Automatic messages page → Send questionnaire is disabled with "Turned off in Automatic messages"; Fill with the person works *(AG03-D9)*.
  - Two staff edit the same answers at once → the later save does not silently overwrite; the screen shows the newer answer and asks (CP-1-111 pattern).
  - A corporate prospect → no prospect questionnaire; the employer's quick LMIA Check is AG-17's (AG-2-55; SA-1B-285).
  - A question in a block is later retired in the pack → the block drops it (SA-1B-201 field 12).
  - Clicks: Send questionnaire is 1 click; Engage and assess replaces 2 clicks (Engage, then open the questionnaire) with 1. Removes re-typing the person's answers into separate calculators.
- **13. Non-goals.** No questionnaire link on a lead or in a thanks email (SA1B-D108). No automatic reminder (SA1B-D117). No result shown to the prospect (AG02-D9(3)). No lead questions or sales fields in the pack (SA-1B-201 rules 6–7). No pre-fill of the case questionnaire from these answers (Release 2, SA1B-D99(h)). No questionnaire for a company.
- **14. Mode.** HARDEN (PII; public no-login endpoint).

---

## Chapter 2 — Assess and the result

You build what Assess reads, the run, the result screen and the two notices. The rules that decide each result live in SA-1B-203; you show them.

#### AG-3-2 — What Assess reads: the prospect's own answers   Decision: SA1B-D87, AG03-D7, SA1B-D74, SA1B-D62b, X-2   Status: Partly built (answer snapshot built, keyed by person)

- **1. Outcome.** Assess reads the prospect's saved answers to the prospect questionnaire, and nothing typed anywhere else.
- **2. Why.** Prospects often answer "what if". So the answers stay in the prospect module as a stored snapshot; they are not case answers and do not pre-fill the case questionnaire (SA1B-D87; SA-1B-201 rule 8). This replaces v1.5's "write back to the person's canonical answers" (AG-3-2 v1.5), which SA1B-D87 overrides.
- **3. Where.** Backend: existing answer capture (`pack-assessment-input.service.ts:343`, `:364`) and answer snapshot (`client-spine.prisma:494-526`; entries `:534-551`). NEW: link the snapshot to the prospect.
- **4. Engine.** Rules. Doer: none. AI OFF: identical.
- **5. Rules.** Example: Client B's questionnaire says "IELTS 8 / 7 / 7 / 7" as a what-if. Assess uses it. When he becomes a client, the case asks his language test fresh (SA-1B-202 example).
  1. Assess reads the latest saved answers of **this prospect's** questionnaire.
     e.g. Client B has two prospects (study, then work) → each run reads its own prospect's answers (SA1B-D62b).
  2. A question with no answer is not guessed. Its programme shows "Can't tell yet" and names it (SA-1B-201 rule 9; SA-1B-203 rule 2).
  3. Which questions exist, and which block holds them, is SA-1B-201's (rules 1–4). AG-03 adds no question of its own.
  4. The answers are personal data of the prospect module. They never become case facts (SA-1B-202 rule 3), except the six details of rule 5.
  5. **The six carried details (AG03-D7).** Answers to name, contact details, date of birth, citizenship, marital status and family members (AG-2-73 rule 7) are the person's facts; the family answers also fill the prospect's Family block (AG-2-72; AG02-D40). They are badged "Client (prospect questionnaire, <date>)" (as SA-1B-202 rule 9). A value already held is never overwritten (SA-01B BR-7). At the case the officer confirms them in the data review (SA-1B-202 rule 2).
     e.g. Client B's questionnaire gives his date of birth and "married, one child" → his case shows them pre-filled for Client C to confirm; his language scores are asked fresh.
- **6. States.** None (the questionnaire's states are in AG-3-42).
- **7. Data.** Existing `AnswerSnapshot` (`partyId`, `packVersionId`, `capturedBy`). NEW `prospectId` (see AG-3-42 field 7). `firm_id` on every row.
- **8. Access.** Reading answers to run: `agent/assessment:run`. Viewing them: `agent/assessment:view`.
- **9. Events.** None of its own.
- **10. Safety.** Answers never logged. Person decides: staff choose when to run Assess. Never quietly judge: a missing answer shows as missing, never as a fail.
- **11. Tests.** Given Client B's questionnaire with a what-if language score, when Client F presses Assess, then the score uses it. Given Client B becomes a client, then the case questionnaire does not contain that answer. Failure: given an unanswered education question, then the programmes that read it show "Can't tell yet" naming it. AI OFF: identical.
- **12. Edge cases.** A person who was a client before, with a closed case → this card still reads only the prospect's answers; reuse of earlier case facts is SA-01B chapter 9's, not this card's. Clicks: adds 0.
- **13. Non-goals.** No writing back to the person record or the case. No AI reading of documents into answers here.
- **14. Mode.** HARDEN (PII).

#### AG-3-1 — Assess: one run over every programme; one current run per prospect   Decision: SA1B-D61, SA1B-D62b, SA1B-D140(b), SA1B-D108, AG02-D0 (S4)   Status: Partly built (one programme per call; keyed by person)

- **1. Outcome.** Staff press Assess on a prospect and get one run with a result for every programme the answers open. The newest run is the current run; earlier runs stay readable.
- **2. Why.** A prospect needs all programmes in one view (SA-1B-203 field 2). Today the engine runs one programme per call (`pack-policy-interpreter.ts:231-240`; the create request takes one `programNodeKey`, `packages/contracts/src/schemas/pack-assessment.ts:109-113`), and the stored assessment is keyed to the person, not the prospect (`client-spine.prisma:653-680`).
- **3. Where.** Button: AG-02's prospect screen (AG-2-94 action bar, "Assess (AG-03)"). Backend: existing create, read and replay (`pack-assessment.controller.ts:136-165`); `PackAssessment` (`client-spine.prisma:653-680`). NEW: one run over every programme; the prospect key; the run list.
- **4. Engine.** Rules. Doer: **Qualifier** (the built everyday Doer, glossary). No AI step. AI OFF: identical.
- **5. Rules.** Example: Client F presses Assess for P-00017 on 24 Oct 2026. One run is saved with three results (A4 step 4). On 2 Nov she presses Assess again; the 2 Nov run is current and the 24 Oct run shows "Earlier, read-only".
  1. **Which programmes.** Every programme with a published gate set or scoring definition that the answers' intent and status open (SA-1B-203 rule 1). A firm's own service under "Interested in" is not a programme; it is ignored and never shows as unanswered or failed (AG02-D9(1)).
  2. **One run, many results.** One press saves one run with one result per programme.
  3. **Current and earlier.** The newest run is current. Earlier runs are kept, read-only, marked "Earlier, read-only (a newer run exists)" (SA1B-D140(b)).
  4. **Prospects only.** Assess runs on a prospect. On a lead the button is "Engage and assess" (AG-3-42 rule 7; SA1B-D108).
  5. **Optional, never a gate.** No Engage, stage move, booking, retainer, signature or conversion waits for a run (AG02-D0 S4; SA-1B-203 rule 9).
  6. **Same answers, same rules → same result.** A run is a pure function of the answers and the pack version (merged v1.5 AG-3-39; SA-1B-198).
  7. **New runs use today's rules.** A new run uses the pack version in force today, with no adoption prompt (SA-01B chapter 8 Q8-4, closed under SA1B-D62b). The built adoption prompt (`pack-assessment-input.service.ts:555-572`) is removed (DEV-TASK, D5).
- **6. States.** Run: Current → Earlier (when a newer run exists) | Locked at conversion (AG-3-37) (SA-1B-203 field 6).
- **7. Data.** Existing `PackAssessment` (`partyId`, `answerSnapshotId`, `workPinId`, `countryPackVersionId`, `targetProgramNodeKey`, `resultJson`, `provenanceJson`, `engineVersion`, `createdBy`). NEW: prospect (`prospectId: uuid`, required for a sales run); one row per run with a list of per-programme results (`results: list of {programNodeKey, outcome, ruleResults, scores, gaps, levers}`, SA-1B-203 field 7) instead of one programme per row; current marker per prospect. `firm_id` on every row.
- **8. Access.** Run: `agent/assessment:run`. See runs: `agent/assessment:view` (SA-06 v3.17:1102, :1104).
- **9. Events.** Audit: assessment run (prospect, number of programmes, pack version). Never answers or results. Domain event `assessment.ran` (prospectId, runId) for the verdict badge (AG-3-36).
- **10. Safety.** Person decides: staff choose to run it and decide what it means (AG16-76). Quiet by default: nothing is pushed. Answers never logged.
- **11. Tests.** Given Client B's answers, when Client F presses Assess, then one run with three results is saved for P-00017. Given a second run, then it is current and the first is read-only. Given a lead, then no Assess button shows. Failure: given no published programme opens from the answers, then the run lists nothing and says "Answer block 0 first" (SA-1B-203 field 12). AI OFF: identical.
- **12. Edge cases.** Two staff press Assess at once → two runs; the later one is current; both are kept. A run on an identical answer set → a new run, same results. Clicks: 1 (Assess).
- **13. Non-goals.** No silent or scheduled re-run. No run on a lead. No lead score or next-best-action (AG02-D10(11)). No adoption prompt.
- **14. Mode.** HARDEN (schema; engine).

#### AG-3-10 — The result screen   Decision: SA1B-D104(b), SA1B-D140(c), SA1B-D126, AG02-D9(1), AG02-D9(3), AG03-D1   Status: Partly built (per-programme engine built; screen is a mock)

- **1. Outcome.** Staff see each programme of the current run, ranked, with its outcome, reason, score where there is one, rules date and "To change it".
- **2. Why.** The result must explain, not just score, so a professional can advise (SA1B-D61). On a prospect the frontend has only previews and a mock result with fixtures; a client's **Pack work** tab runs one programme for real (C6).
- **3. Where.** NEW screen, opened from the prospect (AG-2-94 left rail and action bar). Replaces the mock under `src/features/pipeline/assessment/`. Result content: SA-1B-203 rules 2–8 (single home).
- **4. Engine.** Rules. Doer: none for display. AI OFF: identical.
- **5. Rules.** Example: A4 step 4.
  1. **Outcome** per programme: Qualifies · Can't tell yet · Does not qualify. "Can't tell yet" lists the missing answers (SA-1B-203 rule 2).
  2. **Order:** Qualifies, then Can't tell yet, then Does not qualify; inside each group, the pack's programme order (SA-1B-203 rule 3).
  3. **Reason** in plain words with values (SA-1B-203 rule 4).
  4. **Score and breakdown** where the programme has a scoring definition. Scores are never compared between programmes (SA-1B-203 rule 3). A missing scoring input shows "can't score: <input> missing", not 0 (SA-1B-203 test).
  5. **To change it:** the needed value for a failed rule, the points short of a pass mark, and the best three levers; the rest behind "Show more" (SA-1B-203 rule 5).
  6. **Rules date:** "Rules as at <date>" (AG-3-25).
  7. **Fixed product line** under the results: "Rules check from confirmed facts. Your professional judgement decides." It cannot be edited or hidden (SA1B-D126; SA-1B-203 rule 7).
  8. **No recommended-pathway badge.** The order and "To change it" show the near-misses (SA1B-D140(c)).
  9. **No override.** No control changes an outcome. Staff write their view in the staff note (AG-3-43; AG03-D1).
  10. **Earlier runs** open read-only from "Earlier runs" with their own rules date.
- **6. States.** None (display of a run).
- **7. Data.** Reads the run (AG-3-1). Stores nothing.
- **8. Access.** `agent/assessment:view`.
- **9. Events.** None.
- **10. Safety.** Staff only; the prospect never sees this screen (AG02-D9(3)). Never quietly judge: every Can't tell yet names what is missing. Person decides: what to tell the client.
- **11. Tests.** Given Client B's run, when Client F opens the result, then three results show in the order Qualifies, Can't tell yet, Does not qualify, with CRS 478 and "Rules as at 24 Oct 2026" (SA-1B-203 test). Given the Alberta answer missing, then Can't tell yet names it. Given five levers that gain points, then three show and two sit behind Show more. Failure: given a missing scoring input, then "can't score: <input> missing" shows, not 0. Then no override control exists. AI OFF: identical.
- **12. Edge cases.** A programme whose levers all gain nothing → no "To change it" levers line (SA-1B-203 rule 5). A firm service under "Interested in" → not listed (AG02-D9(1)). Clicks: 0 added.
- **13. Non-goals.** No draw cut-offs (SA-1B-203 rule 8). No "close" or "below cut-off" outcome (SA1B-D104(b)). No recommended pathway. No override. No disclaimer paragraph on the staff screen (the paragraph is on the PDF; SA-05 A.13 row 1).
- **14. Mode.** THIN SLICE (display only).

#### AG-3-43 — Staff note on the result   Decision: AG03-D1, SA5-X21   Status: Not built

- **1. Outcome.** Staff write their professional view on the current run, and it prints on the Assessment summary when shared.
- **2. Why.** AG03-D1: the engine's result stays the rules check; the professional's view goes in the staff note. It replaces v1.5's override and review (AG-3-33 to AG-3-35, retired). SA-05 A.13 row 1 lists the staff note on the Assessment summary.
- **3. Where.** A text box on the result screen (AG-3-10). Printed on the Assessment summary (SA-05 A.13 row 1; AG-3-38). NEW.
- **4. Engine.** Rules. Doer: none. AI OFF: identical.
- **5. Rules.** Example: Client F writes "Earlier refusal: we need to discuss before applying" on Client B's 24 Oct run (AG03-D1).
  1. One staff note per run. Staff with the run key can write and change it while the run is current.
  2. It prints on the Assessment summary as staff wrote it.
  3. Wrong facts are fixed by correcting the answer and pressing Assess again. A wrong rule is reported to the content team as a pack error (AG03-D1).
  4. An earlier run keeps its note, read-only. A new run starts with an empty note *(AG03-D9)*.
- **6. States.** None.
- **7. Data.** NEW on the run: staff note (`staffNote: text`, `staffNoteBy: uuid`, `staffNoteAt: timestamptz`). `firm_id`.
- **8. Access.** Write: `agent/assessment:run`. Read: `agent/assessment:view`.
- **9. Events.** Audit: staff note changed (who, when; never the text).
- **10. Safety.** Person decides: the professional's view is theirs; ExpatReady never edits it. The note text is personal data; never logged.
- **11. Tests.** Given Client B's current run, when Client F writes a staff note and shares, then the PDF shows the note. Given a newer run, then the earlier run's note is read-only. Failure: a person with only the view key cannot edit the note. AI OFF: identical.
- **12. Edge cases.** Note left empty → the summary prints no note section. Clicks: 0 added (optional text).
- **13. Non-goals.** No override of an outcome. No separate review step. No AI-written note.
- **14. Mode.** THIN SLICE.

#### AG-3-25 — Rules date and reproduction   Decision: SA1B-D61, SA-1B-198 (card), SA1B-D140(b)   Status: Partly built (provenance, engine version and replay built)

- **1. Outcome.** Every run says which rules it used, and the same run can be reproduced later from what was stored.
- **2. Why.** Advice must be defensible to the rules in force when it was given (SA-1B-203 rule 6; SA-1B-198). The backend already stores the pack version, a result hash, provenance and the engine version, and can replay (`client-spine.prisma:653-680`; replay `pack-assessment.controller.ts:162-165`).
- **3. Where.** Shown on the result screen (AG-3-10) and on the Assessment summary. Backend existing; NEW only for the multi-programme run (AG-3-1).
- **4. Engine.** Rules. Doer: none. AI OFF: identical.
- **5. Rules.** Example: Client B's 24 Oct run shows "Rules as at 24 Oct 2026". Replayed on 10 Nov, it gives CRS 478 again under the same pack version.
  1. Each run stores the pack version, the answers used, the engine version and the date (SA-1B-203 rule 6).
  2. Each run shows "Rules as at <date>".
  3. Replay with the stored answers and pack version gives the identical result (merged v1.5 AG-3-26, AG-3-39).
  4. The Assessment summary carries the rules date of the run shared (SA-05 A.13 row 1: "shared copy frozen at the version used").
- **6. States.** None.
- **7. Data.** Existing `countryPackVersionId`, `answerSnapshotId`, `engineVersion`, `provenanceJson`, `resultHash`.
- **8. Access.** Replay: `agent/assessment:view` (`pack-assessment.controller.ts:162`).
- **9. Events.** Audit: replay (who, run).
- **10. Safety.** Nothing logged beyond ids.
- **11. Tests.** Given a run, when replayed, then the result hash matches. Given a newer pack version is published, then the old run still shows its own rules date. Failure: a changed stored answer set is refused by replay (hash mismatch is reported, not hidden). AI OFF: identical.
- **12. Edge cases.** None beyond SA-1B-198. Clicks: 0.
- **13. Non-goals.** No pinning a new run to an older version (v1.5 AG-3-31 retired).
- **14. Mode.** HARDEN (engine).

#### AG-3-28 — Re-run, and "Answers changed since this check"   Decision: SA1B-D140(e), SA1B-D140(b)   Status: Not built

- **1. Outcome.** When an answer changes after a run, the result says so and offers Re-run. Nothing re-runs by itself.
- **2. Why.** SA1B-D140(e). It closes AG02-P11 and v1.5 open item 10 ("auto-assess trigger"): a run happens only when a person clicks. The one exception is Engage and assess, where Assess runs on the first save (AG-3-42 rule 7).
- **3. Where.** A notice on the result screen (AG-3-10). NEW.
- **4. Engine.** Rules. Doer: none. AI OFF: identical.
- **5. Rules.** Example: after the 24 Oct run, Client F corrects Client B's work years on 28 Oct. The result shows "Answers changed since this check. Re-run". She presses Re-run; a new current run is saved.
  1. An answer saved after the current run's time shows "Answers changed since this check. Re-run" on the current run.
  2. Re-run is the same action as Assess (AG-3-1): a new current run; the old one becomes earlier.
  3. Nothing re-runs by itself. The verdict badge keeps the current run's value until a person re-runs (AG-3-36).
- **6. States.** Current run: Up to date → Answers changed (Re-run offered) (SA-1B-203 field 6).
- **7. Data.** Compare the answer snapshot's last change with the run's date. No new field *(AG03-D9)*.
- **8. Access.** See: `agent/assessment:view`. Re-run: `agent/assessment:run`.
- **9. Events.** As AG-3-1.
- **10. Safety.** Quiet by default: shown, never pushed (AG16-42). Person decides: whether to re-run.
- **11. Tests.** Given an answer edited after the run, then the notice shows and no new run exists. When Client F presses Re-run, then a new current run exists and the notice is gone. AI OFF: identical.
- **12. Edge cases.** Answer changed and changed back → the notice still shows (a change happened) *(AG03-D9)*. Clicks: 1 (Re-run), only when staff choose.
- **13. Non-goals.** No automatic re-run. No alert. No reason prompt on re-run.
- **14. Mode.** THIN SLICE.

#### AG-3-29 — "Rules changed since this check"   Decision: AG03-D2, SA1B-D140(b), SA1B-D225, AG03-D13   Status: Not built   *(changed v2.6 — SA1B-D225: compares the item versions the run used)*

- **1. Outcome.** When an item the current run used is no longer the version in force, the result says "Rules changed since this check (<date>). Re-run". Nothing else happens.
- **2. Why.** AG03-D2 (14 Nov). It replaces v1.5's stale flag and firm-wide Manager list (AG-3-29 v1.5) and drops the run-to-run comparison (AG-3-30). Same pattern as SA1B-D140(e).
- **3. Where.** A notice on the result screen (AG-3-10). The comparison rule is also written in SA-1B-203 (AG03-D2 "rule in SA-1B-203"; knock-on, D5). NEW.
- **4. Engine.** Rules. Doer: none. AI OFF: identical.
- **5. Rules.** Example: a CRS change starts 3 Nov 2026. On 10 Nov Client F opens Client B's result and sees "Rules changed since this check (3 Nov 2026). Re-run".
  1. When the current run is opened, each item version the run used is compared with the version of that item in force today. "Used" means its gates, its scoring definitions, and the named conditions and tables any of these read; nothing else. If one differs, the notice shows with the date the new rules started. When items changed on different days, it shows each date, for example "Rules changed since this check (3 Nov and 10 Nov 2026). Re-run" (AG03-D13 (2)). A correction in SA-01B's sense (wording, a label, a form's box map; SA-1B-297 rule 1) shows no notice (field 12). A number or a condition that is put right is a rule change (SA-1B-297 rule 2), so it shows the notice. The whole pack version is never compared. A publish that changes only items the run did not use (a form edition, a template) never shows the notice. e.g. a new IMM 5257 edition is published on 5 Nov; Client B's 24 Oct run shows no notice *(changed v2.6 — SA1B-D225)*.
  2. Nothing re-runs by itself. Nobody is alerted. The verdict badge does not change. There is no Manager list (AG03-D2).
  3. Earlier runs stay readable (SA1B-D140(b)). No comparison with the previous run is shown.
  4. If both notices apply, both show *(AG03-D9)*.
- **6. States.** Current run: Up to date → Rules changed (Re-run offered).
- **7. Data.** No stored list is the list of rule 1 yet. The run's pin holds the version of **every** item of the pack, form editions included (`PackWorkPin.domainRefsJson`, `apps/api/prisma/models/client-spine.prisma:600`, linked by `workPinId`, `:658`; filled at `apps/api/src/spine/pack-assessment-input.service.ts:255-262`). The run's `consumedRefs` (`packages/contracts/src/schemas/pack-assessment.ts:261`) holds only the named conditions its gates read (`apps/api/src/spine/pack-policy-interpreter.ts:242-250`, `:267`), not the gates, the scoring definitions or the tables. How rule 1's list is worked out is the backend lead's choice, for example the pin's list cut down to what this run used. The run's `countryPackVersionId` is not used for this check (SA1B-D225; DEV-TASKS AC39 (a)).
- **8. Access.** See: `agent/assessment:view`. Re-run: `agent/assessment:run`.
- **9. Events.** None.
- **10. Safety.** Quiet by default (AG16-42, SA1B-D117). Person decides: whether to re-run.
- **11. Tests.** Given Client B's run on the 24 Oct version and a change in force from 3 Nov, when Client F opens it on 10 Nov, then the notice shows and no new run exists, no notification is sent and the badge is unchanged. Given two items the run used changed, one on 3 Nov and one on 10 Nov, when Client F opens the result on 12 Nov, then the notice shows both dates (AG03-D13 (2)). Given no newer version is in force, then no notice shows. Given only a new form edition is published after the run, then no notice shows (SA1B-D225). AI OFF: identical.
- **12. Edge cases.** A correction (not a rule change) → no notice, because a correction changes no rule (SA-01B BR-14); how corrections reach open work is SA-01B chapter 8's. Clicks: 0 added.
- **13. Non-goals.** No firm-wide stale list. No `agent/assessment:view-stale` key. No run-vs-run diff. No bulk re-run.
- **14. Mode.** THIN SLICE.

---

## Chapter 3 — Where the result goes

You build the verdict badge, Share, and what happens when the prospect becomes a client.

#### AG-3-36 — The verdict badge   Decision: SA1B-D104(b), AG02-D9(1), AG02-D9(3), AG02-D10(11), SA1B-D140, AG02-D93, AG03-D12, AG03-D13   Status: Not built

- **1. Outcome.** Staff see one word on the prospect for its current run: Qualifies · Can't tell yet · Does not qualify · Not assessed.
- **2. Why.** AG-02 shows one badge and sorts its work queue by it (AG-2-94 rule 17, AG-2-38). AG-02 asks AG-03 for the roll-up rule (AG02-P79). SA-1B-203 field 3 gives the values and says the badge reads the best outcome (SA1B-D104(b)).
- **3. Where.** Shown by AG-02 (AG-2-94 rule 17, AG-2-36, AG-2-38). Worked out here. NEW.
- **4. Engine.** Rules. Doer: none. AI OFF: identical.
- **5. Rules.** Example: Client B's run has Qualifies, Can't tell yet and Does not qualify → badge **Qualifies**.
  1. The badge is the best outcome of the current run, in the order Qualifies, Can't tell yet, Does not qualify.
     e.g. results {Can't tell yet, Does not qualify} → Can't tell yet.
  2. A prospect with no run → **Not assessed**. A lead has no run and shows no badge (AG02-D93); only the consultation panel says "Not assessed" (AG03-D12 (2)).
  3. A firm's own service under "Interested in" never counts (AG02-D9(1)).
  4. The badge changes only when a new run becomes current (AG-3-28, AG-3-29).
  5. Staff only. No number. No next step from AG-03 (AG02-D10(11); AG-02's next step comes from AG-2-37).
  6. **Assessment card on the prospect** (AG02-D39). AG-03 supplies the read-only status for the Assessment card: the verdict and the date of the current run. The card shows it and opens the person screen's **Assessment** tab, which is this module's shared component (questionnaires sent and submitted, the answers, the runs and verdicts). The tab shows on a prospect and on a client (AG-2-94 rule 21; AG02-D93). On a client it has no button: it shows the locked run and the earlier ones. To assess again, staff click **Start a new prospect** (AG-2-75) and use the buttons there (AG-3-37 field 12; AG03-D13 (1), which narrows AG02-D91 for a client). On a corporate prospect it shows **Quick LMIA Check** (AG-17; AG-2-94 rule 21). A lead and a plain person have no Assessment tab; a lead offers **Engage and assess** as an action (AG02-D93). AG-2-94 holds the card.
- **6. States.** Not assessed → Qualifies | Can't tell yet | Does not qualify (changes on each new current run).
- **7. Data.** Derived from the current run. AG-02 may store a copy for sorting (AG-2-38) *(AG03-D9)*.
- **8. Access.** As the prospect screen (AG-02).
- **9. Events.** Consumes `assessment.ran`.
- **10. Safety.** Staff only; never shown to the person (AG02-D9(3)).
- **11. Tests.** Given Client B's three results, then the badge is Qualifies. Given only Can't tell yet and Does not qualify, then Can't tell yet. Given no run, then Not assessed. Given the rules change, then the badge is unchanged until a re-run. Given Client B is a client, when Client C opens his Assessment tab, then it shows the locked 24 Oct run and has no button; when Client C clicks **Start a new prospect**, then the new prospect has the buttons (AG03-D13 (1)). Given lead L-00031, then no badge shows (AG02-D93). AI OFF: identical.
- **12. Edge cases.** A corporate prospect → no badge (AG-2-94). Clicks: 0.
- **13. Non-goals.** No lead score. No "close — missing X" value (v1.5 wording; replaced by Can't tell yet). No badge in any message to the person.
- **14. Mode.** THIN SLICE.

#### AG-3-38 — Share the result as a PDF   Decision: SA1B-D126, AG03-D8, SA1B-D140(d), AG02-D9(3), SA5-X21, AG10-D17(5), SA11-D17   Status: Not built (frontend share dialog is a mock)

- **1. Outcome.** Staff with the share key send the current run to the prospect as a PDF on the firm's letterhead, and the share records who reviewed it.
- **2. Why.** The result is staff only until a person decides to share it (AG02-D9(3); SA-1B-203 rule 7). The Share click is the review: it records "Reviewed by <name> (licence)" or "Seen by <name>"; there is no separate review step (SA1B-D140(d)). This closes AG02-P78 and v1.5 open item 9: sharing a result is Release 1, by a person's click, as a PDF. Frontend has a mock share dialog only (`governance/share-dialog.tsx:31`); no backend PDF exists (C6).
- **3. Where.** "Share" on the result screen (AG-3-10). The PDF is SA-05's "Assessment summary" document (A.13 row 1). The email is SA-05's "Your assessment is ready" (A.13 row 2, class 1). NEW.
- **4. Engine.** Rules. Doer: **Mailer** sends the email. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client F presses Share on Client B's 24 Oct run. Client B gets "Your assessment is ready" with the PDF attached. The run's share record reads "Reviewed by Client F (licence), 24 Oct 2026".
  1. Share works on the current run only *(AG03-D9)*.
  2. **The PDF layout (AG03-D8; AG-03 owns it, SA-05 §3.9).** It is frozen at the run shared and filed on the person with the PROSPECT context tag (AG-9-76).

     | Part | Filled by | Firm can edit? |
     |---|---|---|
     | Letterhead, prospect name, date | System (firm settings, the prospect) | Letterhead in firm settings |
     | Opening paragraph | ExpatReady starter wording | Yes, Templates → Documents (AG-12-41) |
     | Results: one block per programme with outcome, reason, score where there is one, "To change it", rules date | System, from the shared run | No |
     | Staff note | Staff, on the result (AG-3-43) | Per run |
     | Disclaimer paragraph | Firm's own; ExpatReady starter naming no regulator (rule 3) | Yes (SA1B-D126) |
     | "Reviewed by <name> (licence)" or "Seen by <name>" | System (rule 5) | No |
  3. The disclaimer paragraph is the firm's own, pre-filled with ExpatReady's editable starter wording that names no regulator. The starter's text is in SA-05 A.13 row 1 (SA11-D17). It is a draft until counsel has checked it, once, before launch (SA1B-D126). The pack supplies no wording (SA-1B-203 rule 7).
  4. The email attaches the PDF; if the file is too large, it carries a no-login download link (SA-05 A.13 row 2; AG-10-85).
  4b. **The download link is a no-login door of AG-10-85** *(changed v2.1 — AG10-D17(5))*. It is listed there as a pointer. It needs no portal, and a prospect has none, so a portal status (including Suspended or Revoked) never stops it. How long it lasts, what its expired page says and who holds its token are **not decided**: **Open — needs the product owner (D3 question 6).** Until then, build the link and its page without a lifetime rule, and do not invent one.
  4a. **PDF by email only (AG03-D8).** No portal view: a prospect has no portal, and after conversion the assessment stays in Prospects (SA1B-D87). The results are not put in the email body; the email stays short and firm-editable on the Automatic messages page.
  5. The share record: a licensed sharer is recorded as "Reviewed by <name> (licence)"; anyone else as "Seen by <name>" (SA1B-D140(d)).
  6. Never sent automatically (SA-1B-203 rule 7).
- **6. States.** Run: Not shared → Shared (each share is recorded; a run can be shared again).
- **7. Data.** NEW share record per send: run, who, when, reviewed-or-seen, the PDF document id (stored as a document on the person with the PROSPECT context tag, AG-9-76). `firm_id`.
- **8. Access.** `agent/assessment:share` (SA-06 v3.17:1103; Owner, Admin, Case Manager by default). Not built in code (C6).
- **9. Events.** Audit: shared (who, when, run, pack version, "Reviewed by" or "Seen by") (SA-1B-203 field 9). Never the content.
- **10. Safety.** Person decides: whether to share, and what the staff note says. One email per click; no follow-up. Personal data never logged.
- **11. Tests.** Given Client F holds a licence and the share key, when she presses Share, then one email with the PDF goes to Client B and the record reads "Reviewed by Client F (licence)". Given a staff member without a licence shares, then "Seen by <name>". Failure: a person without the share key sees no Share button. Given no share, then the prospect never receives a result. AI OFF: identical.
- **12. Edge cases.** The prospect has no email → Share is disabled with "Add an email address first" *(AG03-D9)*. Clicks: 1 (Share).
- **13. Non-goals.** No separate review step. No automatic share. No portal view (AG03-D8). No results in the email body. No regulator names in the PDF.
- **14. Mode.** HARDEN (PII leaves the firm).

#### AG-3-37 — When the prospect becomes a client   Decision: SA1B-D87, AG03-D4, SA1B-D140(b), AG02-D2(6), AG03-D13   Status: Not built

- **1. Outcome.** When the prospect becomes a client, the current run is locked in Prospects and nothing from it is copied to the case.
- **2. Why.** SA1B-D87: the assessment is a sales tool kept in the prospect module; the case asks fresh. It replaces v1.5's carry-forward of profile and pathway into the case (AG-3-37 v1.5). What carries (personal details only) is AG-02's list (AG-2-73 rule 7) under SA-1B-202.
- **3. Where.** Lock: backend, on AG-02's conversion. History link: the client's history (AG-02). Rules: SA-1B-202 (single home). NEW.
- **4. Engine.** Rules. Doer: none. AI OFF: identical.
- **5. Rules.** Example: Client B becomes a client. His 24 Oct run is locked. His history shows "Sales assessment, 24 Oct 2026 → open in Prospects" (SA-1B-202 example).
  1. At conversion the current run becomes Locked (SA-1B-202 rule 5). Earlier runs stay read-only. The client's Assessment tab shows them and has no button (AG-3-36 rule 6; AG03-D13 (1)).
  2. No answer, result or score is copied to the case. The case shows no assessment (SA-1B-202 rule 3).
  3. The client's history carries one link to the locked run (SA-1B-202 rule 4).
  4. A prospect may become a client with no questionnaire and no run (SA-1B-202 rule 7).
  5. **The assessment feeds no case field (AG03-D4).** It is not a source for the new case's programme. The case takes its programme through the SA-01B route: retainer programme line, else the consultation's recommended programme, else staff pick in the case wizard (SA-1B-73 rule 8, as amended by AG03-D4).
     e.g. Client B converts with no retainer programme line and no consult record → the case wizard pre-selects nothing; Client C picks the programme.
- **6. States.** Run: Current → Locked at conversion.
- **7. Data.** Lock flag on the run (`lockedAt: timestamptz`). Link on the person (`salesAssessmentRef`: run id, SA-1B-202 field 7).
- **8. Access.** Conversion: AG-02 (`agent/prospect:convert`). Opening the link: `agent/assessment:view`.
- **9. Events.** Consumes AG-02's conversion. Audit: run locked at conversion (SA-1B-202 field 9).
- **10. Safety.** A what-if answer never becomes a case fact. Person decides: the salesperson converts; the officer opens the case and confirms its programme (AG-07 BR-1).
- **11. Tests.** Given Client B converts, then his current run is locked, the case shows no assessment, and his history links to the run. Given a prospect with no run converts, then conversion works. Failure: pressing Assess on a locked run's prospect after conversion → no Assess (the prospect is won) *(AG03-D9)*. AI OFF: identical.
- **12. Edge cases.** The same person later starts a new prospect → a new questionnaire and new runs for that prospect (SA1B-D62b). Clicks: 0.
- **13. Non-goals.** No pre-fill of the case questionnaire (Release 2, SA1B-D99(h)). No assessment on the case. No re-score when the case questionnaire is submitted (SA1B-D87). No score and no eligibility check on a case (AG07-D49).
- **14. Mode.** HARDEN (PII; conversion).

**Pointer (no card here).** A case has no Calculate score and no eligibility check (AG07-D49; SA-01B SA-1B-204 and AG-07 AG-7-127 are withdrawn). The qualifier stays at the consultation, where it helps choose the programme: the assessment here, specified in SA-01B SA-1B-203, reading the gates of SA-1B-196 and the scoring definitions of SA-1B-197. AG-03 has no case screen.

---

## Chapter 4 — Reference and checker area (SA1B-D228)

Decision: SA1B-D228, AG17-D94, AG17-D95, AG17-D96. Status: design first, then build. No build card yet. *(changed v2.6 — AG17-D94: the LMIA wage threshold added to what it shows)* *(changed v2.7 — AG17-D95, AG17-D96: the LMIA advertising rule and three more LMIA rules added)*

- **What it is.** One area inside ExpatReady, outside any case, where staff look up government figures before they prepare a file. It extends the consultation checker of Chapter 2 (SA1B-D228 (2)).
- **What it shows.** Government figures and look-up rules: funds tables, points grids, the LMIA refusal-to-process list and low-wage cap rules, the LMIA wage threshold that picks the high-wage or low-wage stream (the provincial median-wage threshold, updated by ESDC about yearly; AG17-D94), and eligibility thresholds. It also shows LMIA rules that staff look up and the file never checks: how long ads must run, the window before submission and the methods ESDC asks for, by stream (AG17-D95); when the job offer must be dated; the "66% rule" on interviews and hires; and which changes ESDC accepts on a positive LMIA (AG17-D96). Each figure and rule shows "Rules as at <date>" and the official link. The LMIA file shows only "Stream: High-wage" or "Stream: Low-wage", never the threshold (AG-17-8), and how long each ad ran, never the minimum (AG-17-23).
- **What it never does.** Nothing from it is copied into a case. A case, a filing and a readiness line never show these figures (SA1B-D228 (1)).
- **Where its figures come from.** The pack's knowledge items (reference datasets, scoring configs, eligibility rule sets, regulator configs) feed this area, not a case (SA1B-D228 (7); SA-01B BR-15).
- **Screens.** Designed with the product owner (a plan and a light prototype) before build cards are written. This chapter holds no screen detail until then.

*Example (new example):* before Client C prepares a low-wage LMIA for Maple Foods in Toronto, he opens the area and reads the refusal-to-process list, "Rules as at 30 Nov", with the official link. He also reads how long ESDC wants the ads to run. Nothing is written to the file.

---

# Part C — Rules and tests

## C1 Business rules

- **BR-1 Content comes from the pack.** Programmes, questions, gates, scores, levers and tables are pack content (SA-01B chapter 5, BR-20). AG-03 code holds no programme name, point value or pass mark.
- **BR-2 Staff only.** No result reaches the person except by a person's Share click (AG02-D9(3); SA-1B-203 rule 7).
- **BR-3 Optional, never a gate** (AG02-D0 S4; SA1B-D87).
- **BR-4 No silent re-run, no alert** (SA1B-D140(e), AG03-D2, SA1B-D117).
- **BR-5 The professional decides.** No override; the staff note holds their view (AG03-D1). The fixed product line says so on every result (SA1B-D126).
- **BR-6 One current run per prospect; earlier runs kept read-only** (SA1B-D140(b), SA1B-D62b).
- **BR-7 Sales answers stay in Prospects** (SA1B-D87; SA-1B-201 rule 8; SA-1B-202).
- **BR-8 Warn, never block; no regulator names in product text** (Rule 7).

## C2 States

| Thing | States | Card |
|---|---|---|
| Prospect questionnaire | Not started → In progress → Submitted (by link / by staff) | AG-3-42 |
| Run | Current → Earlier, or Locked at conversion | AG-3-1, AG-3-37 |
| Current run notices | Up to date → Answers changed; Up to date → Rules changed | AG-3-28, AG-3-29 |
| Share | Not shared → Shared (repeatable) | AG-3-38 |
| Verdict badge | Not assessed → Qualifies / Can't tell yet / Does not qualify | AG-3-36 |

## C3 Data

| Entity | Status | Change |
|---|---|---|
| `AnswerSnapshot` (`client-spine.prisma:494-526`) | Built | Add `prospectId`; questionnaire status, submitted via, submitted at (AG-3-42) |
| PQR link record | NEW | `tokenHash`, `expiresAt`, `prospectId` (AG-3-42; CP-1-110 pattern) |
| `PackAssessment` (`client-spine.prisma:653-680`) | Built | Add `prospectId`; one row per run with `results[]` across programmes; current marker; `staffNote`; `lockedAt` (AG-3-1, AG-3-43, AG-3-37) |
| Share record | NEW | Run, who, when, reviewed-or-seen, document id (AG-3-38) |
| `salesAssessmentRef` on the person | NEW | SA-1B-202 field 7 (AG-3-37) |

Every firm row carries `firm_id`. Pack content carries none (SA-1B-201 field 7).

## C4 Permissions

Canonical names are SA-06's (v3.17, "AG-03 — Pathway assessment", lines 1095–1105).

| Key | Grants | Default holders (SA-06) | Code at `249414f66` |
|---|---|---|---|
| `agent/assessment:view` | See questionnaire answers, runs, results, notices, share records; replay | Owner, Admin, Case Manager, Case Officer, Read-only | Built (`pack-assessment.controller.ts:150, :162`) |
| `agent/assessment:run` | Send questionnaire, Fill with the person, Assess, Re-run, staff note | Owner, Admin, Case Manager, Case Officer | Built (`pack-assessment.controller.ts:123, :136`) |
| `agent/assessment:share` | Share as PDF | Owner, Admin, Case Manager | Not built |

**Retired by this version** (D5 knock-on to SA-06): `agent/assessment:override` (AG03-D1), `agent/assessment:review` (SA1B-D140(d)), `agent/assessment:pin-version` (SA1B-D62b; SA-01B Q8-4), `agent/assessment:view-stale` (AG03-D2).

Plan entitlement: none. SA-03 v2.30 has no assessment feature; code maps both keys to `feature.cases.individual` (`packages/contracts/src/schemas/feature-key-mapping.ts:112-113`). This closes v1.5 open item 12.

## C5 Non-functional rules

- **AG-3-40** Lists of runs and share records are paginated and firm-scoped. No endpoint returns an unbounded set. *(kept from v1.5)*
- **AG-3-41** Audit: questionnaire sent and submitted, assessment run, staff note changed, replay, shared, locked at conversion. Actor, target and time; never answers, results or note text. *(changed from v1.5: override, review and pinned re-run are gone)*
- Performance: read p95 ≤ 300 ms; a run (engine and save) p95 ≤ 600 ms (SA-1B-278 budgets; the same as v1.5 §11).
- Personal data is never masked and never written to logs or traces (AG7-D10).
- Every input is schema-validated (Zod on the API; contracts in `packages/contracts`).

## C6 What is built today

Checked read-only on 15 Dec 2026 (backend `249414f66`, frontend `4d211f37`).

| Item | Status | Evidence |
|---|---|---|
| Answer capture API | Built | `POST /pack-assessment-inputs`, `pack-assessment.controller.ts:123-127`, key `agent/assessment:run` |
| Create, read, replay a run | Built, one programme per call | `pack-assessment.controller.ts:136-165`; `pack-policy-interpreter.ts:231-240`; request takes one `programNodeKey` (`packages/contracts/src/schemas/pack-assessment.ts:109-113`) |
| Stored run | Built, keyed by person | `PackAssessment`, `client-spine.prisma:653-680` (`partyId`, `countryPackVersionId`, `targetProgramNodeKey`, `resultJson`, `provenanceJson`, `engineVersion`) |
| Answer snapshot | Built, keyed by person | `AnswerSnapshot`, `client-spine.prisma:494-526` |
| PQR question list | Built (a field list only) | `pqrCanonicalFieldKeys`, `packages/contracts/src/schemas/pack-domain-bodies.ts:230` |
| Adoption prompt on a new run | Built; to be removed | `pack-assessment-input.service.ts:555-572` (SA-01B Q8-4) |
| Keys `view`, `run` | Built | catalogue `packages/contracts/src/schemas/permission-catalog-rows.pack-bridge.ts:45, :58`; role seed `apps/api/infra/09-role-matrix-seed.sql` |
| Key `share` | Not built | no match in code |
| Assessment screens on a prospect | Preview only | `ERv2-frontend` `src/features/pipeline/prospects-v2/screen/prospect-record-panels.tsx:211-244`: an empty Assessment panel. An older mock result screen with fixtures is in `src/features/pipeline/assessment/` (`use-assessment-fixtures.ts:4-9`) |
| **Pack work** tab on a client | Built, one programme per run | *(Its buttons go: a client's tab shows the locked run and the earlier ones, AG03-D13 (1); DEV-TASKS AF1.)* `src/features/pack-runtime/assessment/pack-tab.tsx:32-37` (mounted at `src/features/clients/client-page.tsx:188-190`): pick a programme, capture the answers, run, read the result and replay it through the real API. It is keyed to the person, not to a prospect |
| Override, review, re-run and history-diff dialogs; the stale banner; the stale list, which is also a tab, **Sales › Assessments** | Mock; remove | `src/features/pipeline/assessment/governance/` (`override-dialog.tsx:27-31` "Mock UI"); the tab: `src/features/pipeline/crm/sales-assessments-page.tsx:7-17`, made-up rows `governance/stale-queue-panel.tsx:25`, `src/zones/firm/routes.tsx:301` — AG03-D1, SA1B-D140, AG03-D2 |
| Questionnaire screens | Absent | **Send questionnaire** and **Fill with the person** open a preview only (`src/features/pipeline/prospects-v2/components/prospect-actions.tsx`) |
| **Engage and assess** on a lead | Partly built | It engages the lead for real and opens the new prospect; the questionnaire it then opens is a preview (`src/features/pipeline/crm/components/hooks/use-lead-engage.ts:47-99`) |
| Assessment PDF, letterhead | Absent | frontend mock `governance/share-dialog.tsx:31`; no backend code |
| Old Canada calculators (v1.5 §12) | Absent | no `prospect-evaluation`, `ProspectProgramScore`, `clb.ts` in `apps/` or `packages/` |

## C7 Tests that cross cards

1. **Client B end to end.** Given lead L-00031, when Client C engages it, sends the questionnaire, Client B submits, and Client F presses Assess, writes a staff note and shares, then: three results in rank order; badge Qualifies; one email with the PDF; record "Reviewed by Client F (licence)"; no other message reached Client B.
2. **Quiet.** Over the whole flow, no notification, reminder or automatic re-run happens without a person's click, except the two emails a person triggered (questionnaire link, share).
3. **Rules change.** Given a run, then a newer version in force of an item the run used, then the notice shows, the badge is unchanged and no run is added. Given a newer pack version that changes only items the run did not use, then no notice shows (SA1B-D225).
4. **Conversion.** Given Client B converts, then the run is locked, the case has none of his questionnaire answers, and his history links to the run.

---

# Part D — Appendix

## D1 Decisions that change this epic

Full text: `FINAL-SuperAdmin-FR/TEMPLATE-MAP-working_2026-10-10.md`.

| Decision | What was decided | What it changes here | Where |
|---|---|---|---|
| FS-C8 (5 Dec; FIELD-STANDARD v0.4; SA1B-D64) | Firm custom fields never write a pack fact and never feed eligibility or a verdict. | One sentence in "Single home" and in the Prospect questionnaire term | A2 key terms · Single home |
| AG10-D17(5) (17 Nov) | Every no-login link (questionnaire, signing, booking, upload, pay) keeps working when the portal is Suspended or Revoked, each ending by its own rule; the assessment download link is settled with AG-03 | The download link is a no-login door of AG-10-85 and no portal status stops it; its lifetime, expired page and token holder stay open (D3 question 6) | AG-3-38 rule 4b; D3 |
| AG10-D19 item 41 (17 Nov) | The assessment questionnaire link joins AG-10-85's door list as a pointer (AG03-D6) | The prospect's questionnaire link is named as a door; this card keeps the page, token and 14-day life | AG-3-42 rule 5b |
| AG02-D39 (30 Nov; home AG-02, AG-2-94) | The prospect screen shows four read-only cards; AG-03 supplies the Assessment card status | AG-3-36 rule 6: verdict and run date, with a pointer to AG-2-94 | AG-3-36 |
| AG02-D91 (30 Nov, batch 7 part 2; home AG-02, AG-2-94) | The person screen has eight function tabs; the Assessment tab is AG-03's shared component and the Overview Assessment card opens it | AG-3-36 rule 6: the pointer says the card opens the Assessment tab (one line; no rule change) | AG-3-36 |
| AG02-D93 (30 Nov, batch 7 part 2; home AG-02, AG-2-94; applied here 15 Dec) | Tabs follow the record's stage: a lead has no Assessment tab and offers "Engage and assess" as an action | AG-3-36 rule 6: the tab shows on a prospect and on a client, not on a lead | AG-3-36 |
| AG02-D40 (30 Nov; home AG-02, AG-2-72) | The prospect's Family block is filled from the questionnaire's family answers; staff may also add members by hand | AG-3-2 rule 5: a pointer only; the block and its rules are AG-02's | AG-3-2 |
| SA1B-D225 (13 Dec; home SA-01B BR-15; boundary D0) | One content pack with per-item versions; a check that compares rules compares only the item versions it used, never the whole pack version | "Rules changed since this check" compares the item versions the run used; a form or template publish never flags an assessment | AG-3-29 outcome, rule 1, fields 7, 11, 12; C7 test 3 |
| SA1B-D228 (13 Dec, evening; home SA-01B BR-15) | Government figures never appear on a case; they live in a reference and checker area inside ExpatReady, outside the case, built by extending the consultation checker | New Chapter 4: what the area shows ("Rules as at <date>" and the official link), that nothing is copied into a case, and that its screens are designed before build cards are written | Part A layout, A1, A5; Chapter 4 |
| AG17-D94 (13 Dec, late evening; home AG-17 AG-17-8, AG-17-10, AG-17-11) | The prevailing wage stays a staff-typed field with a red line on the LMIA file; the wage threshold that picks the stream leaves the file and shows only in the reference and checker area, "as at <date>" | Chapter 4 "What it shows" adds the LMIA wage threshold | Chapter 4 |
| AG17-D95 (the product owner, 13 Dec: "A: Steps + proof, no count"; 15 Dec: "Yes, all"; home AG-17 AG-17-22) | On an LMIA file the ads are steps with their dates and proof; the file checks nothing against ESDC's advertising rule | Chapter 4 shows how long ads must run, the window and the methods, by stream, "as at <date>" with ESDC's link | Chapter 4 |
| AG17-D96 (the product owner, 13 Dec: "A: Sort as above"; 15 Dec: "Yes, all"; home AG-17 BR-15, §3.1) | When the job offer must be dated, the 66% rule and the changes ESDC accepts on a positive LMIA are reference only; the file never checks them | Chapter 4 shows the three rules | Chapter 4 |
| SA11-D17 (the product owner, 13 Dec: "A: Draft + counsel once"; 15 Dec: "Yes, all"; home SA-11 §13 question 21) | Four legal texts are kept as drafts; counsel checks them once before launch. One is the starter of the disclaimer paragraph | The starter's text is in SA-05 A.13 row 1; the firm may edit it | AG-3-38 rule 3 |
| AG03-D13 (the product owner, 15 Dec: "Yes, all"; home here) | (1) A client's Assessment tab has no button; to assess again, staff start a new prospect. Narrows AG02-D91 (1). (2) "Rules changed since this check" shows each date when the rules changed on different days | Questions 7 and 9 of D3 are closed. On the client's tab that is built, staff can still pick a programme, capture answers and run an assessment (DEV-TASKS AF1) | AG-3-36 rule 6, test; AG-3-42 rule 1; AG-3-37 rule 1; AG-3-29 rule 1, test |
| AG07-D49 (13 Dec; home AG-07 AG-7-26) | No eligibility check and no score on a case; the qualifier stays at the consultation | The pointers to the withdrawn case score (SA-1B-204) are replaced: a case has no score; the qualifier is SA-1B-203 here | Part A build order; AG-3-37 non-goals; pointer after AG-3-37 |
| AG03-D1 (14 Nov) | No override of an outcome; the professional's view goes in the staff note | Override and review removed; staff note card added | AG-3-43; AG-3-10 rule 9; retired AG-3-33, AG-3-35 |
| AG03-D2 (14 Nov) | A rule change shows "Rules changed since this check (<date>). Re-run"; nothing else | Stale list and run diff removed | AG-3-29; retired AG-3-30 |
| AG03-D3 (14 Nov) | AG-03 holds the prospect questionnaire card; AG-02 keeps the buttons | New card | AG-3-42 |
| SA1B-D140 (5 Nov) | Engage and assess; one current run; no recommended badge; Share records Reviewed/Seen; "Answers changed" notice; outcome words | Run model, result screen, share, notice | AG-3-1, AG-3-10, AG-3-28, AG-3-38, AG-3-42; retired AG-3-34 |
| SA1B-D144(7) (7 Nov) | Engage and assess opens the questionnaire; Assess runs on save; no link sent | Engage and assess flow | AG-3-42 rule 7 |
| SA1B-D126 (4 Nov) | Firm's own disclaimer paragraph on the PDF; fixed product line on the staff screen | Disclaimer model | AG-3-10 rule 7; AG-3-38 rule 3 |
| SA1B-D108 (26 Oct) | No questionnaire link to leads; one click after vetting | Who gets the link | AG-3-42 rules 1, 8 |
| SA1B-D117 (26 Oct) | Real value, not nudging | No reminder, no alert on submit | AG-3-42 rules 8, 11; AG-3-29 |
| SA1B-D104(b) (25 Oct) | Result order; "close" dropped; top three levers | Three outcomes; order; levers | AG-3-10; AG-3-36; retired AG-3-14, AG-3-23 |
| SA1B-D87 (23 Oct) | Answers do not pre-fill the case; assessment kept in Prospects | Inputs and conversion | AG-3-2, AG-3-37 |
| AG03-D9 (16 Nov) | The 14 author defaults accepted; a submit shows "Questionnaire submitted → Assess" as AG-02's next step | Card defaults become rules | Cards marked *(AG03-D9)*; AG-3-42 rule 11; D4 |
| AG03-D8 (16 Nov) | Summary is a PDF by email, never a portal view; AG-03 fixes the PDF layout | Share channel and PDF layout | AG-3-38 rules 2, 4a |
| AG03-D7 (15 Nov) | The questionnaire's answers for the six carried personal details are the person's facts and carry to the case; never overwrite; officer confirms | The one exception to "answers stay in Prospects" | AG-3-2 rule 5 |
| AG03-D6 (15 Nov) | The prospect's questionnaire link lasts 14 days, fixed; stops on win or loss; resend gives a fresh period | Link life | AG-3-42 rules 3, 5, 5a; fields 7, 11 |
| AG03-D5 (15 Nov) | New automatic message "Your questionnaire" (SA-05 A.13 row 3) carries the link | Names the email Send questionnaire sends | AG-3-42 rule 2, field 12 |
| AG03-D4 (15 Nov) | The assessment is not a source for a new case's programme; amends SA1B-D116 (26 Oct), whose order becomes retainer, consultation, staff pick | The assessment feeds no case field | AG-3-37 rule 5 |
| SA1B-D74 (18 Oct) | Prospect questionnaire uses the case questionnaire's definitions | Shared renderer | AG-3-42 |
| SA1B-D62b (18 Oct) | One assessment per prospect | Keyed to the prospect | AG-3-1, AG-3-2 |
| SA1B-D61 (18 Oct) | Table-driven scoring engine; ranked results with reason; staff only | Engine is SA-01B's | Part A; AG-3-1 |
| AG02-D0 (S4), AG02-D2(6), AG02-D9(1), AG02-D9(3), AG02-D10(11) | Kept from v1.5 | Optional; no `prospect.converted`; firm services ignored; staff only; no lead score | AG-3-1, AG-3-10, AG-3-36, AG-3-37 |
| X-2 (18 Oct) | One person record per real person | Answers keyed to the prospect, which points at the person | AG-3-2 |
| SA-06 v3.0 closing decision (N9) | Keys are `view` and `run` | Canonical names used throughout | C4 |
| QD-1 (7 Nov) | The case drives collection; each fact is kept once, in its right place | Listed under Epics affected; nothing in this epic changes (checked 16 Nov). The prospect's answers stay in Prospects and the case asks fresh, except the six carried details, which are the person's facts and never overwritten | — |
| AG03-D8(3) (18 Nov knock-on; home AG-09, AG-9-76) | The assessment PDF is a document on the person with the context tag PROSPECT; nothing moves when the person becomes a client | AG-3-38 rule 2 and field 7 name the person and the tag, not "the prospect's file" | AG-3-38 rule 2 and field 7 |

## D2 ID map from v1.5

Every v1.5 ID keeps a home. "Pointer" means the rule now lives in another document.

| v1.5 ID | v1.5 subject | Now | Status |
|---|---|---|---|
| AG-3-1 | Immutable version-stamped snapshot | Card AG-3-1 (one run over every programme; current and earlier) | Changed |
| AG-3-2 | Inputs are the person's canonical answers, with write-back | Card AG-3-2 (the prospect's own answers; no write-back, SA1B-D87) | Changed |
| AG-3-3 | Pack-driven required inputs; gaps not zeros | Merged into AG-3-2 rule 2 and SA-1B-201 rules 3, 9 | Merged |
| AG-3-4 | Derived inputs (age, CLB, with spouse) | Pointer: SA-01B SA-1B-194 (age on a date), SA-1B-190 (reference tables) | Pointer |
| AG-3-5 | Engine brain is pack data | Pointer: SA-01B chapter 5; C1 BR-1 | Pointer |
| AG-3-6 | Active published pack version | Pointer: SA-01B chapter 8; AG-3-1 rule 7 | Pointer |
| AG-3-7 | Pack immutable once published | Pointer: SA-01B chapter 8, BR-14 | Pointer |
| AG-3-8 | Pack authoring is central | Pointer: SA-01B chapter 1 (authoring), chapter 10 (what firms may change) | Pointer |
| AG-3-9 | New country with no code change | Pointer: SA-01B BR-20 | Pointer |
| AG-3-10 | Four outcomes; firm services ignored | Card AG-3-10 (three outcomes, SA1B-D104(b)) | Changed |
| AG-3-11 | Gates separate from score | Pointer: SA-1B-196 (gates), SA-1B-197 (scoring) | Pointer |
| AG-3-12 | Missing input → possibly eligible | Merged into AG-3-10 rule 1 (Can't tell yet) | Merged |
| AG-3-13 | Failed gate → not eligible with reason | Merged into AG-3-10 rules 1, 3 | Merged |
| AG-3-14 | Fixed pass mark: likely / below cut-off | Retired: "close" and "below cut-off" dropped (SA1B-D104(b)) | Retired |
| AG-3-15 | Draw-ranking competitiveness band | Retired: no draw data (SA-1B-203 rule 8) | Retired |
| AG-3-16 | Ranking; recommended pathway | Merged into AG-3-10 rules 2, 8 (no recommended badge, SA1B-D140(c)) | Merged |
| AG-3-17 | Score from pack grids | Pointer: SA-1B-197 | Pointer |
| AG-3-18 | Shared CLB conversion; tables are pack data | Pointer: SA-1B-190 | Pointer |
| AG-3-19 | Canada calculators as rule sets | Pointer: SA-1B-200 (rebuild the practice engine's logic as pack content) | Pointer |
| AG-3-20 | Breakdown with every score | Merged into AG-3-10 rule 4 | Merged |
| AG-3-21 | Labelled breakdown | Merged into AG-3-10 rule 4 | Merged |
| AG-3-22 | Recommendations with point deltas | Merged into AG-3-10 rule 5 ("To change it", levers) | Merged |
| AG-3-23 | Decisive flag | Retired: top three levers instead (SA1B-D104(b)) | Retired |
| AG-3-24 | Recommendations framed as indicative | Merged into AG-3-10 rule 7 (fixed product line) | Merged |
| AG-3-25 | Provenance stamped at creation | Card AG-3-25 | Changed |
| AG-3-26 | Re-derive identical result | Merged into AG-3-25 rule 3 | Merged |
| AG-3-27 | Provenance travels with the result | Merged into AG-3-25 rule 4 | Merged |
| AG-3-28 | Explicit re-run with reason | Card AG-3-28 (Re-run and "Answers changed"; no reason prompt) | Changed |
| AG-3-29 | Stale flag and Manager list | Card AG-3-29 ("Rules changed since this check", AG03-D2) | Changed |
| AG-3-30 | Delta vs prior run | Retired (AG03-D2) | Retired |
| AG-3-31 | Pin a re-run to a version | Retired: a new run uses today's rules (SA1B-D62b; SA-01B Q8-4) | Retired |
| AG-3-32 | Non-dismissible disclaimer on every result | Merged into AG-3-10 rule 7 and AG-3-38 rule 3 (SA1B-D126) | Merged |
| AG-3-33 | Consultant override | Retired (AG03-D1) | Retired |
| AG-3-34 | Reviewed / approved mark | Retired: the Share click records it (SA1B-D140(d)) | Retired |
| AG-3-35 | Override and review audited | Retired (AG03-D1) | Retired |
| AG-3-36 | Verdict badge only, no lead score | Card AG-3-36 (roll-up rule added) | Changed |
| AG-3-37 | Carry-forward on `case.created` | Card AG-3-37 (locked; nothing copied, SA1B-D87) | Changed |
| AG-3-38 | Client-facing artifact | Card AG-3-38 (PDF on a person's click; Release 1) | Changed |
| AG-3-39 | Deterministic pure function | Merged into AG-3-1 rule 6 and AG-3-25 rule 3 | Merged |
| AG-3-40 | Paginated, firm-scoped lists | C5 AG-3-40 | Kept |
| AG-3-41 | Sensitive actions audited | C5 AG-3-41 | Changed |
| AG-3-42 | — | Card AG-3-42 (prospect questionnaire; AG03-D3) | New |
| AG-3-43 | — | Card AG-3-43 (staff note; AG03-D1) | New |

## D3 Open questions for the product owner

One open: question 6 (17 Nov). Questions 7 to 9 (15 Dec) were answered the same day (AG03-D13; AG02-D93 with AG03-D12). The five questions of the draft were answered on 15–16 Nov (AG03-D4 to AG03-D8) and are listed in D6.

1. ~~"The assessment's chosen programme"~~ **Answered 15 Nov — AG03-D4:** the assessment is not a source for the case's programme (option c). Applied in AG-3-37 rule 5.
2. ~~The email that carries the questionnaire link~~ **Answered 15 Nov — AG03-D5:** a new SA-05 A.13 row 3, "Your questionnaire" (option a). Applied in AG-3-42 rule 2 and field 12.
3. ~~How long the prospect's link lasts~~ **Answered 15 Nov — AG03-D6:** 14 days, fixed; stops on win or loss (option a). Applied in AG-3-42 rules 3, 5, 5a.
4. ~~Do block 0 answers update the person record?~~ **Answered 15 Nov — AG03-D7:** the six carried details carry as the person's facts (option a). Applied in AG-3-2 rule 5.
5. ~~Portal view of the summary~~ **Answered 16 Nov — AG03-D8:** PDF by email only; AG-03 fixes the PDF layout. Applied in AG-3-38 rules 2, 4a.
6. **Open — needs the product owner (17 Nov, AG10-D17(5); AG-10 Part D7 item 42): the assessment download link.** The "Your assessment is ready" email carries a no-login download link when the PDF is too large to attach (AG-3-38 rule 4). Not decided: how long the link works, what the expired page says, and who holds the token (the prospect, or the firm on the prospect's behalf). Decision AG10-D17(5) says only that AG-03 settles it. No default is proposed here because the research did not reach 90% confidence. Holds up: AG-3-38 rule 4b.
7. **Closed — AG03-D13 (1): (a). The buttons on a client's Assessment tab.** A client has the tab (AG02-D93), and AG-2-94 rule 21 gives it **Send questionnaire**. But the run is locked when the prospect becomes a client, with no Assess (AG-3-37 rule 1 and field 11), and AG-3-42 rule 1 names buttons for a prospect and a lead only. (a) No buttons on a client: the tab shows the locked run and the earlier ones. The buttons come with a new prospect for the same person (AG-3-37 field 12). (b) The same buttons as a prospect. Proposed: (a). AG-07 supports it: no sales-only controls show on a client (AG-7-77 rule 13). Holds up: AG-3-36 rule 6.
8. **Closed — AG02-D93 and AG03-D12 (2): (a). Does a lead show the verdict badge?** AG-2-94 rule 17 says the lead and prospect screens show it. But the badge sits in the Assessment tab and on the Assessment card (AG-2-94 rule 3e), a lead has neither since 30 Nov (AG02-D93), and a lead never has a run. (a) No badge on a lead. (b) "Not assessed" in a lead's header. Proposed: (a). Holds up: AG-3-36 rule 2.
9. **Closed — AG03-D13 (2): neither; the notice shows each date. The date in "Rules changed since this check (<date>)"** when two items the run used changed on different days. (a) The latest date: the rules a re-run would use have been complete since then. (b) The earliest: the result has been out of date since then. Proposed: (a). Holds up: AG-3-29 rule 1; SA-01B SA-1B-203 rule 13.

## D4 Author defaults — accepted 16 Nov (AG03-D9)

| Card | Default |
|---|---|
| AG-3-42 rule 9 | Disabled wording "Not sent to a person under 18" |
| AG-3-42 rule 10 | Thank-you wording; "Already submitted" on reopening a submitted link |
| AG-3-42 rule 11 | No staff alert on submit; **changed by AG03-D9 (3):** AG-02's next step shows "Questionnaire submitted → Assess" |
| AG-3-42 field 8 | Without the run key, a lead shows AG-02's plain "Engage" |
| AG-3-42, AG-3-38 field 12 | No email address → button disabled with "Add an email address first" |
| AG-3-42 field 12 | "Your questionnaire" switched off → Send questionnaire disabled with "Turned off in Automatic messages" |
| AG-3-42 field 7 | A fresh send ends the previous link (only the newest link works) |
| AG-3-43 rule 4 | A new run starts with an empty staff note |
| AG-3-28 field 7, field 12 | "Answers changed" is derived; a change and change back still shows it |
| AG-3-29 rule 4 | Both notices may show together |
| AG-3-36 field 7 | AG-02 may cache the badge for sorting |
| AG-3-38 rule 1 | Share works on the current run only |
| AG-3-37 field 11 | No Assess on a won prospect |
| A4 step 7 | AG03-D2's example says Client B was assessed 30 Oct; this version uses SA-1B-203's 24 Oct run so the example has one run date |

## D5 Knock-ons to other documents (not applied; each needs the product owner's go-ahead)

- **SA-01B v2.4.** SA-1B-201 field 3 "AG-02 holds Send questionnaire and Fill with the person" → pointer to AG-03 AG-3-42 (AG03-D3). SA-1B-203: add AG03-D1 (no override; staff note) and AG03-D2 (the rule-change notice, "rule in SA-1B-203"). SA-1B-201, -202, -203, -204 field 8 use the code names `create` and `read`; the canonical names are `run` and `view` (SA-06 v3.17:1102, :1104). SA-01B lines 6411–6413 cite SA-06 lines that no longer match. AG03-D4: remove source 3 ("the assessment's chosen programme") from SA-1B-73 rule 8 and SA-1B-202 rule 6; SA-01B lines 3148, 3156 and 3285 cite AG-3-37 as that source. AG03-D7: SA-1B-202 rule 9 adds the prospect questionnaire as a source of the six carried details ("Client (prospect questionnaire, <date>)").
- **SA-06 v3.17.** Retire `agent/assessment:override` (:1099), `:pin-version` (:1100), `:review` (:1101), `:view-stale` (:1105) and their group entries (groups 5 and 23). The "code status" column for `run` and `view` says "rename in code"; the code already uses `run` and `view` (`pack-assessment.controller.ts:123, :150`).
- **AG-02 v2.7.** AG-2-5 rule 9 and AG-2-56 rule 7 still describe pack lead questions and a questionnaire link in the thanks email, which SA1B-D108 (26 Oct) withdrew. AG-2-37 rule 10 still says "only if the pre-retainer questionnaire ships": it ships (AG03-D3). AG-2-37 gains a next step "Questionnaire submitted → Assess" while the prospect has a submitted questionnaire and no run (AG03-D9 (3)). AG-2-94 rule 17 badge values → Qualifies · Can't tell yet · Does not qualify · Not assessed. AG-2-36 reads the assessment "by person" → by prospect (SA1B-D62b); it cites AG-03 v1.4. The AG-03 row of AG-02's dependency table (line 6328) closes items 1, 4–8. AG-2-73 rule 7 ("read by the assessment, the questionnaire and the forms without re-entry") → only the six carried details carry, from the prospect questionnaire too (AG03-D7); everything else stays in Prospects (SA1B-D87).
- **CP-01 v0.13.** CP-1-110 still gives no period for the client questionnaire link. AG03-D6 covers only the prospect's link; the client link's period is a separate question for the product owner.
- **AG-04 v2.1.** Lines 1757 and 2017 read "AG-03's current assessment for the person" → for the prospect.
- **SA-01 (latest).** SA1-X4 and lines 136, 341, 1055: "Newer rules available" with adoption for assessments → superseded by AG03-D2 and SA-01B Q8-4.
- **SA-05 v3.11.** A.13: new row 3 "Your questionnaire" (AG03-D5: Auto, class 1, Prospect, Must, S, Enquiries; no reminder row); add it to the SA-05 decisions table and to the Automatic messages page seed (SA-5-110 journey-stage tags). Row 1 "likely programs … recommendations" → the three outcome words and "To change it"; remove "portal view" and point to AG-3-38 rule 2 for the layout (AG03-D8).
- **Build plan v1.2.** Say which package builds the questionnaire renderer that AG-03 (Stage 2) and CP-01 (J6) share.
- **DEV-TASKS (code).** Add `prospectId` to `PackAssessment` and `AnswerSnapshot`; one run over every programme; remove the adoption prompt (`pack-assessment-input.service.ts:555-572`); remove the mock governance dialogs; add `agent/assessment:share` and the PDF.
- **Product Guide.** `placement.json`: new rows AG-3-42, AG-3-43; retired and pointer statuses per D2. `pending-rulings.json`: AG03-D1, D2, D3 clear for AG-03 once this version is the file of record.

## D6 Closed questions from v1.5 §13

| v1.5 item | Closed by |
|---|---|
| AG02-P11 (re-run automatic or explicit) and item 10 (auto-assess trigger) | SA1B-D140(e); AG-3-28 |
| AG02-P14 and item 6 (mandatory lead-form fields) | Moot: the lead form holds only the firm's fields (SA1B-D108; rulings queue item 4) |
| AG02-P77 (keyed on person or prospect) | SA1B-D62b: keyed to the prospect (SA-1B-203 field 7) |
| AG02-P78 and item 9 (client share; mandatory review) | SA1B-D126, SA1B-D140(d); AG-3-38 |
| AG02-P79 (badge roll-up) | SA1B-D104(b); AG-3-36 |
| Item 8 (firm-level pack override) | SA-01B chapter 10 (what firms may change) |
| Item 11 (draw cut-off source) | No draw data (SA-1B-203 rule 8) |
| Item 12 (entitlement tiers) | No assessment entitlement (SA-03 v2.30); C4 |
| Items 1–5, 7 (immigration values) | Pack content, authored and confirmed under SA-01B (levers: SA-1B-203 rule 5) |
| Draft D3 question 1 (the assessment's chosen programme) | AG03-D4 (15 Nov) |
| Draft D3 question 2 (the questionnaire email) | AG03-D5 (15 Nov) |
| Draft D3 question 3 (link life) | AG03-D6 (15 Nov) |
| Draft D3 question 4 (answers and the person record) | AG03-D7 (15 Nov) |
| Draft D3 question 5 (portal view of the summary) | AG03-D8 (16 Nov) |

## D7 History

| Version | Date | Change | Decisions |
|---|---|---|---|
| 2.7 | 2026-12-15 | **The small points, answered as one list and applied (the product owner, 15 Dec: "Yes, all"); edited in place.** *AG03-D13:* AG-3-36 rule 6 and a test, AG-3-42 rule 1, AG-3-37 rule 1 (a client's tab has no button); AG-3-29 rule 1 and a test (the notice shows each date). AG-3-36 rule 2 and a test: a lead shows no badge, as AG02-D93 and AG03-D12 (2) already said. D3 questions 7, 8 and 9 closed; one row in D1; C6 names the built buttons that go; headings, status line. | AG03-D13, AG02-D93, AG03-D12 |
| 2.7 | 2026-12-15 | **The owner's answers of 13 December recorded as rulings (the product owner, 15 Dec: "Yes, all"); edited in place.** Chapter 4 (reference and checker area): the LMIA advertising rule (AG17-D95), when the job offer must be dated, the 66% rule and the changes ESDC accepts (AG17-D96) join what it shows. AG-3-38 rule 3: the disclaimer's starter text is in SA-05 A.13 row 1 (SA11-D17). Three rows added to D1. No card added. | AG17-D95, AG17-D96, SA11-D17 |
| 2.7 | 2026-12-15 | **Engine audit, the approved fix list applied (the product owner, 15 Dec: "A, all 194"; list: `studio-and-forms/ENGINE-FIX-LIST_2026-12-14.md`, R13-3, R13-4, R13-5); targeted edit; v2.6 moved to `_archive/`. No new rule.** (1) R13-3: AG-3-36 rule 6, the Assessment tab shows on a prospect and on a client; a lead has none and offers **Engage and assess** (AG02-D93, decided 30 Nov and not applied here then); one row added to D1. (2) R13-4: AG-3-29 field 7 no longer fixes which stored list is read; how the list is worked out is the backend lead's choice, as DEV-TASKS AC39 (a) says. (3) R13-5: the file cited two backend commits. Every code reference was read again at backend `249414f66` and frontend `4d211f37`, and the moved lines were corrected (Part A, AG-3-1, AG-3-2, AG-3-10, AG-3-25, AG-3-29, AG-3-42, C3, C4, C6). Reading them again showed two rows of C6, and the same words in AG-3-10 and AG-3-42 field 2, out of date: a client's **Pack work** tab runs one programme for real, **Engage and assess** engages the lead for real, and the prospect's Assessment panel is a preview. (4) **After a second reading, the same day:** AG-3-29 field 7 was wrong on the code (neither stored list is the list of rule 1) and rule 1 now says what "used" means; AG-3-36 rules 2 and 6; three questions written down as open (D3, 7 to 9); four out-of-date pointers and one C6 row. (5) **After a last check, the same day:** AG-3-29 rule 1: scoring definitions read named conditions too, and a number or condition put right is a rule change, not a correction; D3 question 7 names what AG-07 says. **Added / changed / withdrawn requirement IDs:** changed AG-3-29, AG-3-36 (wording); none added or withdrawn. | AG02-D93 · SA1B-D225 · BUILD-60 |
| 2.6 | 2026-12-13 | **13 Dec (late evening): AG17-D94, prevailing wage kept as a staff field with a red line; wage threshold moved to the checker area (the product owner: "Keep field + red line"; "Move to checker"; home AG-17); edited in place.** Chapter 4 "What it shows" adds the LMIA wage threshold that picks the high-wage or low-wage stream, "Rules as at <date>"; the LMIA file shows only the stream. Chapter 4 decision line; status line; one row added to D1. No card added or changed. | AG17-D94 |
| 2.6 | 2026-12-13 | **13 Dec (evening): SA1B-D228, government figures off the case; edited in place.** New Chapter 4 "Reference and checker area (SA1B-D228)": one area inside ExpatReady, outside any case, extending the consultation checker; it shows funds tables, points grids, the LMIA refusal list and cap rules, and eligibility thresholds with "Rules as at <date>" and the official link; nothing is copied into a case; screens designed with the product owner before build cards. Part A layout table, A1 item 2 and A5 step 8 point to it. One row added to D1. No card added or changed. | SA1B-D228 |
| 2.6 | 2026-12-13 | **SA1B-D225 applied (the product owner, 13 Dec: "C: One pack, rule + label"; boundary D0); v2.5 moved to `_archive/`.** AG-3-29 header, outcome, rule 1, fields 7, 11, 12: the notice compares the item versions the run used (stored on the run's pin, `client-spine.prisma:600`), never the whole pack version; a form publish never flags an assessment. C7 test 3. AG07-D49 applied to three stale pointers (Part A build order; AG-3-37 non-goals; the pointer after AG-3-37): a case has no score; SA-1B-204 is withdrawn. Two rows added to D1. | SA1B-D225, AG07-D49 |
| 2.5 | 2026-12-05 | **Applied from BUILD-VS-ADOPT v0.4 and FIELD-STANDARD v0.4 (the product owner's rulings of 2026-12-05); targeted edit only; old version moved to `_archive/`.** One sentence added to "Single home" and to the Prospect questionnaire term: firm custom fields never appear in the prospect questionnaire and never feed a verdict (CL-A03-1). No rule changes. Added / changed / withdrawn requirement IDs: none. | FS-C8 |
| 2.4 | 2026-11-30 | **AG02-D39 and AG02-D40 applied (the product owner, 30 Nov); two pointers, no rule change; v2.3 moved to `_archive/`.** AG-3-36 rule 6: AG-03 supplies the read-only Assessment card status on the prospect screen (verdict and run date); AG-2-94 holds the card. AG-3-2 rule 5 (carried details; this row said AG-3-42): the questionnaire's family answers fill the prospect's Family block (AG-2-72). **Added / changed / withdrawn requirement IDs:** changed AG-3-36 and AG-3-2 (wording). Batch 7 part 2 (30 Nov), in place: AG02-D91 (AG-3-36 rule 6: the Assessment card opens the person screen's Assessment tab, this module's shared component; no rule change). | AG02-D39 · AG02-D40 · AG02-D91 |
| 2.3 | 2026-11-25 | CP-01 v1.0 card IDs (25 Nov); no rule change. AG-3-42's reference "CP-01 §3.6" is replaced by the cards CP-1-103 (carrying CP-1-45) and CP-1-46 (carrying CP-1-109). v2.2 moved to `_archive/`. | — |
| 2.2 | 2026-11-18 | AG-09 knock-on (the product owner, 17–18 Nov). AG-3-38 rule 2 and field 7: the assessment PDF is filed on the person with the PROSPECT context tag (AG-9-76), not "on the prospect's file". v2.1 moved to `_archive/`. No other rule changed. | AG03-D8(3) |
| 2.1 | 2026-11-17 | AG-10 v2.1 knock-ons. The prospect's questionnaire link is named as a no-login door of AG-10-85 (AG-3-42 rule 5b). The assessment download link is named as a no-login door too; no portal status stops it; its lifetime, expired page and token holder are a new open question (AG-3-38 rule 4b; D3 question 6). Two rows added to D1. No requirement ID changed or added. | AG10-D17(5), AG10-D19 (item 41) |
| 2.0 | 2026-11-16 | Approved by the product owner and published; DRAFT label removed; v1.5 archived. In place, later 16 Nov: decision citations audit — 1 row added (0 A, 0 B, 1 D: QD-1); 0 changes applied. In place, later 16 Nov: the open-questions pointer now names `OPEN-QUESTIONS_2026-11-16.md`. | — |
| 2.0 DRAFT (later) | 2026-11-15 | AG03-D4 applied: the assessment feeds no case field (AG-3-37 rule 5); D3 question 1 closed. AG03-D5 applied: "Your questionnaire" email (AG-3-42 rule 2, field 12); D3 question 2 closed. AG03-D6 applied: 14-day link, stops on win or loss (AG-3-42 rules 3, 5, 5a); D3 question 3 closed. AG03-D7 applied: six carried details (AG-3-2 rule 5); D3 question 4 closed. AG03-D8 (16 Nov) applied: PDF by email only and the PDF layout (AG-3-38 rules 2, 4a); D3 question 5 closed — all D3 questions answered. AG03-D9 (16 Nov): the author defaults accepted; AG-3-42 rule 11 changed. | AG03-D4 – AG03-D9 |
| 2.0 DRAFT | 2026-11-15 | Rewritten to SA-1B-203 and the existing decisions in X-1 form. New cards AG-3-42, AG-3-43. 10 IDs changed, 1 kept, 12 merged into other AG-03 cards, 10 moved to SA-01B as pointers, 8 retired (D2). Draft for review; not a build source. | AG03-D1, AG03-D2, AG03-D3, SA1B-D140, SA1B-D144(7), SA1B-D126, SA1B-D108, SA1B-D104(b), SA1B-D87 |
| 1.5 | 2026-10-21 | AG-02 review decisions applied | AG02-D0 (S4), AG02-D2(6), AG02-D9(1), AG02-D9(3), AG02-D10(11) |
| 1.4 | 2026-10-07 / 18 Oct | One assessment key family; X-2 wording | SA-06 v3.0 closing decisions (N9); X-2 |
| 1.3 | 2026-10-07 | Key rename `agent/prospect:view.own` | SA6-D10 |
| 1.2 | 2026-10-05 | No masking or reveal | AG7-D10 |
| 1.1 | 2026-08-28 | Baseline | — |
