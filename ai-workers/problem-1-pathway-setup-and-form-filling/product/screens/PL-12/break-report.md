# PL-12 "Bring your clients": break report

PR #7101, branch `claude/screens-pl12-bring-clients`, head 4268ab8559c6dc2c60eaf8b89c56b69ab75a0b6a. Isolated copy :4741
(db `xr_studio_screens_pl12`, PLATFORM_IDENTITY=local, live AI off), never :4400. US$0, no model calls. Only labelled
Sample rows were written: new firms `brk-*` and `pl12-*`, `@sample-firm.example.com` / `@sample.invalid` addresses.
The attack script and screenshots are in the session scratchpad, not in the repository.

Scope: the diff only. Home's "Get your firm ready" gains the item "import" (`api/src/platform/home/firm-ready.ts`,
`web/src/modules/platform/home/firm-ready.tsx`). Pricing gains the OFFER line (`pricing-claims.ts`, `pricing-page.tsx`).
The engine, the import pages and the case target (AG18-CASE, the case import target, #6661) were already on main and are
not attacked here.

## Run of the PR's own check
`tests/check_pl12_bring_clients.ts 4741 xr_studio_screens_pl12`: **24/24 PASS** on this head.

## Attempts

| # | What I did | Expected | Actual | Severity |
|---|---|---|---|---|
| 1 | New firm with one person in each of the 6 roles. Each read `GET /api/platform/me/firm-ready`, then tried `POST /platform/imports` and `GET /platform/imports` | Only Owner and Admin (agent/import:run, permission to run an import) get "import"; other roles get 403 | Owner and Admin get 7 items, "import" included. Case Manager, Case Officer, Billing/Finance and Read-only get only "hours" and 403 on both routes | Held |
| 2 | Uploaded a batch (DRAFT) on a new firm, then ran its dry run (DRY_RUN_READY) | Not done | `done:false` both times | Held |
| 3 | Ran a case batch whose every row fails (FAILED, 0 created) | Not done | FAILED, 0 cases, 0 people, `done:false` | Held |
| 4 | Firm A ran imports, then firm B read its item. Firm B ran a FAILED batch that names firm A's client. Another new firm read its item | Each firm sees only its own state | `done:false` for B and for the other firm. B's batch FAILED and made no case. B gets 404 on A's batch | Held |
| 5 | Undid both of a firm's batches (UNDONE) | Stays done ("one import run finished", as the code comment says) | Stays done | Held (as specified) |
| 6 | Run that imported nothing but ended COMPLETED: the same people file again, every row SKIP (BC3: `created:0`, `state:COMPLETED`) | The comment at firm-ready.ts:71-73 says a run that imported nothing does not count | A COMPLETED run with 0 created and 0 merged counts (firm-ready.ts:74 excludes only FAILED; engine.ts:397 makes an all-SKIP run COMPLETED). A firm whose CSV rows all match people it already has (for example from web enquiries) gets a tick without importing anyone | Minor |
| 7 | Pricing at 375, 1024 and 1440 px, and 720 px at scale 2 (200 % zoom of 1440), using axe (WCAG 2.2 A/AA) | Line wraps, no sideways scroll, axe clean | Sideways scroll 0 at all 4 widths. At 375 the line is 343 px wide and wraps to 2 lines; at the others it is 1 line. No serious or critical axe finding | Held |
| 8 | Keyboard only, Owner and Admin at 1024 px: Tab from the top of Home, then Enter | The item's link can be reached and opens /platform/import | Reached at Tab 33, `href=/platform/import`. Enter opens the Import page, h1 "Import", no refusal. Home: axe clean, no sideways scroll | Held |
| 9 | Case Manager opens Home in a browser | No "Import your clients" item | No such item on the page (count 0) | Held |
| 10 | Read the existing firms after the change: `sample-firm` and `sample-solo` | Before this PR a firm could finish the list | "import" is a new item that is not done, so every existing firm's list comes back (`sample-firm` 2 of 7, `sample-solo` 1 of 6). The section hides only when every item is done (firm-ready.tsx:47). A new practice with no clients to bring can finish it only by importing at least one row: a header-only CSV is refused (csv.ts:59 NO_ROWS). The list cannot be dismissed, so Home shows it for good | Minor |
| 11 | Pricing claim basis: OFFER pins R1.35 (contacts import from a spreadsheet) as Works, "qa 11 Dec" (check_pl3_pricing_claims.ts:14, :32; pricing-claims.ts:25) | Every public claim rests on a Works row | qa's R1.35 Works verdict of 11 Dec (qa/CAPABILITIES.md:177) covers people only. Open-case import (#6661) merged after it and has no qa verdict yet. "and open matters" is public before qa has judged it. The wording itself is the one BACKLOG PL-12 asks for | Minor |

## What held
- Permissions on the item and on the routes behind it (#1, #9).
- Firm walls on the item (#4).
- No tick for DRAFT, DRY_RUN_READY or FAILED (#2, #3).
- Undo keeps the tick, as specified (#5).
- The Pricing line: exact words, not inside a plan card, no setup time, 375/1024/1440 px and 200 % zoom clean, axe clean (#7).
- Keyboard reach of the new link, and its target opens for both Owner and Admin (#8).
- The PR's own 24 checks.

No Blocker, no Major. The 3 Minors are notes for the Lead: #6 is a comment that does not match the code, #10 and #11 follow from the row as written.

Verdict: Approve 4268ab8559c6dc2c60eaf8b89c56b69ab75a0b6a
