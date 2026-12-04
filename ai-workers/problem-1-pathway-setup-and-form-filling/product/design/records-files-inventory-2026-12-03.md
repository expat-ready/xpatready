# Instruction, rule and records files: inventory and target (3 Dec 2026)

Read from `origin/main` (d7f20625a2) by a fresh reader for the lab clean-up (checklist group E). Sizes in KB because many lines are 200-500 characters long.

## What exists

| Group | Files | KB | Changes in 14 days |
|---|---:|---:|---:|
| Root: CLAUDE, AGENTS, CONTRIBUTING, REVIEW, SECURITY | 5 | 17 | 23 |
| `.claude/`: 16 skills (96 KB incl. a 55 KB enforcer script), 2 agents, 17 path-scoped rule cards, settings (23 hook entries, 83 deny lines), approvals policy | 40 | 123 | 142 |
| `product/` top level (25 files: BACKLOG 683 KB, DECISIONS 109, RESUME-ON-NEW-ACCOUNT 51, compliance-trace 45, MVP-CHECKLIST 41, WAY-OF-WORKING 31, RULES 25, STATE 11 …) | 25 | 1,088 | 499 |
| `product/rules/` (14 files; goal-and-order 59 KB, tech-lead 50 KB) | 14 | 159 | 51 |
| `product/history/` (769 old STATE files, 82 old RULES files) | 939 | 5,537 | 499 |
| `product/design/` | 387 | 6,401 | 386 |
| `product/qa/` (CAPABILITIES 760 KB, BUGS 233 KB, reviews, evidence) | 1,743 | 11,090 | 1,400 |
| `product/screens/` (586 folders: 532 reviews, 324 break reports, 94 challenges, 59 concepts) | 2,560 | 26,134 | 1,844 |
| reports, research notes, scout, decisions, cockpit, lanes, inbox, ops, reference, library | ~120 | ~2,800 | small |

## What a session reads when it starts

| Session | Reads | Size |
|---|---|---|
| Lead (`/lead`) | CLAUDE + AGENTS, start note, lead skill, WAY-OF-WORKING, RULES, STATE, part of BACKLOG, new DECISIONS and BUGS rows | about 115 KB, about 29,000 tokens |
| Builder (`/next`) | CLAUDE + AGENTS, start note, next skill, WAY-OF-WORKING, RULES, STATE, task spec, REVIEW | about 90 KB, about 23,000 tokens |
| qa (`/qa`) | the same base plus EXPERIENCE, STANDARDS, journey-test | about 115 KB (milestone mode adds CAPABILITIES, 760 KB) |

CLAUDE.md itself is short (within Anthropic's 200-line guidance), but the chain it points to is the size of a 2,000-line file. Every skill begins with "read WAY-OF-WORKING first", so nothing is loaded only when needed.

## Problems

- **Duplicates:** the same rule in 2-5 files (no personal names; never force-push; official sources; duplicate check; done-when; the approval label; work-in-progress limits).
- **Contradictions:** three different answers to "what do I read first" (AGENTS, the next skill, the lead skill); CLAUDE.md says STATE is moving to a private repository while it is still the main record (220 changes in 14 days).
- **References to things removed today** (lines in instruction files / code files): Approve line 12/47, approval label 21/63, queue-gate 15/55, pr-rules 30/77, done-when 26/57, Enforcer 76/10, lead-watch 71/155, records PR 37/53.
- **Fragile shared files:** CAPABILITIES (415 changes in 14 days, named in 62 tool files, 760 KB), BUGS (254), STATE (220, named in 67 files), lab register (115), DECISIONS (106), BACKLOG (69, 683 KB). 322 merges in 14 days mention a conflict.
- **Wording-dependent checks:** a CI script reads the exact wording of STATE, RULES, DECISIONS, GLOSSARY, CURRENT-LEAD and others.
- **IDs:** product codes (R1.n, PF-, FO-, CS-, AS-, AUD-, QA-, J-) are worth keeping; process codes (P- 904, A- about 510, LR- 194, OS- 92, G-, ENF-, L- …) are history. 81% of the tagged decision rows are workflow, not product.

## Target structure

| File | Purpose | Limit | Writer |
|---|---|---|---|
| CLAUDE.md (AGENTS.md folded in) | Map and the hard rules | 100 lines | founder, Lead |
| `.claude/rules/*` | Path-scoped module cards | as today | builders |
| Skills: lead, next, qa, journey-test, screen-concept/build/review, immigration-structure, grilling | Steps only, detail by link | 150 lines each | Lead |
| REVIEW.md | The reviewer's bar (read by Claude Code Review from main) | 60 lines | Lead |
| PRODUCT.md, STANDARDS.md, EXPERIENCE.md | The product and its quality bar | as today | founder, Lead |
| DECISIONS.md | Product and scope decisions only | about 100 rows | Lead |
| BACKLOG.md | Open rows only | 100 KB | Lead |
| qa/CAPABILITIES and BUGS | What works, open bugs; one file per capability, or the GitHub Project board | — | qa |
| STATE.md | One page: what is true now, what is in flight | 50 lines | Lead |

**Archived by the tag `history/lab-2026-12` and removed from the tree:** RULES.md and `rules/`, WAY-OF-WORKING, the account and hand-over files, the lab register and OS backlog, `history/`, cockpit, lanes, inbox, scout, old reports, workflow decision rows, the lead-watch, desk, enforcer and strategy-desk skills.

## Order (what breaks if done carelessly)

1. STATE.md is named in 67 files (start hook, stop check, a CI doc check): keep its path, shrink its content.
2. CAPABILITIES is named in 62 tool files: reshape only after the tools that read it are gone (the switch removes most).
3. RULES, DECISIONS and GLOSSARY are read by CI doc checks: remove those checks in the same change that moves the files.
4. Hooks and skills change together with the files they point to, in one change, so no running session meets a missing file.
