# FO-11u concept review, round 1 (records-only PR)

**2 Important, 3 Nit, 0 Pre-existing**

Reviewed: branch `claude/stoic-ritchie-pk3fcv`, head `9100938897db7e043aa5e6f44c840a4bedc16e0e`, `git diff origin/main...9100938897` (origin/main `d0d35fde45`): `screens/fo-11u-whatsapp/{concept.md, challenge.md, design/fo11u-boards.html}` and `qa/reviews/claude-stoic-ritchie-pk3fcv.pr-body.md`. This is round 1, by a context that neither drafted the concept nor wrote the challenge. Paths below are under `prototype/studio/` unless they start with `product/` or `domain/`. L-11i means `origin/claude/runtime-wa-inbound` at `7562815afc`.

**Journey test (skill journey-test, reviewer role): not run, no score.** Nothing is built yet. This PR adds a concept and its boards only, so there is no screen to walk on the builder's ports. The journey score belongs to the build PR's review.

**Risky PR (REVIEW.md §5):** no. The PR has no code, no schema and no permissions change. BR-1 only names a key that is already seeded.

## Do the r2 changes answer the challenge? (B1, B2, M1-M5)

| Item | Claim checked against the code | Result |
|---|---|---|
| B1 Owner and Admin connect | `domain/…/SA-06-rbac_v3.15_2026-10-25.md:707` ("Owner and Admin … WhatsApp via `agent/integration-whatsapp:manage`"), `:729` ("Do not add a replacement key"), `:1363` (Owner Y, Admin Y); `prisma/migrations/20261114015002_pf3_platform_tables/migration.sql:787-788` seeds OWNER and ADMIN | Fixed: concept.md:14 (BR-1), board S1 note, §6 test "Admin sees Connect / Case officer has no menu entry". |
| B2 no opt-in after STOP | L-11i `api/src/front-office/whatsapp/webhook.ts` `store()`: `suppress(… reason "STOP")`, then `withdraw` SERVICE and MARKETING; `ports/consent.ts:126` and `:217` (`decide()` returns SUPPRESSED before it reads consent); `ports/consent.ts:162-168` has no unsuppress; `platform-messages.prisma:248-261` has no lift column | Fixed: BR-6 (concept.md:19) takes the state from the gate; BR-8 (concept.md:21) offers no opt-in after STOP; board S4 third state has no button; founder question (a). A staff stop is a withdrawal only, so a later staff opt-in is live: `decide()` treats a consent given after the last withdrawal as live (`ports/consent.ts:220-222`). Correct. |
| M1 route clash | L-11i `routes.ts:52` `@Get("people/:id/whatsapp")`, key `agent/client:show` | Fixed: `…/people/:id/whatsapp/contact` with `/opt-in` and `/opt-out` under it (concept.md:40) is a separate Nest path. |
| M2 stop reason has no storage | `ports/consent.ts:99-107` (`WithdrawInput` has no note); `platform-messages.prisma:227-243` | Fixed: confirm only (BR-8). "How" goes in `sourceRef` (`ports/consent.ts:73`, `Text(200)`; column `source_ref`, `platform-messages.prisma:194`). |
| M3 number has no home | `front-office-sales.prisma:176,180` (`phoneReadable`, `phoneE164`); L-11i matches on `phone_e164`; `lead-page.tsx:13-14,48-107` (Phone row, "Fix number", `agent/prospect:edit`) | Fixed in BR-7 and on board S5 (the number is read-only). The link target on a prospect page is still open: see Nit 3. |
| M4 locales and 409 | `platform-messages.prisma:175` (unique key includes locale); `consent-store.ts:171-173` (`pg_advisory_xact_lock`, then max+1) | Fixed: `byLocale`, English only, lock then compare then publish (concept.md:18,40). The route's lock on the same key in the same transaction stacks with the one `publishWording` takes, so it cannot deadlock itself. |
| M5 scope and radio timing | BACKLOG FO-11 Touch; `account-sections.ts:3,33` (entries are gated by key) | Partly fixed. Part 1 and part 2 are split, "Sync now" and French are Not built, Templates are drawn only if PR 2 serves them, and there is no read-only page state. The touch list itself is still open: see I1. |
| m1-m7 | `prospect-page.tsx:106`; `ports/consent.ts:154` (`Text(4000)`); `card-payments/section.tsx` | Answered as listed in concept.md:53. |

Values are sourced. The key, the 4,000 limit, the locale model, the advisory lock, the STOP behaviour and "no route publishes a wording" (`web-form-settings.ts:122-123`) all match the code. The Meta billing and United States lines quote P-574 (4) and BACKLOG FO-11 (b), and they are labelled Sample and "Unconfirmed: no counsel". The numbers are in the 555-01xx range, and the firm, people and templates are Sample. **No personal names** (roles, "Client A", "the Owner", "the front desk"). **Plain words:** the copy in §5 and on the boards has no codes. BR-11 keeps Meta ids off the main path.

## Findings

### Important

