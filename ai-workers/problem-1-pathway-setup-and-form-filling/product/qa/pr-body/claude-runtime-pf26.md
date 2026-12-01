**What and why.** R1.34 (one person's data as an export, logged), PF-26 part 3b-1 of the shape on main (`product/screens/PF-26/shape.md`, part 3b). It adds the platform's messages sections to one person's export and registers the module `platform.messages`, in place of part 2's stand-in. That is one of the six modules the export waits for (`REQUIRED_MODULES`), so the routes still answer 503 "Not available yet" until `front-office.services` (3b-2) and `case-side` and `client-money` (part 4) register.

**Which parts are already on main** (main 1bf66ab66, compared with BACKLOG PF-26, PF-26s, CS-X1 and the shape's part table):
| Part | On main? |
|---|---|
| PF-26 part 1: port, registry, JSON package (`ports/person-export.ts`, contract) | yes (df8fe5299) |
| PF-26 part 1b / shape part 5: the PDF beside the JSON (`DocumentRenderPort`) | **no** |
| PF-26 part 2: request, build job, requester-only download, expiry, audit, refusals, migration `20261201014200_platform__pf26_person_export` | yes (aff964c56 … 802a27405) |
| part 3a: `front-office.sales` (leads, prospects, moves, calls, notes, flags, company links, tasks) | yes (#4525) |
| erasure follow-ups (#3733 rounds 6-7) | yes (#4534) |
| **part 3b: `platform.messages`** | **this PR (3b-1)** |
| part 3b: `front-office.services` (bookings, retainers, signing, conflict and identity checks) and the completeness test (AG-2-93 rule 9) | no (3b-2, 3b-3 below) |
| part 4 / CS-X1 parts 1-3: `case-side`, `client-money` | no |
| part 6 / PF-26s: the screen action and j_34 | no |

FO-9b (merged records) **is on main**: `fo_person.merged_into_id`, `fo_dup_merge`; the lineage (`s.records`) is used here, so nothing waits on it.

**What the export now holds for a person** (the person and every record merged into them; complete and unmasked, AG-2-93 rules 3-5):
* **Consents** (AG-2-83 rule 3, SA-11-29): every consent, live or withdrawn, with its evidence and the exact words agreed to (wording text, version, hash).
* **Consent withdrawals** (AG-10-24): each as its own row.
* **Messages sent:** each outbox row with address, class, state, template key and version, and delivery events. The rendered text is not stored on main (only its hash), so only the hash goes out.
* **Emails filed** to the person's record, leads or own prospects (PF-19m), every stored column; body and attachments as file-store keys (references). On a **company prospect** the person is a contact of, only the emails carrying one of the person's own addresses (break round 1, B1: a company prospect is shared with the company's other contacts), whoever is primary contact today. Matched by the filed record's id, never by the kind word (review I2: no writer on main fixes those words).
* **Address links** to the person's record, leads or own prospects (and on a shared company prospect, only a link of the person's own address), and **suppressions** on the person's own addresses (on their records or linked to them).

Never a family member's rows, another firm's, or a row with the same id under another subject kind (STAFF). Staff in-app notifications are not a section: they name staff and an item id only.

**Known limits (breaker round 2, Minor, named here):** on a shared company prospect the rule is "carries one of the person's own addresses". So (R2) if staff link a spouse's address to the person's own record and both are contacts of one company, the spouse's mail on that company's prospect comes in; and (R3) if the person's recorded email is a shared role address (hr@), colleagues' mail from it does too. Telling these apart needs address history, which main does not keep. A former address's suppression is missed for the same reason. (R6) A from address stored with a display name is missed; nothing on main writes emails yet.

**Questions for the tech lead** (each with my recommendation):
1. **Split of part 3b.** The shape's 3b (two modules plus the completeness test) would pass 800 lines, so I split it: **3b-1** `platform.messages` (this PR), **3b-2** `front-office.services` (bookings, retainers and signing evidence, conflict and identity checks; complaints from `plat_complaint`), **3b-3** the completeness test (AG-2-93 rule 9) with the excluded list (`fo_dup_review`, `fo_arrival_receipt`, `msg_notification`, each with a reason; `fo_dup_merge` snapshots as #4525's review asked). Recommended: this order, since the test can only pass once every section exists.
2. **Unfiled email from the person's address** (review and break, round 1): an email no rule filed yet ("Unmatched") that came from the person's own address is not in the package, though the eraser counts it as theirs. Recommended: add it in 3b-3 with the completeness test (a shared address would make it another person's too, so it needs the same own-address rule and its own fail test), or the Lead places it on the excluded list with a reason.

**Review rounds:** round 1 on 887ad9f72: reviewer Changes (I1 tests miss prospect, lead-link and WhatsApp cases; I2 kind words with no writer), breaker Block (B1 a company prospect's other contact's mail). All fixed in 2cfa81c2a with fail tests; reports in `product/screens/PF-26-3b1/`. Round 2 on 2cfa81c2a: breaker Approve (R2, R3, R6 Minor, named above); reviewer Block on one new Important (R2-I1: linked addresses counted as the person's own were not proved by a test), fixed with a fail test; a fresh reviewer reviews the whole head (REVIEW.md §6). Fresh review on dfaa05609: Changes (I1: to, cc and the own-address link on a shared company prospect not proved), fixed with fail tests in e3b19e7c0. **Final verdicts:** fresh reviewer Approve e3b19e7c0 and Approve 366c6884b46cd0fdb5ebf805c586b28937cc1205 (366c6884b only adds its own review text); breaker Approve 2cfa81c2a, and `messages.ts` is unchanged from 2cfa81c2a to 366c6884b (only tests and review records after it). Reviewer round 1's P1 (the eraser's mail count looks only at the person's own id, not their leads or prospects) is Pre-existing, left for the Lead.

**Checks** (each exit 0):
* `tests/check_pf26_person_export.ts`: **42/0** (was 38/0 on main). It runs `exporterCases` on the real `platform.messages` exporter (own, merged, family, other-firm markers), counts each section (consents 2, withdrawals 2, messages 2, emails 10, address links 7, suppressions 6: one email and one link filed to each of record, lead and prospect under other kind words, a WhatsApp suppression on the phone, and the breaker's shared company prospect where only the person's own mail comes in after the primary contact moves to the family member), and checks the wording text and the delivery events travel. It also checks the feature file registers `platform.messages`.
* `run-suites.sh --changed origin/main..HEAD`: see the comment below.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 415 at the base, 415 now.

**Done when:** `check_pf26_person_export.ts` exits 0 with `exporterCases` on `platform.messages` passing, each messages section holding the person's and the merged record's rows, and never a family member's, another firm's, another subject kind's or another contact's mail on a shared company prospect.
Mutation: the subject-kind filter dropped (any kind with the person's id) -> check_pf26_person_export fails "never a family member's" and the counts (exit 1)
Mutation: emails filed to the person's leads left out -> check_pf26_person_export fails "each messages section holds ..." (exit 1)
Mutation: consents, withdrawals and messages read only `s.personId` (not the merged lineage) -> check_pf26_person_export fails "each messages section holds ..." (exit 1)
Mutation: emails filed to a shared company prospect taken without the own-address filter (round 0's code) -> check_pf26_person_export fails "never a family member's" (exit 1)
Mutation: shared company prospects found only by today's primary contact -> check_pf26_person_export fails "each messages section holds ..." (exit 1)
Mutation: address links on a shared company prospect taken without the own-address filter -> check_pf26_person_export fails "never a family member's" (exit 1)
Mutation: emails filed to the person's prospects left out -> check_pf26_person_export fails "each messages section holds ..." (exit 1)
Mutation: addresses linked to the person not counted as theirs (review round 2, R2-I1) -> check_pf26_person_export fails "each messages section holds ..." (exit 1)
Mutation: on a shared company prospect only the from address counts (to and cc dropped; fresh review I1) -> check_pf26_person_export fails "each messages section holds ..." (exit 1)
Mutation: links on a shared company prospect never taken (fresh review I1) -> check_pf26_person_export fails "each messages section holds ..." (exit 1)
Mutation: the WhatsApp suppression branch dropped -> check_pf26_person_export fails "each messages section holds ..." (exit 1)

Stop after 3 tries on the same test, then ask the tech lead.

Docs read: none (no new library API).

Card unchanged: the platform card's frozen lines are untouched; this part's item is in `platform/MODULE.rows/PF-26.md` (P-712).

Checks changed: `check_pf26_person_export.ts` registers the real `messagesExporter` where part 2 had a stand-in for `platform.messages`, and the feature check counts three providers. No suite left the run.

Rules settled: one person record and its lineage (AG-2-93 rule 3, SA-11-40); consents with their evidence (AG-2-83 rule 3); unmasked (rule 5). Legal reading Unconfirmed: no counsel.

**Before and after:** nothing visible (API only; the screen is part 6). **On the demo:** nothing (503 until 3b-2 and part 4). **Cost:** US$0, live AI off.

Duplicate check: read origin/main 1bf66ab66 at 21:53 IST 1 Dec and again at 22:0x IST; searched open PRs (PF-26, R1.34, PF-26s, CS-X1, "person export"), `BACKLOG*.md`, `main`'s code (`platform.messages`, `messagesExporter`, `PersonExporter`) and `qa/BUGS.md`; none. Read the hand-over `screens/FO-7t-cx/HANDOVER.md` on `claude/charming-mayer-epsk1l`: its step 4 (PF-26 part 3b) is this work.

---
_Generated by [Claude Code](https://claude.ai/code)_
