# Round 2: what is only on this Mac (read-only check, 18 Dec 2026)
Reference: origin/lead/2026-12-18-l21 (019f1c497c, contains origin/main 05cf50c940). No fetch made.
Method: notes by 6-word phrase overlap against 15,616 text files, then a full read of every note not matched, then searches for the key facts. Branches and stashes by exact file content (blob hash) against everything reachable from origin's branches, then by added lines.
Verdict words: present / superseded (by) / partly missing / MISSING / private.

## a) Notes (51 files, plus the artifacts export)
| Note | Verdict | Where, or what is lost |
|---|---|---|
| start-lead17-* (2), start-lead19-* (5) | present | design/briefs/switch-2026-12-18/, 100% |
| b-qa-1420, b-qa-1421, b-qa-retest-majors (.js), bbb.json, r7630.json, q.js | present | the same briefs, wrapped for pasting; only a standard last line differs |
| est.json, desk6-brief-estimation-framework.md | superseded | branch claude/estimation-standard (ESTIMATION work, pushed) and RESUME section 6 |
| sessions-live.json | superseded | a session snapshot of 15:24, lane list in RESUME section 6 |
| desk6-handover | partly missing | table copied into RESUME section 6. Lost: last line (16:0x): queued runs are not a machine shortage (measured), likely concurrency groups plus CodeQL; proposal to run CodeQL only on main and nightly |
| desk6-open-work-0820, founder-desk-inbox, one-plan | superseded | lead17 speed plan, RESUME section 6, STATE |
| desk6-gj-shortcuts-audit | present (summary) | BACKLOG GJ-RESCORE-SCREENS, HUMAN-ONBOARDING-JOURNEY, NO-TRIGGER-OFF-SQL, STAGING-NO-SEED-DEMO; P-1100 |
| desk6-daily-journeys-audit | MISSING | which everyday journeys have no staging walk, which were put off to Mon 21 Dec (role change, refunds and trust have no screens, search, export, phone, timeout) |
| desk6-diagnostic-evidence | MISSING | measured evidence behind P-1093: fast-lane result, daily merges and lead times, stage waits, batch failure rates, open work by stream |
| lead14-flow-diagnostic | MISSING (decision present) | the analysis P-1093 cites, and the rule-by-rule enforcement design. Decision text, 33-41% and 2.2 h figures are in the repo |
| staging-signing-rail | present | BACKLOG STAGING-SIGNING-RAIL and STAGING-STAND-IN-SIGNING |
| snapshot-1218-result | present on origin/claude/snapshot-1218 (PR 7669), not on main | Everything checked is in its diff page |
| lead11 answers-7620 + QA-1395 brief | superseded | branch/PR body claude-staging-no-picker-qa1395 |
| lead11 briefs cs-98s1a, cs-d6-w3k, j64, staging-wall-user | superseded | built; PR bodies and focus-list.md; wall-user fix is pushed on claude/staging-wall-user-one-line, not on main |
| lead11 film1-reforecast | superseded | evidence/scope-and-films-2026-12-18.md, P-1107 |
| lead11, lead12, lead13 handovers | superseded | later hand-overs, focus-list.md, STATE history |
| lead12 briefs 7617-red-fix, setup-drift-and-enf943 | superseded | 7617 and 7641 merged (per Lead 14's note); PR body claude-setup-drift-enf943 |
| lead13 briefs basics-audit, fix-7659, signup-no-email/show-password | superseded | qa/audits/basics-2026-12-18.md, PR bodies, BACKLOG rows |
| lead13-briefs-0630 | partly missing | all run or replaced except L13-9 STOP-HOOK-ENFORCER: no row, and stop-check.sh has no such skip |
| lead13-founder-answers | superseded | diff page on PR 7669; scope-and-films page |
| lead14 addendum, enforce-finish-first, google-verify, nightly-red, reviews-0720, bug-bulk-exception | superseded | scope-and-films "Film plan v2", BACKLOG/PRs, google-verification-pack, PR bodies, P-1094 |
| lead14-briefs-bug-batches | superseded | lead17 speed plan, bug-clusters report |
| lead14-brief-staging-logins-page | superseded | BACKLOG TRY-PAGE-WHOS-WHO. Holds no credential |
| lead14-handover | partly missing | rows it says are owed and that do not exist: GJ10-PACK (gj-packs.json has no GJ10), PORTAL-TODO-ORDER, STRIPE-PRICES-V2 (named only in a PR body) |

### Artifacts export (about 234 MB, only on this Mac)
RESUME section 6 item 11 says the files go to design/briefs/switch-2026-12-18/artifacts/. That folder does not exist on the reference.
| Export | Verdict |
|---|---|
| one-pager v5.1, requirements v5.2, lab-business-review | present under product/reference/ and design/ (only the page's opening line differs for the first two) |
| ui-shell-look | 27 images identical on GitHub; only the small index page is local |
| release1-tracker | only here: page body, dataset list, 14 CSVs. triage_all is mostly in r1-triage-2026-12-17.csv |
| screening-room | local export; its index says videos also sit in the separate Production Lab folder (not checked) |
| try-it-now/index.html, staging-personas/index.html | private: file names only, belong in the private repository |

## b) Local branches with commits on no remote (16)
| Branch | Commits | Last | Verdict |
|---|---|---|---|
| claude/blissful-lamport-bazwku | 1 | 6 Nov, merge of main | nothing unique (clean merge) |
| claude/qa-2026-11-05-gate-a-3e7f5b | 2 | 6 Nov, merge of main | nothing unique |
| lead/2026-11-03 | 1 | 3 Nov, merge of main | nothing unique |
| lead/2026-12-01 | 1 | 2 Dec, merge of main | nothing unique |
| lead/2026-12-06-lead42a | 1 | 6 Dec, merge of main | nothing unique |
| lead/2026-12-06d | 1 | 6 Dec, merge of main | nothing unique in the local commit |
| lead/2026-12-06h | 10 | 6 Dec, merges of main | nothing unique |
| lead/2026-12-07-lead43b | 1 | 7 Dec, merge of main | nothing unique |
| claude/qa-2026-11-08-c77-gaps | 11 | 9 Nov, merges of main | nothing unique (one merge only removed conflict markers) |
| claude/ci-and-lists | 2 | 6 Nov, P-376 (3) | on main (git cherry) |
| claude/ci-and-lists-lead | 1 | 6 Nov, P-376 (3) | on main (git cherry) |
| claude/zealous-shamir-552f9d | 2 | 26 Oct, forms Pass A + B | every file version is in GitHub history; since changed on main |
| lead/2026-11-30 | 3 | 1 Dec, RULES P-881/P-882 | every file version is in GitHub history |
| lead/2026-11-04-lead1-handover | 2 | 4 Nov, records | records are on GitHub; only tools/add-automode-rules.py (25 lines, founder-run settings helper) is only here |
| claude/ck-2-pipeline-heartbeat | 1 | 17 Nov, "wip: CK-2 heartbeat (local, not pushed)" | exact draft only here (4 files); superseded: a later heartbeat was pushed and removed on 3 Dec |
| claude/pipeline-ci-selftests | 1 | 3 Dec, ci self-tests only when tools change | ONLY HERE: ci.yml change, 48 lines added; not found on main |

## c) Stashes (17)
| Stash | Made | Branch | Files | Verdict |
|---|---|---|---|---|
| 0 | 18 Dec 15:52 | lead/2026-12-17 | enforcer SKILL.md, enforcer.sh | on GitHub history; main has newer |
| 1-5 | 18 Dec 10:05, 09:50, 09:34, 09:04, 08:34 | lead/2026-12-17 | state/items.json | one status entry, RESET-SIX-TIMING (PR 7652); BACKLOG has the row; safe |
| 6 | 18 Dec 08:04 | lead/2026-12-17 | BACKLOG, DECISIONS, RULES, STATE | on GitHub history; all rows present |
| 7, 8 | 18 Dec 07:20, 07:19 | lead/2026-12-17 | DECISIONS, RULES, rules index | on GitHub history; P-1094, P-1095 present |
| 9 | 18 Dec 07:04 | lead/2026-12-17 | state/items.json | as 1-5 |
| 10 | 18 Dec 06:09 | lead/2026-12-17 | usage-log.tsv, items.json | one meter line (71%, 06:08) only here; trivial |
| 11 | 29 Nov 13:02 | lead/2026-11-27-lead5 | 4,012 changed (mostly deletions) + 34 untracked | tracked changes all on GitHub; 11 untracked files only here (below) |
| 12 | 1 Nov 18:37 | lead/2026-11-01-domain | 27 | test by-products only (26 versions not on GitHub) |
| 13 | 30 Oct 13:01 | lead/2026-10-30-l10 | 29 | test by-products only (27) |
| 14 | 30 Oct 11:00 | lead/2026-10-30-l10 | 28 | test by-products only (27) |
| 15 | 26 Oct 10:27 | lead/2026-10-26 | end-to-end-map-2026-10-26.html | this version only here; the same page is on GitHub (commit 0870039b82) with later versions |
| 16 | 26 Oct 08:52 | lead/2026-10-26 | 91 + M3 challenge.md | challenge on GitHub; the rest are screenshots and check output |

Stash 11, only here: reports/"Automated human like app testing.md" (27 KB, 22 Nov) and its 5 research_notes files (89 KB); design/g1-before-g2-2026-11-28.html (43 KB); an earlier version of reports/lab-progress-2026-11-29.html (a version is on GitHub under history/lab-2026-12-06/); scratch lists ids.txt, q.txt, repos.txt.

## Untracked files in the working folder
| Item | Verdict |
|---|---|
| domain/requirements-2026-12-18/ (82 files) | identical, file by file, on origin/claude/snapshot-1218 (7e8fbbadd7) |
| evidence/requirements-2026-12-18/ (6), requirements-diff-2026-12-18.md, the PR body (1) | identical on the same branch |
| None of these 90 files is on main or the Lead branch yet | safe while that branch exists |
| state/ check files (8, incl. github-meter) and 3 .claude settings backups | only here; machine output and backups. Not opened for content except the small check stamps |

## Not checked
The private repository (no copy here); live GitHub PR pages; claude.ai pages; other notes folders (77 more on this Mac); whether the Production Lab videos still exist.
