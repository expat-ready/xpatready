# Nothing-dropped audit, 17 Dec 2026

Asked by the founder on 17 Dec, about 17:0x IST: "make sure we are not silently dropping anything". This is an independent read-only audit, not the Lead's. Nothing in DECISIONS, STATE, BACKLOG or the register was edited. The Lead makes the fixes.

## Summary (plain words)

1. **Nothing the founder decided since 10 Dec has disappeared completely.** All 76 decisions from P-1000 to P-1075 and all 30 Film 1 gate lines can be found somewhere. But three promises have no work item (red): (a) agents get their own GitHub login (P-1017); (b) a "[Major QA-…]" title puts a fix in the fast lane by itself (P-1015); (c) "R1." titles stop forcing a solo merge (P-1011 (2)). When the pull requests for (b) and (c) were closed on 16 Dec, the closing notes promised to carry them into MERGIFY-QUEUE-SET, but that row's text does not include them. Also, the 70 cut candidates were due after 15 Dec (P-1002 (6)) and are only a line in a list.
2. **The completion register shows the wrong status for some work, in both directions.** Some items show Done because a pull request had a matching title, though the work is not finished: the security load test (SEC-3), the shell look (UI-SHELL-POLISH; only its design merged) and CI-SPEED-3 (evidence is a 21 Nov PR). Other items that are finished and checked by qa still show "Not shaped": QA-1240-FIX and QA-1241-FIX.
3. **"Release 1 Works 110/110" is not true for one capability.** On 16 Dec the LMIA check found that 21 of the 23 employer (LMIA) items the founder made a Must on 10 Dec (P-992) are not built, yet R1.98 still reads Works. The row to reopen it (R198-REOPEN) has nobody assigned. STATE's golden-journey count (6/15 as of 13 Dec) is also out of date: qa's 15 Dec scorecard says 13/15.
4. **Parked work with no person and no real date.** The register gives about 60 rows from this period the same "shape by 14 Dec 11:00" date, which is already 3 days past. The founder's first priority from 16 Dec (P-1020, the client portal signing PR #6838) has had no activity since 16 Dec 14:27 IST. The narration voice (a Film 1 gate line) has no lane, and seven pipeline PRs are waiting for the founder (#7182, #7064, #7000, #6999, #6677, #7371, #7319).
5. **Records not yet on main.** Decision rows P-1046 to P-1070 and Film 1 gate lines 11 to 29 exist only in records PR #7582, which is not merged. P-1071 to P-1075 and gate line 30 exist only on branch `lead/2026-12-17-l9-b5b`, which has no PR. Those five rows give founder times (16:2x to 16:5x IST) that are later than the branch's own commit (16:05 IST).

**Counts.** Decision rows: 76 (P-1000 to P-1075), 3 🔴, 43 🟠, 30 🟢. FILM-1-READY lines: 30, 0 🔴, 22 🟠, 8 🟢. Founder asks A615 to A638: 24, 0 🔴, 9 🟠, 15 🟢. Register-wide findings: 8. 🔴 means no home at all, or a promised carry that was never written. 🟠 means it has a home, but the status contradicts the evidence, there is no owner or live date, or it is a duplicate.

## How this was read (sources and limits)

* **main** `b2b78f4d31` (17 Dec ~16:08 IST, shallow clone). **Lead's branch** `lead/2026-12-17-l9-b5b` at `a110948574` (16:05 IST): DECISIONS (P-1000 to P-1075), BACKLOG (FILM-1-READY lines 1-30), STATE, RULES and the rebuilt `design/completion-register.csv` (CR-001 to CR-1292, built by `completion-register-build/run.sh` from `00f07e28a8` at 15:51 IST). Note: the register **on main** still holds the 10 Dec build (CR-001 to CR-906, newest decision P-988). Every row from 10 to 17 Dec is in the register only through the unmerged batch on #7582 / b5b.
* **GitHub REST** (read 16:0x-16:1x IST): 34 open PRs and the 1,200 most recently updated closed PRs, back to 10 Dec. Close comments were read for #6908, #7009, #7023, #7344, #7347 and #6986.
* **Matching:** each row's named work IDs (e.g. PRICING-APPLY) were matched against BACKLOG row heads, register "Source IDs" and PR titles and branches. Every 🔴 and most 🟠 were then read by hand. The `qa/BUGS.md` and `qa/BUGS-CLOSED.md` status was read for each QA number a decision names.
* **Not checked here** (say so rather than guess): repository variables (LEAD_LOGINS), the founder's scheduled tasks (Enforcer cadence), Mac-only side notes, the private repository (PS-1a), the claude.ai tracker artifact's contents, and any staging run beyond what a PR or file names.

## A. Decision rows P-1000 to P-1075

