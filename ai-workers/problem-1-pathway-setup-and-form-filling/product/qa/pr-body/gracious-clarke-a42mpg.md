**qa close-by-evidence sweep B: open rows QA-700 and up in `qa/BUGS.md` on main e57e8e959.** Records only: `qa/BUGS.md`, `qa/BUGS-CLOSED.md` and this body. No app code, tests, tools or workflows.

Every closure is marked **closed by evidence, provisional until qa confirms**. Each row in `BUGS-CLOSED.md` gives its proof.

**Re-check:** done by reading the code on main. Nothing was walked: this cloud copy has PostgreSQL 16, not the app's 18, and no installed app. Each fix is traced to its PR through main's history.

## Closed (11)

| Row | Ground | Proof |
|---|---|---|
| QA-702 | Superseded | #2860: `tools/walk-plan.mjs` walks on a PR only the journeys it touches; over 20 never fails the plan |
| QA-703 | Superseded | #2871: migration `pf12b5_webhook_receipt_wall` forces RLS on `webhook_receipt`; `check_pf12_walls.ts:149,177` |
| QA-771 | Duplicate | Kept row: **QA-759** (same R1.46 UTF-16 limit, same `templates.ts:84` check) |
| QA-803 | Superseded | The row's own condition (Lead 9's ruling (a)) is met: CS-D1 part 2 #4484, part 3 #4841; R1.64 Works in CAPABILITIES.md |
| QA-863 | Superseded | #5653: j_10 `REAL` has Sample path values (`j_10.ts:384-396`); the three by-design `missing` lines are still for the tech lead |
| QA-882 | Superseded | #5419: `check_qa882_884_fields.ts` (a)-(c) |
| QA-883 | Superseded | #5419 (with review fix 5dae1b774): same check, (a)-(c) |
| QA-884 | Superseded | #5419: an unknown template key is 404 before the body; same check |
| QA-904 | Superseded | #5567: `status` stays the HTTP status, the state is in `accessState` (`service.ts:298-300`); `check_pf4pw_portal_access.ts:177-179` |
| QA-907 | Superseded | #5575 (FO-3s6-FOCUS): focus moves in a layout effect (`my-calendar-page.tsx:33-42`). The fault was intermittent, so qa should run `check_fo3s5_calendar_browser.ts` twice |
| QA-920 | Superseded | #5894 (QA-IR6-TZ): the check dates "yesterday" from the firm's today (`check_ir6_case_overview_browser.ts:160-166`) |

## Skipped: named by an open PR (32)

QA-752, 753, 782, 787, 788, 789, 804, 814, 815, 881, 915, 928, 929, 930, 1059, 1072, 1079, 1081, 1082, 1086, 1091, 1110, 1112, 1120, 1121, 1122, 1123, 1124, 1126, 1127, 1129, 1130. Also skipped: 818, 832, 840, 841, 864, 865 and 885, which have no Status cell.

These were found from the titles and bodies of all 60 open PRs, and from the commit messages and changed lines of the active ones. The running Minor batch lanes (`design/minor-lanes.md` on #6876) hold only IDs below 700. No repository record names the Q1 retest lane or lanes F1-F4. The Minor lanes' branches and the Majors C retest (#6884) are covered by the open-PR skip.

## Kept open (54 checked, no closing proof)

QA-744, 745, 755, 759, 775, 796-800, 802, 809-813, 845-847, 852-854, 868-870, 872-874, 880, 889-891, 894, 912-914, 922, 923, 1061, 1064, 1065, 1069, 1080, 1083, 1084, 1111, 1113-1119 and 1128.

Each was searched by ID in main's code, tests and fix commits. Those with a cited location were read on main, and the fault is still there:
* 744: `pricing-page.tsx:23`
* 809: `type-page.tsx:262`
* 852-854: `retainers/declined.tsx:35`, `retainer-page.tsx:156`
* 874: `programs.tsx`
* 889: `assessment-panel.tsx:203`
* 891: `platform-settings/service.ts:7`
* 894: `going-cold.ts:36`
* 912: `contract.ts:48`
* 913: `pay.ts:316`
* 914: `exports.ts`
* 922: `acceptances-page.tsx:35`
* 923: `check_pl13…:268` NOTE
* 1117: `capture-demo.ts:4,14`
* 1118: `check_pl14…:104`
* 800: the "Other change" fallback in `case-notes.tsx:28`

QA-755 says itself that it is not a code fault, but its remaining question (the demo database's role keys) is the Lead's. No rule line closes it, so it stays open.

**Bugs:** 0 new.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowTUX774e6jmJDmgiU
