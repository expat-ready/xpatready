# The pipeline: one strategy (3 Dec 2026)

One page the founder can hold the whole system by. Rule: **built-in and proven first; custom only where nothing exists, and then small.** Evidence and detail: `../history/lab-2026-12-06/lab-audit-2026-12-03.md`, `pipeline-builtins-map-2026-12-03.md`, `lab-cleanup-checklist-2026-12-03.md` (the working list), `records-files-inventory-2026-12-03.md`.

## 1. The line, start to finish

```
Lead shapes a row → builder lane builds on a branch → opens a draft → marks it ready
   → GitHub runs the tests (ci)                               [GitHub, free]
   → GitHub runs the three text protections (pr-rules)        [GitHub, free]
   → Claude Approvals reads the policy file:                  [Claude Team]
        routine change      → approves
        risky change        → blocks until Claude Code Review passes (paid, per review)
        pipeline or policy  → blocks; the founder merges by hand
   → Mergify queues it and re-tests it on the newest main     [Mergify]
   → merged → demo updates → qa lane tests the capability → Works / Partial on the board
```

Nothing in that line is a script of ours deciding who may merge. Each arrow is a setting or a product.

## 2. Who does what

| Layer | Tool | Job | Cost |
|---|---|---|---|
| Rules on `main` | GitHub ruleset | Pull request required; `ci`, `pr-rules` and `Claude Approvals` must be green; no force push or delete | Free |
| Tests | GitHub Actions, GitHub's own machines | Build, types, test suites, migration safety, the kept protections | Free (public repository) |
| Security | GitHub secret scanning and push protection, CodeQL, Dependabot, dependency review | Secrets, known vulnerability patterns, vulnerable packages | Free (public repository) |
| Approval | Claude Approvals (policy file `.claude/approvals.yml`) | Decides approve / block by path; its review is tied to the exact commit | Evaluation cost so far US$0 |
| Independent review | Claude Code Review | Risky changes only, once when ready, again only on request after a fix | US$3.29 a review measured; US$1.99 a re-review |
| Second opinion (trial) | GitHub Copilot code review | One week, comments only, gates nothing; compared with Claude on the same changes | About US$0.25 (Lite) to US$1.50 (Balanced) a review |
| Queue | Mergify | Order, batches, re-test on newest main, migration slots | As today |
| Watching | Claude cloud scheduled task | One hourly check in place of three watchers | Plan usage |
| Status | GitHub Projects | Works / Partial / Not built per capability | Free |
| Building and testing | Claude Code lanes (Ultra account) | Builders, qa, Lead | Plan usage |

## 3. What kind of change gets what

| Change | Tests | Claude approval | Paid review | Who merges |
|---|---|---|---|---|
| Records, notes | yes | automatic | no | the queue |
| Ordinary app code | yes | automatic | no | the queue |
| Money, permissions and identity, destructive database change, public pages | yes | after review passes | **yes** | the queue |
| Pipeline, policy file, agent settings | yes | blocked | yes | **the founder** |
| Package updates | yes | automatic | no | Dependabot + the queue |
| Outside contributor | yes | not queued | — | a person |

## 4. What stays ours (small, and why)

Secrets and read-only-folder guard on push; personal-names check; bulk-delete guard; paid-AI switch guard; migration slots and safety; the suite runner until the tests move to standard runners; the document checks until the instruction files are restructured. Everything else custom is archived at tag `history/lab-2026-12` and leaves the tree.

## 5. Priorities, in order

| # | Priority | State (3 Dec) | Done when |
|---|---|---|---|
| 1 | **The switch**: gate on built-ins; approve-line, label, queue-gate route removed | Pull request #4684 open; nine faults found by review and tests, being fixed | Merged by the founder; ten product changes merge with no click from him |
| 2 | **Prove it end to end** | Part 1 passed (7 of 8 cases; 1 inconclusive) | Part 2: one real row from shaping to Works; migration pair; red-then-fix; revert drill |
| 3 | **Review cost under control** | Trigger and level set; risky list still broad | Risky list narrowed; a week of cost and findings reported; caps set on every service |
| 4 | **Instruction and records files** | Inventory done | One short instruction file, short skills, one-page state; start read under a third of today's 23-29 thousand tokens |
| 5 | **CI quality and time** | Measured: 760 job-minutes a merge; four gates that cannot fail | Fake gates real or gone; duplicate full run gone; plan for standard test runners agreed |
| 6 | **Copilot second opinion** | Decided; not started | One week side by side; decision by the agreed rule |
| 7 | **Watching and status** | Not started | One scheduled check; board in place of hand-edited status |

Product work continues throughout; none of these stops a lane.

## 6. Decision points (the founder's)

| When | Decision | Rule already agreed |
|---|---|---|
| After #4684 is green | Merge the switch | His click; revert is one click; archive tag exists |
| After one week of reviews | Keep, narrow or stop paid review | Fewer than one real Important finding per US$50 → cut back |
| After the Copilot week | Which tool gates risky changes | Same Important faults caught at lower cost → move to Copilot |
| If the repository goes private | Machines for CI | Revisit; today GitHub's are free |

## 7. Money

| Item | Why | Amount | When |
|---|---|---|---|
| Claude Team credits | Reviews stop when the balance is too low (it declined one at US$34) | US$100 suggested; monthly cap already US$100 | Now |
| GitHub Copilot licence on the owner's account | Needed for the Copilot trial | Price to be read on GitHub's page before buying | Day after the switch |
| CI machines | — | US$0; no AWS machine | — |

Expected running cost once narrowed (estimate from one day of data): paid review US$450-750 a month; Copilot trial about US$9 a day at Lite for one week.

## 8. How we know it works

Works per day; minutes from "ready" to merged; founder clicks per routine change (target 0); merge stalls over 2 hours (target 0 in 7 days); review dollars per real finding; start-read size per session; CI job-minutes per merge.