Lives = where it is now. BL = a BACKLOG row (on b5b). CR = a register row (b5b build). #n = a PR (o = open, m = merged, x = closed unmerged).

| # | Decision (short) | Where it lives | Status read | RAG | Fix (for the Lead) |
|---|---|---|---|---|---|
| P-1000 | Repo stays public until demo/investor; name-free requirements stay in `domain/`; refresh owner in release-1-plan | Rule; RULES index; `domain/requirements-2026-12-08` on main | In force; no build owed | 🟢 | — |
| P-1001 | GJ10-GJ15 in R1; HUMAN-REVIEW-1 optional; agents test, no human sign-off | GJ rows; HUMAN-REVIEW-1 m6767 (CR-915 Done); qa/golden-journeys-2026-12-15.md: 13/15 pass (GJ7, GJ10 missing) | GJ10 and GJ7 still open; STATE says "6/15 as of 13 Dec (re-count owed)" | 🟠 | STATE's proven line: use 13/15 from the 15 Dec scorecard; give GJ10 an owner (see P-1020) |
| P-1002 | Seven standing pre-approvals; (6) the 70 cut candidates decided after Tue 15 Dec | (1)-(5),(7) rules, in force; (4) amended by P-1052. **(6): no row, no PR**; only line 25 of `design/fast-follow-2026-12-16.md` ("OPEN: was due 14 Dec 11:00; no outcome on main") | Cut decision 2 days overdue, no owner | 🟠 | Add a row (e.g. CUTS-70) with owner and date, or record the founder's drop |
| P-1003 | No founder clicks for proofs; passkey proof by `passkey-smoke.mjs` as deploy-smoke check 8 | `prototype/studio/tools/passkey-smoke.mjs` and `deploy-smoke.sh` on main; PASSKEY PRs m6349, m6442, m6448, m6877 | Built; R1.5 proof not re-read here | 🟢 | — |
| P-1004 | CI waste cuts; PR size policy; private switch with own runners after the demo | BL "CI cost and the private switch (P-1004)"; RETRY-FIX m6543; CI-SPEED-3 m7373 (15:58 IST today); open #7000, #6999 (since 14 Dec) | Private switch and PR size policy: no PR seen | 🟠 | Date the private-switch and PR-size rows; ask the founder to merge #7000/#6999 or close them with a reason |
| P-1005 | BoldSign; AI-decision recommendations stand with overrule line | Rule; A624 "Owed: BoldSign STANDARDS §1 gate row" | `STANDARDS.md` has no BoldSign line; PF-2's tech-gate file may cover it (not read) | 🟠 | Show the BoldSign gate entry, or add the row and tick A624 |
| P-1006 | Production ready at US$0; all outside approvals wait for funding | BL PROD-APP-SUBDOMAIN, PROD-FIRST-OWNER, BOLDSIGN-WEBHOOK-SECRET (CR-1060-1062 Not shaped, "shape by 14 Dec") | Parked by decision; date in the register is stale | 🟠 | Re-date to "after funding" so it stops counting as late |
| P-1007 | Lead reads from founder account clear C13; LEAD_LOGINS set | ENF-C13-AUTHOR m6659 (CR-1278 Done); PIPE-READER-ID CR-748 and CR-787 (two rows, both In flight since 8 Dec) | Variable not checked; duplicate rows | 🟠 | Merge CR-748/CR-787 into one row; give it a date, or drop it now that P-1007 exists |
| P-1008 | Cloud-lane cap 24 until 16 Dec | Rule, expired 16 Dec; caps removed by P-1035 | Overtaken | 🟢 | — |
| P-1009 | M2-M4 count only when proven | STATE proven line; qa/ui-proven-*.md | UI 26/28, SEC 3/5 in STATE; GJ line stale (see P-1001) | 🟠 | Same fix as P-1001 |
| P-1010 | No Lead hand-over on context % | Superseded by P-1034, then P-1043 | Overtaken | 🟢 | — |
| P-1011 | Mergify window: (1) no hand merges, (2) drop the "R1." title clause, (3) skip_intermediate_results, (5) bug-fix priority lane | (3) live: `.mergify.yml:33`. (5) live: queue `urgent` (`.mergify.yml:511-530`). **(2): #7009 closed 16 Dec saying it "goes into MERGIFY-QUEUE-SET", but that row's text does not mention it, and `.mergify.yml:590,635` still route `R1.` titles alone** | (2) promised carry not written | 🔴 | Add P-1011 (2) to MERGIFY-QUEUE-SET's text and Done-when (or reopen #7009) |
| P-1012 | M3 scoring rulings; SEC-2c row; window list | PL rows merged (PL-1 m7173, PL-5 m6404, PL-14 m7002 …); QA-1112 closed (m6880); SEC-2c m6832 | Done where it applies | 🟢 | — |
| P-1013 | Founder merge slots; approvals tools cut; STATE 24 KB; `urgent` fast lane | BL P1013-APPROVALS-TOOLS-CUT and siblings (no PR found by title); urgent queue live | 20:00-slot rows parked since 14 Dec, no PR | 🟠 | Owner and date for the P1013-* rows, or drop them with a reason |
| P-1014 | Accept the 22% (batch runs not cancelled) | Rule; nothing to build | — | 🟢 | — |
| P-1015 | `[Major/Blocker QA-NNN]` title adds `urgent` automatically | #6908 closed 16 Dec under P-1036: "carried into the MERGIFY-QUEUE-SET change". **MERGIFY-QUEUE-SET's row text has no title-tag item**, and `.mergify.yml` has no such rule | Promised carry not written | 🔴 | Add the title-tag rule to MERGIFY-QUEUE-SET (or reopen #6908); Enforcer check stays owed |
| P-1016 | 3 continuous Minor lanes; burn-down targets (Majors 0 by 15 Dec 20:00; Minors <200 by 19 Dec, <100 by 28 Dec) | `design/minor-lanes.md` on main; MINOR-BATCH merges; open #7484, #7492, #7494 | 11 Majors open in qa/BUGS.md (15 Dec target missed); Minor count not re-read | 🟠 | Report the burn-down against its dates at each check, or re-date it |
| P-1017 | Agents get their own GitHub machine account (founder "Yes, set it up") | **No BACKLOG row, no register row, no PR, no drop.** P-1025 depends on it ("auto-merge stays off until P-1017") | Dropped silently | 🔴 | Shape a row (founder's 30-min part plus our proof steps), or ask the founder to drop it |
| P-1018 | Lanes never `gh pr create`; opener App opens drafts | m6910 (14 Dec) | Done | 🟢 | — |
| P-1019 | Films show a realistic fictional firm; no visible Sample word | AGENTS rule 4 m7307; IR-1c m7309 (CR-1291 Done); IR-2e row (CR-1292 Not shaped) | IR-2e (Film 2) not started | 🟠 | Owner and date for IR-2e |
| P-1020 | Order: CP1-PORTAL-SIGN first, GJ10 re-walk, QA-1240/1241, LMIA-VERIFY, SEC-3, PL-11b; MERGIFY-QUEUE-SET | QA-1240 m7363 + qa m7421; QA-1241 m7370 + qa retest (BUGS-CLOSED 17 Dec); LMIA-VERIFY m7366. **CP1-PORTAL-SIGN o6838: draft, last touched 16 Dec 14:27 IST, not in today's FULL POWER list or P-1065's tracks**; SEC-3 not measured (#7181) | The founder's first priority is idle | 🟠 | Put #6838 on a lane today, or tell the founder it moved behind Film 1 (P-1065) |
| P-1021 | Submitted filings keep their edition (QA-1241-FIX); QA-1240-FIX records the accepted-until date | Built: m7370, m7363; qa closed both | **Register says both "Not shaped"** (CR-1116, CR-1117) | 🟠 | Mark Done with #7370/#7363 and the qa retests |
| P-1022 | Move sensitive material to expat-ready/private in order PS-1a → PS-2 → wider rows | BL LAB-13-PRIVATE-SPLIT (CR-1285 Not shaped); PS-1 m6738 (earlier) | No PR for PS-1a/1c/2; private repo not read | 🟠 | Owner and date for LAB-13 |
| P-1023 | Last stage records its own key details (QA-371) | BL QA371-LAST-STAGE-KEYS (CR-1083 Not shaped); QA-371 open | Not started; date stale | 🟠 | Owner and date |
| P-1024 | Study permit gate: block "Start next stage" (QA-438) | BL QA438-STUDY-PERMIT-GATE (CR-1084 Not shaped); QA-438 open | Not started; date stale | 🟠 | Owner and date |
| P-1025 | #6867 auto-merge was the founder's; auto-merge off until P-1017 | Rule | Depends on P-1017 (red above) | 🟠 | Comes with the P-1017 fix |
| P-1026 | Agents set and manage staging passwords themselves (SE-4) | SE-4 m6934, m7353; CR-923 and CR-925 (Ready) | Two "Ready" rows for one area; #6901 and #6955 closed | 🟠 | Merge or close CR-923/CR-925 now that SE-4's pieces merged |
| P-1027 | Opener App gets Checks: write | Done in the browser (row text) | Done; the follow-up check of reviewer-gate's run not seen | 🟢 | — |
| P-1028 | Reword 11 records (QA-451 … QA-140) | QA140-RELEASE-NUMBER m7019; QA-451 closed. **RECORDS-REWORD-1214 (CR-1106 Not shaped): 9 of its QA rows are still open** (QA-592, 480, 500, 513, 755, 1083, 1084, 1145, 381) | Records row parked 3 days | 🟠 | One records lane; it is small |
| P-1029 | Six bug answers (QA-274, 115, 332, 612, 696, 265) | m7013, m7010 (QA115), m7015, m7008/m7191, m7011 (QA696 part 1); BL QA696-OTHER-SENDERS; QA-696 still open | Five of six done; QA-696 part 2 open with a row | 🟢 | — |
| P-1030 | Money uses the firm's local day (QA881-FIRM-DAY-MONEY) | m7012; payments/ledger follow-up row (BL "Firm's local day for payments"); open #7021 | Main part done; follow-up records PR #7021 open since 14 Dec | 🟠 | Merge or close #7021 |
| P-1031 | One decision at a time; X-Bulk-accept later | QA-241 closed; X-Bulk-accept CR-1238 | Later by decision | 🟢 | — |
| P-1032 | QA-168 and QA-324 settled from IRCC sources | BL IRCC-FACTS-168-324 (CR-1290 Not shaped). #7023 (the built answer) closed 16 Dec: "restarts after QA-1241-FIX … reaches main". **QA-1241-FIX reached main on 16 Dec**, but #7023 was not reopened | Restart condition met; no lane | 🟠 | Reopen #7023 or start the row |
| P-1033 | XFA tool research and census first; engine patches held until the founder decides build/buy/extend | m7038 (survey), m7034 (census); x7047 follow-up closed | Research done; **the founder's build/buy/extend decision is not recorded** (fast-follow line 2 still calls it "P-1029", the old number) | 🟠 | Put the decision to the founder through the desk; fix the number in fast-follow |
| P-1034 | No standby; auto-compact with a hand-over file (P1034-COMPACT) | Open #7182 (since 15 Dec), **still titled "P-1030"** although the row says the text moves to P-1034 before merge; no BACKLOG row P1034-COMPACT; partly overtaken by P-1043 | Rename not done; may be stale | 🟠 | Re-read #7182 against P-1043; rename it or close it with a reason |
| P-1035 | Remove throughput-only caps (CAPS-REVIEW) | m7358 (17 Dec 07:42 IST) | **Register CR-1151 says Not shaped** | 🟠 | Mark Done with #7358 once the caps inventory check passes |
| P-1036 | A + B as one change; desk closes #6908, #7009, #7320 | CI-SPEED-3 m7373; closures done | Done, but see P-1011 and P-1015 for the carries | 🟢 | — |
| P-1037 | FILM-PIN; SYNC-3-COMMITS; switch-state fixes | CAPS-REVIEW part m7358. FILM-PIN (CR-1124) and SYNC-3-COMMITS (CR-1125): Not shaped, no PR | (b) done; (a) and the sync line not started | 🟠 | Owner and date; FILM-PIN matters only if Film 1 still records from a local copy (see line 7) |
| P-1038 | AI narration voice (NARRATION-VOICE-OPTIONS) | BL row; CR-1221 Not shaped; no PR | Film 1 gate line 8 depends on it; no lane | 🟠 | Start the evidence lane; the founder's pick is needed before recording |
| P-1039 | Film 1 opens on a real staging sign-in (FILM-STAGING-SIGNIN) | m7376, m7384 | **Register says Done**; its Done-when ("hand-run video matches the film copy") has no evidence on main | 🟠 | Link the hand-run video or its check, or set it to In flight |
| P-1040 | Corporate slice: CORP-NAV, CORP-FILTERS, CORP-GOLDEN | m7387, m7383; CORP-GOLDEN CR-1129 Not shaped; follow-ups CORP-NAV-NITS and CORP-FILTERS-MINORS | Golden data for Film 2 not started | 🟠 | Owner and date for CORP-GOLDEN |
| P-1041 | Film 1 recorded when FILM-1-READY is all true | BL FILM-1-READY (30 lines; section B) | Gate open | 🟢 | — (lines judged in section B) |
| P-1042 | Bug-discovery exit rule; six sweeps; counts in discovery-rounds.tsv | BL DISCOVERY-EXIT and sweep rows; `qa/discovery-rounds.tsv` has round 1 only (16 Dec) | No round 2 since 16 Dec; rows "Not shaped" in register | 🟠 | Schedule round 2 on today's main |
| P-1043 | Fresh desk and Lead every morning; no standby | Rule in force (STATE Lead list); 2 skill files name it. The founder-merged PR for the skill and night-list.py changes: **no row, no PR found** | Skill and check change owed | 🟠 | Row or PR for the P-1043 skill and night-list.py change |
| P-1044 | Prices Option B (PRICING-APPLY) | BL PRICING-APPLY ("ready"); research m7517 | **Register: Not shaped**; BACKLOG: ready; no PR; FILM-1-READY line 14 needs it | 🟠 | Start the lane; fix the register status |
| P-1045 | Demos, tours and films on staging only; staging looks like the product | BL STAGING-GOLDEN-CASE (Not shaped), STAGING-RESET-PROVINCIAL m7521, DEMO-READY (qa m7520) | Golden case on staging not started | 🟠 | Owner and date for STAGING-GOLDEN-CASE |
| P-1046 | Staging people are plus-aliases (STAGING-PRODUCTION-READY) | o7522 (draft, waits for the founder's Ready); BL STAGING-PEOPLE-CLEANUP (b5b only) | In flight | 🟢 | — |
| P-1047 | Sample badges hidden on staging (STAGING-RECORDING-CONFIG) | BL row (#7582 batch); CR-1268 Not shaped; no PR | Not started; gate line 13 | 🟠 | Owner and date |
| P-1048 | Film 1 names on staging | Part of o7522 | In flight | 🟢 | — |
| P-1049 | SALES-ROLE after Film 1 | o7540 (paused by P-1065) | Parked by decision | 🟢 | — |
| P-1050 | Demo firm "Maple & Harbour" | Part of STAGING-FIRM-BY-HAND | See P-1051 | 🟢 | — |
| P-1051 | Build the demo firm by hand; replay only after | BL STAGING-FIRM-BY-HAND (CR-1265 Not shaped), STAGING-HUMAN-REPLAY; STAGING-FIRM-DEMO-DATA void (m7561) | Hand walk not started (no PR) | 🟠 | Owner and date; gate line 19 |
| P-1052 | Every look sign-off is the founder's | Rule; RULES index | In force | 🟢 | — |
| P-1053 | Public pages say "Under review" (PUBLIC-TRUST-STATUS) | BL row; CR-1210 Not shaped; no owner field beyond "screens" | Not started, no date | 🟠 | Owner and date |
| P-1054 | Enforcer every 30 min until the switch | Founder's scheduled task (not readable here); **`.claude/skills/enforcer/SKILL.md` still says every 15 min** | Skill text contradicts the decision | 🟠 | Confirm the task cadence with the desk; note the exception in the skill (founder merge) |
| P-1055 | Sonnet 5.5 for read-only explore and qa write-ups | Rule; RULES index | In force; no skill names it | 🟢 | — |
| P-1056 | Keep Lead 8 | Superseded by P-1069 | Overtaken | 🟢 | — |
| P-1057 | Cut list cancelled except P-1054/1055 | Rule | In force | 🟢 | — |
| P-1058 | Switch Fri 05:00 | Replaced by P-1064, then P-1068 | Overtaken | 🟢 | — |
| P-1059 | Aesthetics bar (colour, elevation) | UI-SHELL-POLISH concept m7537 and addenda m7559 | Concept only; build and founder OK owed (see P-1063) | 🟠 | Same fix as P-1063 |
| P-1060 | Tabs never switch on scroll; tab state in URL | o7534 UI-BAR-ENFORCE; o7546 UX-IA | In flight | 🟢 | — |
| P-1061 | Every lane logs faults it sees in passing | Rule (RULES index). **No lane skill names it** (0 hits in `.claude/`) | Rule not wired into the brief/skill | 🟠 | Add one line to the /next, /qa and screen-concept briefs (founder merge) |
| P-1062 | LIVE-CONNECTIONS step 0 inventory of every outside service | m7539 (steps 0-1); o7562, o7577 | In flight | 🟢 | — |
| P-1063 | Records-only tab row; ≤3 tabs on film | UI-SHELL-POLISH **register says Done from the concept PRs only**; SETTINGS-NO-TAB o7572; UI-BAR-ENFORCE o7534 | Build not merged; founder look OK (P-1052) not recorded | 🟠 | Set UI-SHELL-POLISH to In flight until the build merges and the founder's OK is recorded |
| P-1064 | Switch at 15:00 | Replaced by P-1068 | Overtaken | 🟢 | — |
| P-1065 | Focus plan: three tracks; pauses | Rule; rows named in it | In force (partly lifted by P-1069) | 🟢 | — |
| P-1066 | Staging reset run now | Run 50019340035 (row text) | Done | 🟢 | — |
| P-1067 | Social sign-in now, best practice | BL SOCIAL-SIGN-IN; o7580 (design), o7585 (cdk) | In flight | 🟢 | — |
| P-1068 | Switch at 98% | Rule | In force | 🟢 | — |
| P-1069 | FULL POWER 16:00-21:45; Lead 9 | STATE; lanes F1-F8 in Mac-only side notes | In force | 🟢 | — |
| P-1070 | One tracker | claude.ai artifact (STATE link); register rebuilt on b5b only | Register on main is the 10 Dec build | 🟠 | Merge #7582 / b5b so the tracker's source is on main |
| P-1071 | Fast lane today only | Rule; #7373 merged first (15:58 IST) | In force (17 Dec only) | 🟢 | — |
| P-1072 | Tracker: Done / this week / after R1; 288 rows flagged | Register b5b; STATE "669 open rows' dates passed: re-dating owed" | Re-dating not done (see C2) | 🟠 | Re-date or flag each row by item, as P-1072 says |
| P-1073 | Sign-in landing fixed today (SIGNIN-LANDING) | BL row on b5b only (no PR for b5b); lane SIGNIN-LANDING-FIX running; no app PR yet | In flight; record not on main | 🟠 | Open the b5b records PR |
| P-1074 | Basics sweep, four lanes | BL BASICS-SWEEP on b5b only; no PR yet | In flight; record not on main | 🟠 | Same as P-1073 |
| P-1075 | Social sign-in choices (tid + sub; TOTP stays; desk does one Google round trip) | BL SOCIAL-SIGN-IN; o7580, o7585; row on b5b only | In flight; record not on main | 🟠 | Same as P-1073 |

## B. FILM-1-READY lines 1 to 30 (BACKLOG on b5b; lines 11-29 also in #7582, line 30 only on b5b)

| Line | What must be true | Where it lives | Status read | RAG | Fix |
|---|---|---|---|---|---|
| 1 | No open Blocker/Major on a filmed screen | qa/BUGS.md | 0 Blocker; 11 Major open, at least 5 tagged film-path (QA-1340-1343, QA-1363) | 🟠 | Fix or re-scope each film-path Major |
| 2 | #7351 merged | m7351 (16 Dec) | True | 🟢 | — |
| 3 | Stray-address fixes merged for every filmed area | QA-1340-1343 still open (QA-1343 narrowed by #7471) | Not true yet | 🟠 | Name the PR for each open Major |
| 4 | NIGHTLY-J22-BRANDING merged if filmed | Row closed 17 Dec as a duplicate of #7285 (merged) | True | 🟢 | — |
| 5 | FILM-STAGING-SIGNIN merged and hand-run video matches | m7376, m7384; video match: no evidence | Half true | 🟠 | Link the video check |
| 6 | One green nightly after those merges | No row or owner; not read here | Unknown | 🟠 | Name the nightly run when it is green |
| 7 | Recorder passes on a quiet Mac | **Contradicts lines 18 and 20 and P-1045** (record on staging, not local) | Line is out of date | 🟠 | Rewrite or void line 7 (and FILM-PIN's scope) |
| 8 | Narration voice chosen | NARRATION-VOICE-OPTIONS: no lane, no PR | Not started | 🟠 | Start it; it needs the founder's pick |
| 9 | Investor-eyes sweep PASS with 0 Majors | Last run FAIL (m7393, 16 Dec); not re-run | Not true | 🟠 | Re-run after the Majors close |
| 10 | #7473 merged and QA-1363 retest passes | m7473 (17 Dec 11:51 IST); **QA-1363 still open in qa/BUGS.md** | Retest owed | 🟠 | qa retest of QA-1363 |
| 11 | Logo and Work go Home (NAV-HOME-FIX) | o7525 (queued) | In flight | 🟢 | — |
| 12 | Home shows "1 of 7" correctly | **No work row and no PR name it**; only this gate line | No owner | 🟠 | Name a row or PR, or merge it into NAV-HOME-FIX |
| 13 | No fake names, emails or Sample banner on staging | o7522 (draft); STAGING-RECORDING-CONFIG not started | Part in flight | 🟠 | See P-1047 |
| 14 | Option B prices on /pricing | PRICING-APPLY: no PR | Not started | 🟠 | See P-1044 |
| 15 | Real sign-up works | m7533 (PF-5cog), m7523 (SIGNUP-SOON) | Merged; qa proof not seen | 🟢 | — |
| 16 | No simulated person: content staff sign in as themselves | No work row of its own (STRAY-SIGNIN-GATE m7491/m7547 is related) | Unclear | 🟠 | Name the row that proves it |
| 17 | Staging sweep re-runs after the fixes | No row, no owner | Not scheduled | 🟠 | Give it to qa with a trigger |
| 18 | Recorded against staging | RECORDER-ON-STAGING m7536 | Ready | 🟢 | — |
| 19 | Firm built by hand (STAGING-FIRM-BY-HAND) | Row, no PR | Not started | 🟠 | See P-1051 |
| 20 | RECORDER-ON-STAGING merged and dry run passes | m7536; dry-run evidence not seen | Half true | 🟠 | Link the dry run |
| 21 | UI-SHELL-POLISH merged and founder's look OK | Concept merged only; build not merged; no OK recorded | Not true | 🟠 | See P-1063 |
| 22 | No untrue billing advice on a filmed screen | BILLING-NO-CUSTOMER m7530 | Merged | 🟢 | — |
| 23 | OPEN-CASE-REAL if a case opens on camera; ≤3 tabs | OPEN-CASE-REAL: row, no PR; SETTINGS-NO-TAB o7572 | Not started / in flight | 🟠 | Owner and date for OPEN-CASE-REAL |
| 24 | Gmail connect and a real email filed | o7562, o7577 (queued) | In flight | 🟢 | — |
| 25 | Google Calendar busy times block slots; booking lands | No row or PR names this step (LIVE-CONNECTIONS covers Meet and Gmail) | No owner | 🟠 | Name the row or PR |
| 26 | Client confirmation carries the Meet link | o7562 | In flight | 🟢 | — |
| 27 | SES sign-up email arrives; person signs in | m7533; arrival proof not seen | Half true | 🟠 | Link the proof run |
| 28 | Stripe test checkout → plan active | m7530; FILM-BILLING-WALK o7552; PRICING-APPLY not started | Part in flight | 🟠 | See P-1044 |
| 29 | Google connect on camera with one honest caption ("the founder decides") | **No decision row or question to the founder found** | Decision owed | 🟠 | Put the caption question to the founder through the desk |
| 30 | SIGNIN-LANDING merged | Lane running; row on b5b only | In flight | 🟠 | See P-1073 |

## C. Register and records findings (whole-register)

| # | Finding | Evidence | RAG | Fix |
|---|---|---|---|---|
| C1 | The register on **main** is the 10 Dec build (CR-001 to CR-906; newest decision P-988, newest PR #6229). Everything from 10 to 17 Dec is tracked only by the unmerged rebuild (#7582 / b5b). | `design/completion-register.md` header on main vs b5b | 🟠 | Merge #7582 and b5b; rebuild the register at each records batch |
| C2 | About 60 rows from 13-17 Dec carry the same placeholder date "shape by 14 Dec 11:00 IST re-forecast", and new In-flight rows carry "est. 11 Dec 20:00 IST". These are defaults, not plans; STATE counts 669 open rows past their date. | e.g. CR-1188 PRICING-APPLY, CR-1209 SALES-ROLE (b5b register) | 🟠 | Fix `build.py`'s default ETA; re-date per P-1072 |
| C3 | "Done" set from a matching PR title, though the work is not done: SEC-3 (CR-1020; #7181 says "SEC-3 NOT MEASURED", STATE SEC 3/5), UI-SHELL-POLISH (CR-1203; concept only), FILM-STAGING-SIGNIN (CR-1126; video owed), CI-SPEED-3 (CR-1150 cites #2756 from 21 Nov). | b5b register; PR titles | 🟠 | Done only with the row's Done-when evidence (the method limit in the README) |
| C4 | "Not shaped" on rows that are fully shaped (PRICING-APPLY "ready") or already done (QA-1240-FIX, QA-1241-FIX, CAPS-REVIEW). | CR-1116, CR-1117, CR-1151, CR-1188 | 🟠 | Read BACKLOG's own Ready/Done words and merged PRs that name the QA number |
| C5 | R1.98 reads **Works** in qa/CAPABILITIES.md and STATE says 110/110. But LMIA-VERIFY (`qa/lmia-verify-2026-12-16.md`, 16 Dec) found **0 of 23** P-992 Must LMIA items built, 2 partly and 21 missing. R198-REOPEN (CR-1139) has no lane. | qa/CAPABILITIES.md:180; LMIA-VERIFY table | 🟠 (high) | qa re-tests R1.98 now; tell the founder that 110/110 depends on it |
| C6 | Duplicate rows for one thing: PIPE-READER-ID (CR-748, CR-787), FOUNDER-VIEW (CR-771, CR-790), SE-4 (CR-923, CR-925), PIPE-CODEQL (CR-751 Done and CR-788 Founder step), GJ14 (CR-418, CR-422, CR-1030, CR-1235), GJ10/GJ11/GJ15 (CR-1031 shared). | b5b register | 🟠 | Keep one row each; link the others as "same as" |
| C7 | Decision-row text: P-1005 and P-1006 have the Impact text inside the Date cell. P-1071 to P-1075 give founder times (16:2x-16:5x IST) later than their own commit (16:05 IST) and the clock at this read (16:13 IST). | DECISIONS.md on b5b | 🟠 | Fix the cells; take times from `TZ=Asia/Kolkata date` |
| C8 | Records waiting on the founder or idle for 2-3 days: #7182, #7064, #7000, #6999 (pipeline, since 14-15 Dec), #6677, #7371, #7319, #6987 (deps), #7021, #7379, #6527, #7039, #7057, #7464. | Open PR list, updated_at | 🟠 | One line per PR in the founder batch: merge, close, or a date |

## D. Founder asks A615 to A638 (STATE and its history files)

| Ask | What | Where it lives | RAG | Fix |
|---|---|---|---|---|
| A615 | Clear his top 10; plan everything after the 110 | post-110-plan (#6225); "open until his top 10 is clear" | 🟠 | Tick it or say what is left |
| A616 | Persona registry on staging | STAGING-PERSONAS m7502; P-1046 | 🟢 | — |
| A617 | Gmail test folder | Done | 🟢 | — |
| A618 | AI-worker strategy research first | Register AI track (CR-855-865); fast-follow gap 2 "AIW: no BACKLOG row" | 🟠 | Shape the research row before the AI-worker phase (P-1072) |
| A619 | Production, clean-up and extra requirements visible in the plan | Register tracks | 🟢 | — |
| A620 | Plan 12 Dec; 10 lanes | `design/day-plan-2026-12-12.md` | 🟢 | — |
| A621 | CI recommendations | = P-1004 | 🟠 | See P-1004 |
| A622 | Copilot: keep while it lasts | Rule | 🟢 | — |
| A623 | AWS steps for #6561 | Done | 🟢 | — |
| A624 | BoldSign gate row | Not on STANDARDS (see P-1005) | 🟠 | See P-1005 |
| A625 | No spend until funding | = P-1006 | 🟢 | — |
| A626 | Restore drill | Done (deploy/evidence/restore-drill-2026-12-12.md) | 🟢 | — |
| A627 | Video only when 110 Works, UI done, 15 GJ | Overtaken by P-1041 (FILM-1-READY) | 🟢 | — |
| A628 | 24-hour autonomy | Day passed | 🟢 | — |
| A629 | Production-like Sample data | Overtaken by P-1045/P-1051 | 🟢 | — |
| A630 | PL-22a audit to best practice | UI 26/28; PL-22c, PL-11b left | 🟠 | Dates for PL-22c, PL-11b |
| A631 | K5 then K4 | PL-22-K5 merged (#6823, #6660), K4 merged | 🟢 | — |
| A632 | M2-M4 proven by 14 Dec 11:00 | Missed (GJ 13/15, UI 26/28, SEC 3/5); no new date | 🟠 | Re-date |
| A633 | Aggressive plan with monitoring | In progress | 🟢 | — |
| A634 | Vendor audit gaps fixed | Stripe and WAF-staging rows merged; RDS-ROTATION o7057 (draft since 14 Dec), RDS-OWNER o7039 idle | 🟠 | Owner and date for #7057, #7039 |
| A635 | Switch decision | Overtaken by P-1068 | 🟢 | — |
| A636 | Lab review: every finding fixed (LAB-04 … LAB-P3) | 8 rows (m7500); **no PR for any of them**; P1-P3 founder answers owed | 🟠 | Put P1-P3 to the founder; date the rows |
| A637 | Enforcer for every desk-audit mistake | ENF-DESK-AUDIT row (m7500); no PR | 🟠 | Owner and date |
| A638 | FULL POWER; social sign-in; switch at 98%; one tracker | P-1067-P-1070 | 🟢 | — |

## E. Earlier 10-11 Dec decisions (P-988 to P-999), outside the P-1000 list but inside "10 Dec to now"

Only the points that bear on "nothing dropped" are listed. Rows not named here were in force or overtaken, as far as this read shows.
* **P-992 (2) LMIA Must** (22 rows, due Mon 14 / Wed 16 Dec): 21 of 23 are missing; see C5. 🟠 (high).
* **P-990 E1** (the essential split, due at the 14 Dec 11:00 re-forecast) and **D3** (clean-up stage A Tue 15 Dec, stage B Sat 19 Dec): no outcome found on main (fast-follow line 25 agrees for E1). 🟠
* **P-999** (all UI rows by Thu 17 Dec; security pack by Tue 15 Dec; sign-off 21-22 Dec): the 17 Dec UI date and the 15 Dec security date are missed (UI 26/28, SEC 3/5), with no new date recorded. 🟠
* **P-998** (the requirements register is the single source, enforced by the brief gate and check-docs): its enforcement was not read here. Not judged.

## Questions this audit could not settle (also posted on the PR)

1. P-1017 (agents' own GitHub account): is it still wanted? If yes, it needs a row. If not, the founder's drop needs a line.
2. FILM-1-READY line 7 (recorder on a quiet Mac) against lines 18/20 and P-1045 (record on staging): which one stands?
