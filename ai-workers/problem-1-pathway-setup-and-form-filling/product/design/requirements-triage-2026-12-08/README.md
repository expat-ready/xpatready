# Requirements triage, 8 Dec 2026: every team requirement id against the 28 Feb 2027 launch

Asked by the founder after the 8 Dec missed-work audit (`design/missed-work-audit-2026-12-08.md` §2 D: only about 24% of team requirement ids were cited by any R1 row). Every requirement id is placed in one of four bins: **Must for launch**, **Later** (with a target release), **Replaced by AI** (naming the AI feature), or **Won't** (with a one-line reason). File: `triage.csv` (2,563 rows; columns `id, module, title, bin, target, ai_feature, built?, evidence, reason`).

## 1. Source and date
- **Fresh Google Drive read, 8 Dec 2026 07:19 IST:** snapshot `drive-snapshot-2026-12-08-0719` (59 files, manifest with Drive ID, modified time, version, bytes, SHA-256), name-free copy `domain/requirements-2026-12-08/` (this PR). The 2 Nov copy was not used.
- All three requirement master folders were re-created on Drive on 19 Nov (new IDs). The client portal now has its own folder (CP-01 v0.16, new). The newest module file is dated 19 Nov. The only later change is Program Charter V2 (7 Dec).
- The techno-functional documents (RFP, ADR, Doc 1–4, the team's decisions log) are **in the Drive trash**. They are not carried, and their last copies are in the 2 Nov snapshot.
- **2,563 ids:** AG modules 1,507 (including the 51 ids of the retired AG-8), SA modules 934, CP-1 122. `tools/trace-requirements.py` counts 2,390 because it does not read CP ids or the retired AG-8 file.

## 2. Method
1. **Ids and titles:** taken by the trace tool's own parser (`parse_module`) from the name-free copy, plus CP-01 and the AG-8 retired file.
2. **`built?`:**
   - **Yes:** a finished R1 row (BACKLOG or `history/BACKLOG-done-*`) cites the id, or a CAPABILITIES row at Works names it.
   - **Partial:** only an open row cites it.
   - **No:** nothing cites it.
   - `evidence` names the rows and capabilities behind each value.
   - **This is a lower bound.** Our app does more than its rows cite by id. For example, AG-7-22 form filling is C7.1 Works and SA-1B-212 later-stage start is C6.17 Works; both were corrected by hand. Treat "No" as "no row or capability cites it", not as "no code".
3. **Bins:** decided by Opus 5.5 in 9 module groups against one written rubric.
   - The rubric holds the launch objective, the 9 golden journeys and the rulings below.
   - Judged by the share of a Canadian immigration firm's cases and by what a paying firm asks for first.
   - The session that wrote this report then merged the groups, checked the counts, corrected the two built values above and chose the top 20.
   - The 117 CP-1 Must rows were binned as a block on the Charter's "client portal in R1" (CP-1-10, -72, -84, -85, -87 went to Later). They were not judged one by one.
   - The session ran at medium effort, not the high effort the hand-over asked for (P-788 exception not available).
4. **Rulings applied, never overridden:** Program Charter V2 (Not in R1: AI-assisted features, the AG-11 engine and its Doers, advanced engagement scoring, government form auto-fill, Quebec programs, SMS and WhatsApp, single sign-on, credit notes), P-954 (AG-17 and CP-9 in R1, with the named extras), P-955 (AG-7-109 in R1), P-956 and P-952 (several applications per case, same basket), P-958 (28 Feb fixed), P-566 (self-serve sign-up), P-567 (two-step sign-in for all), P-568 (Quebec later) and P-925 (AG-11 escalation). No immigration fact is asserted in this triage; reasons are product judgements.

## 3. Totals
| Bin | Ids | Share |
|---|---|---|
| Must | 1,668 | 65% |
| of which no row or capability cites it | 1,106 | |
| Later | 422 (R2 392, R3+ 30) | 16% |
| Replaced by AI | 15 | 1% |
| Won't | 458 | 18% |

**Per module**

| Module | Ids | Must | Must not cited | Later | Replaced by AI | Won't |
|---|---|---|---|---|---|---|
| AG-1 | 79 | 63 | 36 | 9 | 0 | 7 |
| AG-2 | 114 | 46 | 13 | 27 | 1 | 40 |
| AG-3 | 43 | 10 | 1 | 3 | 0 | 30 |
| AG-4 | 67 | 57 | 18 | 9 | 0 | 1 |
| AG-5 | 69 | 60 | 33 | 3 | 0 | 6 |
| AG-6 | 84 | 60 | 23 | 13 | 1 | 10 |
| AG-7 | 127 | 107 | 97 | 13 | 0 | 7 |
| AG-8 (retired) | 51 | 0 | 0 | 0 | 0 | 51 |
| AG-9 | 77 | 44 | 44 | 23 | 1 | 9 |
| AG-10 | 90 | 50 | 25 | 29 | 2 | 9 |
| AG-11 | 128 | 37 | 35 | 73 | 3 | 15 |
| AG-12 | 129 | 43 | 35 | 29 | 0 | 57 |
| AG-13 | 49 | 30 | 12 | 17 | 1 | 1 |
| AG-14 | 39 | 20 | 19 | 18 | 0 | 1 |
| AG-15 | 59 | 53 | 34 | 5 | 0 | 1 |
| AG-16 | 78 | 38 | 17 | 15 | 0 | 25 |
| AG-17 | 96 | 91 | 34 | 1 | 0 | 4 |
| AG-18 | 103 | 90 | 50 | 11 | 0 | 2 |
| AG-19 | 20 | 0 | 0 | 4 | 0 | 16 |
| AG-20 | 5 | 5 | 5 | 0 | 0 | 0 |
| SA-1 | 76 | 27 | 26 | 8 | 2 | 39 |
| SA-1B | 224 | 135 | 114 | 36 | 0 | 53 |
| SA-2 | 48 | 40 | 13 | 3 | 0 | 5 |
| SA-3 | 70 | 54 | 46 | 4 | 0 | 12 |
| SA-4 | 91 | 78 | 50 | 10 | 0 | 3 |
| SA-5 | 104 | 84 | 70 | 8 | 2 | 10 |
| SA-6 | 57 | 47 | 34 | 7 | 0 | 3 |
| SA-7 | 50 | 36 | 22 | 10 | 0 | 4 |
| SA-8 | 76 | 55 | 46 | 8 | 0 | 13 |
| SA-9 | 33 | 13 | 0 | 6 | 0 | 14 |
| SA-10 | 30 | 20 | 20 | 6 | 2 | 2 |
| SA-11 | 41 | 34 | 4 | 3 | 0 | 4 |
| SA-12 | 34 | 24 | 14 | 6 | 0 | 4 |
| CP-1 | 122 | 117 | 116 | 5 | 0 | 0 |
| **All** | **2,563** | **1,668** | **1,106** | **422** | **15** | **458** |

**What the numbers say:**
- **The Must list is far larger than the R1 rows cover.** The team wrote most of its modules as Release 1, and the Charter and P-954 to P-956 put the heavy parts in (LMIA, the client portal, AG-7-109, several applications per case). 1,106 Must ids have no row or capability citing them. Even allowing for the lower-bound effect in §2 step 2, this is more than fits by 28 Feb at the current pace. Under P-958 the Lead should size it against the forecast and bring the founder a cut list early, not at the 7 Feb deadline.
- **Most Won't ids are not cuts of real features.** Of the 458, 51 are the retired AG-8, and most of the rest are ids the team itself withdrew or merged, or pointer and index rows that only point at another id (SA-1-8..43, much of SA-1B and AG-12). The real cuts are AG-19 PDF Studio (16 ids; Adobe covers it, and Combine/Compress for upload limits stay Later R2), the WhatsApp parts of AG-16, and over-specified settings.
- **Replaced by AI is small (15 ids) and all of it is after launch** (R2/R3+), because the Charter keeps AI out of R1. The features named:
  - **AI letter reader** (classifies government mail and drafts the client note; 7 ids, replacing the hand-curated letter-pattern queue): AG-9-60, AG-10-71, AG-10-74, SA-1-71, SA-1-72, SA-5-111, SA-5-114
  - **AI payment-notice reader:** AG-6-50
  - **AI next-step suggester:** AG-2-37
  - **AI rule writer** (replaces the AG-11 visual builder, trigger list and rule preview): AG-11-9, -12, -23
  - **AI case planner:** AG-13-4
  - **AI ticket triage and reply drafting:** SA-10-6, -10

## 4. Top 20 Musts not built (ranked by what blocks a paying firm's first case or money)
1. **Self-serve sign-up and checkout creating the Stripe subscription** (SA-4-4 reworked under P-566, SA-4-6, SA-4-2): without it no firm can be sold.
2. **Failed payment → 14-day timeline → payment hold, and a legal tax invoice** (SA-2-8a, SA-4-23, SA-4-60, SA-4-61): golden journey 2.
3. **A firm connects its own payment account; client payments never go through the platform** (AG-1-71, SA-8-64, SA-8-67): the firm cannot get paid otherwise.
4. **Clients pay online by card from the email or the portal** (AG-6-14..17, CP-1-60): the bill-and-collect step.
5. **Invite a client to the portal, and client sign-in working outside a local copy** (AG-15-1; the audit's R1.62 cloud client pool): every portal journey starts here.
6. **Ask the client for documents, and the client uploads them in the portal or through a no-login link** (AG-9-6, AG-9-7, CP-1-37).
7. **Uploads virus-scanned and quarantined, ZIPs unpacked and scanned** (SA-8-36, SA-8-49): security floor for client files.
8. **Fill and correct the real IRCC form in the browser, then approve and download** (AG-7-109, P-955): no row yet. AG-7-22 filling itself is C7.1 Works for our writer, proven on one form.
9. **Record the submission and the decision** (AG-7-31, AG-7-33): "filed case, tracked" is the launch objective.
10. **Government deadline reminders, always on, with escalation and tasks from dated case items** (AG-11-47, -48, -50, AG-11-19, -49 under P-925, AG-13-65): a missed deadline is the biggest risk to a firm. Build them as fixed rules, not on the deferred AG-11 engine.
11. **Connect the firm's mailboxes, and the inbox with its filing order** (AG-16-12, AG-10-14, AG-10-10): firms email clients from day one.
12. **Google verification with the yearly security assessment, and Microsoft publisher verification** (SA-8-68, SA-8-70): outside lead times of weeks. Start now or mailbox connection misses launch.
13. **Import the firm's existing clients, open cases and opening balances** (AG-18-85, AG-18-23, AG-18-99, AG-6-79, AG-7-63): a firm's first ask. Today import covers contacts only.
14. **The prospect questionnaire screens: send, fill with the person, assess** (AG-3-42): only the back end exists.
15. **E-signature audit trail and completion certificate** (AG-5-29, AG-5-30): the legal evidence for every retainer.
16. **Trust "To move" list, monthly check and close-out** (AG-6-73, -74, -78): regulated money.
17. **Two-step sign-in for every staff member, firm-side and ours, with a colleague reset** (SA-7-7, SA-7-8, AG-1-78; P-567).
18. **Corporate and LMIA data isolated per firm at the database, and the "After approval" block** (AG-17-61, AG-17-62..68 under P-954).
19. **The resolver: which questions, documents, forms and steps each person gets on each filing** (SA-1B-215), with several applications per case (P-956).
20. **Privacy duties: export one person's data on request; client data stored in Canada with the region of each AI step logged** (AG-2-93, SA-1B-268).

**Next in line:**
- support sessions with step-up, banner and time limit (SA-2-16..18)
- core lifecycle and retainer templates (AG-12-38, -39, -64, -96, -129)
- payment reminders and receipts (AG-12-115, -127)
- double-booking re-check (AG-4-25, -27)
- combination rows with named line sets (SA-1B-55, -210)

## 5. Conflicts for the founder (flagged, not settled; `reason` starts "CONFLICT:" on 58 rows)
1. **WhatsApp** (21 ids, e.g. SA-8-16, SA-8-72, AG-10-17, AG-11-103..105, SA-5-7): the team's documents put WhatsApp in Release 1 (built, switched off); Charter V2 excludes SMS and WhatsApp. Binned Later R2, with the WhatsApp parts of shared lists off (SA-5-5, SA-5-7, SA-8-57, SA-11-29 stay Must for their email and consent parts).
2. **AI Doers and the AG-11 engine** (23 ids, e.g. AG-11-1..5, AG-11-66..69, AG-10-15, AG-9-52, SA-1B-34): the team keeps a minimal engine, recipes and the AI Doers in Release 1 (built, switched off); the Charter defers them. Binned Later R2.
   - **Exception:** the document-received acknowledgement and missing-document chase (AG-11-22) stay Must as fixed messages.
   - **Founder question:** our app already uses AI internally (field mapping with human review, C3.1; document reading, C6.5; independent form review, C7.5). Does "AI not in R1" cover these internal assists?
3. **Government form auto-fill vs P-955** (AG-7-109 Must; SA-1B-175 Chrome extension "Fill this screen" Later): the Charter's earlier exclusion of auto-fill vs the founder's 8 Dec ruling for in-browser editing. The newer ruling is applied to AG-7-109 only.
4. **Credit notes** (AG-6-48, SA-4-62, both built): the Charter lists credit notes as not in R1. The team issues one on refund and cancel (MS-D11). Binned Must with the built behaviour kept; part credit notes deferred. Please confirm.
5. **French at launch:** Charter V2 says English and French at launch, and all 9 golden journeys run "in EN and FR". The team's documents say Release 1 is English-first (AG16-88), and P-568 keeps Quebec later. The rows are binned to the ruling where one exists. **The founder should say whether French screens and templates are a launch Must.** No row tracks it today.
6. **Self-serve sign-up** (SA-4-4, SA-2-22, SA-2-2a, AG-1-5): the team's private single-use link vs P-566. Binned Must, reworked to P-566.
7. **Two-step sign-in** (AG-1-40, AG-16-24): the team's optional, default-off setting vs P-567 (required). Binned Must to P-567.
8. **Corporate dashboard and quick LMIA check** (AG-17-56, AG-14-34, SA-1B-205): the team says Release 2; P-954 names them in R1. Binned Must.
9. **Accessibility level** (CP-1-88): the team says WCAG 2.1 AA; the Charter says 2.2 AA. Binned Must at 2.2 AA.
10. **Launch date:** Charter V2 still says market launch 12 Mar 2027 (production 4 Mar); P-958 fixes 28 Feb 2027. This triage uses 28 Feb.

## 6. How to use and refresh
- The bins are a recommendation. A Lead turns Must ids into rows (`Source: <id>@<hash>` via `tools/trace-requirements.py --cite`). Nothing here changes BACKLOG.md.
- Next Drive refresh: run the same steps. The extraction scripts are described in §2 and were run read-only against `domain/requirements-2026-12-08/`.
- Snapshot location and new Drive folder IDs: the session notes `requirements-triage-snapshot-notes.md` in the Founder desk 7 notes folder. The snapshot sits in the triage worktree's `sources/` because this session could not write to the main copy's `sources/`; a Lead copies it there.
