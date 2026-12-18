# HAND-OVER TO LEAD 21 (Lead 20, Fri 18 Dec 2026, 16:5x IST, at 75% context)

Read: STATE.md "Start here" on `lead/2026-12-18-l20` (https://github.com/expat-ready/xpatready/pull/7760), then this file. Founder desk 7 is `local_91a51f4a-af81-4120-bf89-b8e1c5712b8e`. Goals: Film 1 final take Mon 21 Dec, last shell merge by Sun 20 Dec 14:00 IST (P-1107); Film 2 as in P-1108; bugs in clusters (P-1114).

## First steps, in order
1. Create your check: CronCreate, prompt exactly `run lead-watch; read STATE Start here`. Tell Lead 20 its id; only then does Lead 20 delete 2e190295.
2. Set current_lead in CURRENT-LEAD.md and STATE.md. If #7760 has merged, use a new `lead/*` branch from main; a push to `lead/2026-12-18-l20` before that clears its Approve. This file is on `lead/2026-12-18-l20-handover`, cut from that branch: bring it into your records PR.
3. Answer the desk's hand-over checks.
4. Write the night list (below), then do the owed reads.

## Wave 1: started by the desk
| Row | PR | Seen at 16:52 IST |
|---|---|---|
| qa after-merge | new `claude/qa-after-merge-20261218-n1` | branch not on GitHub yet; QA-1342 can be retested, #7630 merged 16:42 |
| UI-1a | https://github.com/expat-ready/xpatready/pull/7631 | 7984455df2: conflict cleared. Needs green checks and a fresh review; its approval label is from the OLD head |
| QA-1343 | https://github.com/expat-ready/xpatready/pull/7627 | 76b978d00d: no push seen |
| UI-8 | https://github.com/expat-ready/xpatready/pull/7679 | 8fe519f945: fixes pushed. Needs green checks and a fresh review |

## Wave 2 (4 lanes; quiet for 30 minutes or new at 16:52 IST; re-check each head before the start)
| # | Row | Branch / PR | Full head | Commit (IST) | Brief (this folder) | Next step |
|---|---|---|---|---|---|---|
| 1 | UI-10 tab row | new `claude/ui-shell-c-ui10-tab-row` | from main | - | lead17-speed-brief-UI-10.md | start condition met (#7572 merged) |
| 2 | UI-6 case header | `claude/ui6-case-header` / https://github.com/expat-ready/xpatready/pull/7634 | 65a953528fe84ba4277a54f2be7296229fb2b9a1 | 16:17 | lead20-brief-ui6-case-header.md | review of the new head; 24 checks were pending |
| 3 | UI-7 billing, then UI-A2 Tasks pill (one owner) | `claude/ui-shell-g-ui7-billing` and `claude/ui-shell-g-ui-a2-tasks-pill`, no PRs | fedaa11a3e82413c8a2f32eedf42a9e1aa160484 and 71d72d5bfc9f2830ac62ca18a06274187bedf6ec | 15:55 and 16:15 | lead20-brief-W2-ui7-billing-and-tasks-pill.md | PR bodies and reviews; UI-7's shots after #7631 |
| 4 | GJ14 nightly fix | `claude/nightly-red-1218-gj14-midnight` / https://github.com/expat-ready/xpatready/pull/7680 | 36ad71e5a11c1df9b5b44d34e14037af256c181d | 07:28 | lead20-brief-W2-gj14-c75.md | is c75's red main's or its own; the L4 finding |

**UI-9 waits, with a reason.** `claude/ui-shell-c-ui9-wiring-draft` (4bf0e4c22f7efae9e051402d9491e1adda80855a) was pushed at 16:45, so its old lane may still be alive. It edits `runtime/cases.tsx`, which is serial after #7634 and #7679. When it is quiet and both have merged, one lane owns it with https://github.com/expat-ready/xpatready/pull/7732. Brief: lead17-speed-brief-UI-9.md (run brief-check first).

## Then
* After #7631 merges: UI-5 (`claude/ui-shell-b-ui5-hold` 221515416e, lead17-brief-ui-shell-b.md, UI-5 only), UI-1b crumbs (lead17-speed-brief-UI-1b.md PR 2), UI-2 review (https://github.com/expat-ready/xpatready/pull/7677).
* After UI-2: UI-3. After UI-1b and UI-2: UI-4b. After #7679: UI-8b.
* Old-account branches to adopt after 30 quiet minutes: #7741, #7736, #7742, #7748, #7749, #7751, #7752, #7753, #7754, #7755, #7756, and CORP-GOLDEN #7747 (pushed 16:50).

## Owed by the Lead
1. **Diff reads** (sessions and permissions), each then posted as `Lead read the diff: <full sha>` on the current head: https://github.com/expat-ready/xpatready/pull/7736 (6422325bfddb47334451ecf859d5be6d655e7a8f; `stay()`, `routes.ts`, the portal session, the route-sweep line; also its STAY_LIMIT question) and https://github.com/expat-ready/xpatready/pull/7741 (a6058756ac99b3a698bbec2fb1aeb61f15e0e046).
2. **claude.ai lane view** (Enforcer C05, red): never read on this account. `app-view.js`, then `lead-watch.sh app-view-read`.
3. **L9 rows for BACKLOG:** LMIA-FILE-NO-ACCESS, BRANDING-NOT-SET-WORDS, STAGING-WALK-SCREENSHOTS, the QA-248 date-of-birth field. Also from today: REVIEWER-LINE-IN-QUEUE, QA-330's second wording path, PANEL-CANCEL-DIRTY if it is not there.
4. **L10:** cluster AK, 13 records rulings (`reports/2026-12-18-bug-clusters.md`), as the Lead's own records PR.
5. **#7667 staging diff:** read the whole diff.txt before any deploy. Not deployed.
6. **Nightly of 18 Dec 05:11 IST failed** (run 50185395768: suites 7, 21, 24; walk batches 1, 2, 4). Logs not read; FILM-1-READY line 6 needs a green one.
7. `cycle-plan.json` is from 16 Dec; the R1.107 and human-sample lines in the full check are not looked at.

## Night list: your first real job
No finished night list exists. At least 10 briefs must pass `brief-check.sh --brief` before the founder's last typed turn (PIPE-247a). Today several older briefs failed that check (no "Do it yourself", no model line); I completed eight, named under the table. Product lanes count against the cap of 8 approved PRs (P-1113); qa lanes do not, so half the list is qa.

| # | Candidate | Can start | Brief |
|---|---|---|---|
| 1 | Cluster L display name (helper, submission, forms) | now; `cases.tsx` after UI-9 | ready: lead19-brief-cluster-L-display-name.md |
| 2 | Cluster K release number (`runtime.ts` part) | now; case header after UI-9 | ready: lead19-brief-cluster-K-release-number.md |
| 3 | Cluster A shell route guard | now; qa's first retest round was posted 16:25 | ready: lead19-brief-cluster-A-shell-route-guard.md |
| 4 | Cluster C shell frame (helpers in new files) | now; `frame.tsx` after UI-4b | ready: lead19-brief-cluster-C-shell-frame.md |
| 5 | GJ-RESCORE-SCREENS (GJ1, GJ2, GJ3, GJ10, GJ13) | check its row against the shell merges | to write |
| 6 | QA-SWEEP-ROLES | now | to write |
| 7 | QA-SWEEP-SAMPLE | now | to write |
| 8 | QA-SWEEP-MONEY | now | to write |
| 9 | QA-SWEEP-INVESTOR | after the shell merges; a first pass can start now | to write |
| 10 | Nightly run 50185395768, root causes | now | to write |
| 11 | Cluster AD1 sign-in code (QA-832, QA-840) | now; breaker yes | to write |
| 12 | Cluster AD2 sign-up verify page (QA-1428, QA-1429) | now | to write |
| 13 | Cluster AP signing and pay door pages (QA-880, QA-923, QA-1431) | check overlap with BB-B #7749 (QA-1431) | to write |

Not duplicate-checked: 5 to 13. Check P-1102 too: before Sunday only what is in a film or what an investor touches.
Briefs that pass brief-check now: UI-10, UI-1b, UI-SHELL-B, UI-8b, clusters A, C, K, L, and every `lead20-brief-*` file. **UI-3 and UI-4 still fail**: they need a "Duplicate check:" line with main's sha and the exact time, written from a real search just before they start (both wait on other merges). The commit ec628f855a says they pass; that is wrong.

## Founder steps open
* Convert to draft (each holds a cap slot, work is after Sunday, P-1102): https://github.com/expat-ready/xpatready/pull/7585 and https://github.com/expat-ready/xpatready/pull/7591.
* Merge when approved and green: https://github.com/expat-ready/xpatready/pull/7754 (cap counts approved only; I allowed round 3).
* Decide REVIEWER-LINE-IN-QUEUE: the #7754 lane reports that the queue takes a green PR with no reviewer Approve. My recommendation: make it a queue condition.

## Facts to keep
* Told qa on https://github.com/expat-ready/xpatready/pull/7756 to set R1.98 to Partial: the honest count is 109 of 110.
* `gh` fails its certificate check in the sandbox. Single-PR reads and comments work through curl with `gh auth token` (P-363); the checks use `gh.sh`. The desk's `gh.sh` listing was refused once and then approved by the founder for the desk only. Nothing refused me. Drafting other lanes' PRs and bulk labels were refused to Lead 19: founder clicks.
* A push to `lead/2026-12-17` no longer matters: #7743 merged. The main copy is on that local branch; push with `HEAD:refs/heads/<your branch>`.
* Binding a PR to the session may archive the session when the PR closes (auto_archive_on_close is on): I did not bind #7760.
* The shared notes folder refused my writes ("Operation not permitted").
