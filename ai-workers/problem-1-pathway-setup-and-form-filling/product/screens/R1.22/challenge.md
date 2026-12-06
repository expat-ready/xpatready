# R1.22 — fresh challenge of "nothing unbuilt, only a qa re-walk" (skill screen-concept, section B)

**Challenger:** a fresh session that did not write `concept.md` or `qa-rewalk-brief.md`. Read-only, origin/main b8eb29a412, 6 Dec. Code and tests read; nothing run.

## Verdict: Rethink (the "nothing unbuilt" conclusion is wrong for clause 3)
Clauses 1, 2 and 4 hold up in the code. Clause 3, "the Owner downloads its **full** data", does not: many firm tables and the case side's key files are not in the download, and the code says so itself. No screen concept is needed (the gaps are runtime), but the item needs runtime rows or a founder ruling before qa can score Works, and the brief as written would pass clause 3 anyway.

## Objections
**B1 · Blocker · Not built — firm tables missing from the "full" download, with no reason given.** About 70 of the 184 schema models with a `firm_id` are in no exporter and on no left-out list. Firm data among them: custom fields and values (`PlatCustomField`, `PlatCustomValue`; PF-11's own row lists "custom fields", BACKLOG.md:898), staff tasks (`PlatTask`), the mailbox's emails (`MsgMailbox`, `MsgEmail`, `MsgUnmatched`, R1.52's filed replies), review rounds and findings (7 models in review.prisma), automation recipes and bulk sends, client portal accounts and invitations, support tickets, legal holds, data requests, breach notices, import history and `audit_event`. Evidence: `api/src/platform/firm-export/platform-sections.ts:21-26` (15 tables only) and `:59` ("Data import history … not in this download yet"); `api/src/case-export/firm-sections.ts:92` ("Review rounds and findings and client portal links are not in this download yet"). Only fo_, money_ and the case areas have a schema coverage check (`tests/check_pf11_firm_export.ts:266-269, 342-346`; `CASE_AREA_FILES` in `firm-sections.ts:62`). The platform has none, so the gap went unseen. Example: a firm on hold downloads, leaves, and has lost every email filed to its clients and every review finding. Fix: a runtime row, PF-11 part 3: place every firm-scoped table, as a section or left out with a reason, under one schema check across all modules. Alternative: the founder moves named tables to R1.22-later (question 1).

**B2 · Blocker · Not built — the files of filled forms, signed scans and fee receipts are not in the zip.** They are listed by sha256 only: `firm-sections.ts:13-15` ("kept on the server's disk, not in the file store this download reads") and `:92`. A leaving immigration firm cannot take its signed application forms. Fix: a runtime row, PF-11x part 2: read those files from their disk store into `case-side/files/`, with the same scan rule. Or the founder rules them later.

**M1 · Major · Needed for the proof — the cancelling path is built but never proven.** The code allows it: `OPEN_STATES` includes ACTIVE (`api/src/platform/firm-export/service.ts:37`), and the panel shows on `b.hold || b.cancelAtPeriodEnd` (`web/src/modules/platform/saas/billing-page.tsx:172`). But no test sets cancelAtPeriodEnd true and checks the panel, nor has an Owner of an Active, cancelling firm request and download. `check_pf11s_export_browser.ts` EX3 (`:190-214`) is on hold only, and `:219` is the fail side. `j_105` W4 is on hold. The brief's step 3 walks only "a held firm". Fix: in the brief, sample-solo set to cancel (Active) shows the panel with no deletion date, the Owner requests, then downloads; an Admin sees no button.

**M2 · Major · Needed for the proof — the brief's clause 3 test cannot fail on B1 or B2.** "Open the zip … list its folders (platform, front office, client money, cases, forms, documents)" passes on folder names alone. Fix: qa also reads the zip's README.txt for "not in this download" lines, and compares the schema's firm-scoped models with the sections plus the left-out lists. Clause 3 scores *not* while either gap stands, unless the founder rules otherwise.

**m1 · Minor · Needed for the proof.** The platform's README line is out of date since PF-11x. It says client files and closed dates are not held yet (`platform-sections.ts:59`), but the case side now exports `Case.closedAt`. The firm reads a wrong statement. Fix: correct one string with B1's row.

**m2 · Minor.** `tests/journeys/j_105.ts:176` (W5) still lists "the case side's sections in the firm's export" as missing. The brief relabels only W4. Relabel W5's list too (label only).

**m3 · Minor · Not built.** The front office's frame (`web/src/modules/front-office/sales/sales-frame.tsx:87`) shows PlatformBanner but not HoldBanner, so held staff on Leads or Bookings see no hold banner. PF-5s-p3 named only Home and Tasks, so this is not an R1.22 gap: record it, add no scope.

## What is sound
* **Clause 1.** `HoldBanner` sits in PlatformFrame for every signed-in staff member (`web/src/modules/platform/frame.tsx:128`), read from `@AnyStaff @HoldOpen GET /api/platform/billing/hold` (`api/src/platform/billing/banner.ts:340-341`). Home says "paused" instead of "Could not load" (`home-page.tsx:92`). The Owner and a Case Officer are walked on Home and Tasks (`check_pf5sp3_hold_banner_browser.ts:85-100`), and the fail side is an active firm (`:117-121`).
* **Clause 2.** Confirmed 5 Dec. Cancel set and undo are audited (`webhook.ts:167-170`).
* **Export request.** Owner only, with an active-Owner re-check under lock (`service.ts:79-81`). An Admin gets 403 (pf11s `:171`). The panel is on both states.
* **Clause 4.** Audited: requested, ready or failed, downloaded, expired, file deleted (`service.ts:85,127,156,176,206`), and status moves including the hold (`webhook.ts:159`).
* Client money, the front office and the case side are registered, each with its own schema check. Tenant walls are checked (PF-11x).

## Back-end plan (only for B1, B2 if the founder keeps them in R1.22)
* B1: each firm-scoped table → a `TableSpec` in its module's sections, or `*_LEFT_OUT` with a reason → no API change (PF-11's routes) → rule: every model with `firm_id` is placed, secrets held back (`SECRET_FIELD`) → test: one schema check over all firm models in `check_pf11_firm_export`.
* B2: `FormInstance`, `ValidatedCopy`, `SignedScan`, `FeeReceiptFile` → their bytes from the disk store → `case-side/files/` → rule: sha256 matches, scan rule as for documents, `path` held back → test: `check_pf11x_case_firm_export` opens a signed scan's bytes.

## Questions for the founder
1. **For R1.22 to count as Works, what does "full data" have to mean?** Recommended: every firm-scoped table is in the zip or left out with a reason (plumbing only), and the filled-form, signed-scan and fee-receipt files are in it. That means two runtime rows (B1, B2), each 1 small PR. Alternative: name the missing tables and files as R1.22-later, as P-916 did, and score now.
2. **The concept's facts_hash question (PF-11x-f2).** Agree with the concept: No, it is not a blocker.

## Lead response
Lead 43, 7 Dec 00:02 IST (delivered by Founder desk 2; also on #5480), taken on the founder's night order:
* **Q1 (full data): yes.** Every firm table is in the zip or left out with a stated reason, plus the filled-form, signed-scan and fee-receipt files. Runtime row **PF-11x-p2** (`build-brief.md`). B1 and B2 stand as the build; M1, M2, m2 go to the qa re-walk (`qa-rewalk-brief.md`, can run now); m1 is fixed with PF-11x-p2; m3 is recorded, not R1.22 scope.
* **Q2 (PF-11x-f2 blocks clause 3): no.**
* **Q3 (R1.105's 90-day close follows P-916 to later): yes.**

## Agreement
Verdict Rethink accepted for clause 3: no screen concept, runtime row PF-11x-p2 and the tightened qa re-walk (drafter, 7 Dec).

## Build discoveries
