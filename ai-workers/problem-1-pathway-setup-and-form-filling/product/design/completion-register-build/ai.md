## 7. AI workers (guardrailed automation)

**Positioning, in the founder's words (10 Dec, via Desk 22):** "a software which is used by humans, so it works as a guardrail for AI; on top of it we automate a lot using AI, in a guardrailed manner". The founder says the AI-worker material is about 10% final and will add their own thoughts. Row AI-POSITION writes this into PRODUCT.md.

**The rules already decided** (ai-workers/decisions.md AIW-D11, D13, D25, D40, D41, D84, D91; DECISIONS P-121, P-133, P-175, P-179, P-242, P-960 (2), P-967):
* AI only proposes. A named person accepts, edits or rejects every proposal, and the record shows who decided.
* Every proposal gets two AI rounds (a draft and an independent checker) plus a rules check.
* The platform does every step that must always come out the same. AI is used only for reading, language and judgement.
* AI never decides eligibility on its own and never puts eligibility content in a message to a lead.
* Live AI is off by default. A cost limit stops a run before it spends and asks for Continue or Cancel.
* Real client documents wait for the data-region decision (AI-Q2). Until then only Sample documents are used.
* AI workers act for a named person, with part of that person's permissions, and everything they do is logged.

**What exists and works today** (qa verdicts on main; counted on their own rows in the studio and Release 1 tracks, so they are not repeated here):
* Field mapping: C3.1 with To review (C3.2, C11.14).
* Setup drafting: C3.4, C2.6, C4.11 and C4.7 (PQR picks).
* Client wording: C4.3.
* Form finder: C11.2, C11.15.
* New-edition impact: C9.1.
* Document reading with Confirm & use: C6.5. Its declared-versus-read part, C6.6, is Partial.
* Independent form review before "ready to file": C7.5.
* Run controls and cost limit: C11.8, C3.3.
* R1.99 "AI on top of the guardrails" is Works, proved with live AI off at US$0.

**Planned, not built:** 8 AI workers from the 15 "Replaced by AI" requirement ids, plus the automation engine (AG-11) and the AI Writer group. These are rows AIW-*. P-967 places all of them after Release 1. The AI-worker catalogue (7 personas, 28 workers, AIW-D32) left the tree in the P-676 clean-up, so row AI-REG restores one short register.

**Five questions for the founder** (each with a recommendation; each is a Founder-step row):

| # | Question | Recommendation | Why |
|---|---|---|---|
| Q1 (AI-Q1) | When does the AI-worker layer ship, and what does the investor demo show of it? | Demo the guardrail live with the three built assists (row AI-DEMO). Show the AI workers as a dated plan, never as working screens. Date the first worker for just after 28 Feb. | Three records disagree (the Charter, AIW-D14 and P-967). Investors will check that what is shown works. |
| Q2 (AI-Q2) | Where may client data go to a model: Canada only, or Canada or the US? | Canada only for client documents at launch. US routes only for public forms (as AIW-D260). | It unblocks launch condition C26 and keeps the prototype's rule. Unconfirmed: no counsel. |
| Q3 (AI-Q3) | Which model is the launch model for document reading and form review? | Pick one now and freeze an evaluation set as a release check (row AI-EVAL). | R1.99 says a model change means proving C6.5 and C7.5 again. |
| Q4 (AI-Q4) | In production, who turns live AI on, and what is the monthly cap per firm? | Make it a per-firm switch, off by default, that the Owner turns on (row AI-SWITCH), with a monthly cap per firm. Align the docs' US$100 with the code's US$120 (row AI-CAP-DOCS). | It is auditable and the firm opts in. Today the docs and the code disagree. |
| Q5 (AI-Q5) | Which AI worker comes first after Release 1? | The letter reader (row AIW-LETTER). It sorts government mail to the right case as a proposal, and a person confirms it. | It covers the most requirement ids (7). It reuses the proven document-reading pattern (C6.5) and an existing review screen. |

**One question about focus, outside the AI part (E1):** the founder asked to keep only essential requirements. This register proposes a split in its "Essential" column (§2). It keeps the 110 capabilities, the investor demo, production, the AI track, the founder-scoped rows (P-954, P-955, P-956) and every cut-list row that serves a golden journey. Recommendation: accept that split at the Mon 14 Dec re-forecast, and move the rest to after the demo. Why: it focuses lane time where the demo and launch need it, and nothing leaves the register.