**I1. Planned edits outside FO-11's screens touch list, with no tech-lead OK asked** (bug class: touch outside the row). FO-11's Touch (`product/BACKLOG.md:334`) allows only "new files under `web/src/modules/front-office/whatsapp/` (connect panel, opt-in tick text, channel choice)". concept.md:11 plans more than that: "one route line; one menu line; one section line on the prospect and lead pages". Those edits land in `web/src/modules/platform/account-sections.ts`, the app router, `web/src/modules/front-office/sales/prospect-page.tsx` and `lead-page.tsx`. Those files are other rows' and lanes' (FO-4, FO-9a, FO-15s and PF-6 all edit them, see the file headers), so the baton rule applies (WAY-OF-WORKING §1 Ready: "lanes whose touch lists overlap never run at once"; judgement rule 12: every file in the diff belongs to the row). The row's other outside edit has its written OK ("OK'd by Lead 41"). These four have none, and neither §7 nor §9 (Definition of ready) asks for one. The Templates section and the person's opt-in and opt-out section also go beyond the three words "connect panel, opt-in tick text, channel choice". They are fair readings of FO-11 (c) and (e), but the tech lead should confirm that.
*Fix:* add a tech-lead question in §7 (recommendation first) and a line in §9: the tech lead OKs the four one-line edits outside the folder and the Templates and person sections, or widens FO-11's Touch, and checks the baton against open lanes on `prospect-page.tsx` and `lead-page.tsx`. *Needed for the proof.*

**I2. The PR's "Done when" says the boards draw every state named, and they do not** (bug class: claim not proven). The PR body's Done when reads "the boards draw every state named". concept.md:27-28 and BR-6 to BR-9 name these states, and no board draws them:
* loading skeleton;
* the empty states "No templates yet…" and "No wording yet. Clients cannot opt in until you publish one.";
* the load error with Try again;
* S2 "connecting";
* the step-up "Confirm it's you" before Connect and Disconnect (BR-1);
* the person states "no WhatsApp number", "your firm has no opt-in wording yet" and "stopped by staff on <date>" with Record offered again (BR-8). That last one is the state the B2 fix depends on;
* the reader who has `agent/client:show` but not `agent/prospect:edit`: the line with no buttons (BR-9);
* the company prospect, "How we contact <contact> for <company>" (BR-9 and m1).

Board S4 also draws the part 2 Email and WhatsApp radios in every state (fo11u-boards.html:122-137), one of them checked, although part 1 ships the state line only (concept.md:27,44). A builder porting the board would build the stubbed radio that M5 removed.
*Fix:* add the missing states to the boards, and draw S4 as part 1 (the state line and buttons, no radios) with the radios on a separate part 2 board. Or, if the tech lead accepts fewer boards, narrow the Done when to the states actually drawn. *Needed for the proof.*

### Nit (at most 3)

* **N1** fo11u-boards.html:86 says "152 of 4,000 characters", but the sample wording in the textarea is 161 characters long. Fix: "161 of 4,000" (bug class: wrong sample number).
* **N2** The question count is over the limit. concept.md:46-50 and the PR body ask five questions (three for the tech lead, plus founder (a) and (b)). The screen-concept skill step 7 says "at most three". Fix: move (b) (French later) into BR-5 as the default, and say the founder only needs to object (bug class: question limit).
* **N3** The "link to the Phone row" has no target on a prospect page. `prospect-page.tsx` has no Phone row: the Phone row and its "Fix number" are only in `lead-page.tsx:48-107`. The prospect page links to the lead through "From lead" (`prospect-page.tsx:142`, `p.leadId`). Board S5's "Edit the phone" (fo11u-boards.html:151) and BR-6 do not say where the link goes. Fix: in BR-6 and BR-7, say "Edit the phone" opens the lead page's Phone row (`/front-office/leads/<leadId>`), and stays plain text when there is no lead (bug class: dead link target).

### Pre-existing
None.

## What is sound
The page shape copies the Getting paid section (status in words, one next step, step-up, token hint only), and it is named as the precedent. The contract stays neutral between a redirect and Meta's SDK (`connect/finish {code, state}`). The opt-in records FO_PERSON, WHATSAPP, SERVICE, STAFF_RECORDED, recordedKind USER and the wording id, and the port accepts that combination (`ports/consent.ts:39,65-93`). The opt-out-wins wording matches the store. The capability-or-scaffolding section labels each element, and the typed fakes in `contract.ts` are never bound in the app. Each rule in §6 has a pass and a fail test.

## Questions (left-out work, for the tech lead's register, P-582)
* **A number two people share.** L-11i suppresses the number but withdraws for no one when two people have it (`webhook.ts`, `personId` is null when there is not exactly one match). BR-6 would then show "opted out by replying STOP" on both people. Name whether the STOP reason comes from the number's suppression (`msg_suppression.created_at`) and how it is worded ("this number replied STOP").
* **A changed number after a STOP.** If the Phone row is changed to a new number, the gate no longer suppresses. BR-8's "no opt-in after STOP" should say it follows the gate (the current number), not the person's STOP withdrawal row.

Verdict: Changes 9100938897db7e043aa5e6f44c840a4bedc16e0e
