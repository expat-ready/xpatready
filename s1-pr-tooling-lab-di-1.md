Title: tooling: LAB-DI-1 — decision-impact.sh counts FO ids like FO-7s5a (#4520 NO CAPABILITY: P-886)
Branch: claude/tooling-lab-di-1 · Head: f98200ef45308727f7c2df1eb57fa7532262a1ae · Base: main · Label: none (tooling)

Body:

**What and why.** Row LAB-DI-1 (founder desk, for Lead 13). `product/tools/decision-impact.sh` line 29 matched FO ids as `FO-[0-9]+[a-z]?`, so a backlog id with digits after its letter (FO-7s5a) was never counted. Records PR #4520's fast check failed with "NO CAPABILITY: P-886". This changes it to `FO-[0-9]+[a-z0-9]*`. One line.

**Plan.** One regex in one script; nothing else.

**Checks and results**
- `bash product/tools/check-decision-impact.sh` → 9 passed, 0 failed.
- `bash product/tools/decision-impact.sh` on main with the fix → exit 0.
- On #4520's head (13c4a3edb) with the fixed script → prints `P-886 →  backlog FO-7s5a` (before: `NO CAPABILITY: P-886`).
- **Not met by this PR alone:** on #4520's head the script still exits 1, with 12 failures that #4520's own script also has, so this change causes none of them: NO CAPABILITY on P-873, P-874, P-875 and P-876; NO IMPACT on P-872, P-873, P-874, P-875, P-876, P-882, P-883 and P-887. P-873 to P-876 carry the Kinds "product plan", "outside accounts and spend" and "product scope", which are not exempt (only workflow, scope and tooling are), and no backlog or capability row cites them. #4520 needs its own fixes; see the question.
- **Reviewer:** a fresh reviewer agent approved head f98200ef4 (line below). Its findings, none blocking: #4520's 12 failures above; no fixture in check-decision-impact.sh pins a multi-character suffix such as FO-7s5a; other id shapes are still not counted (hyphenated FO ids such as FO-7s3a-f, PF ids with longer suffixes such as PF-12b2, and the AS-, CS-, G-, J-, RQ- and X- prefixes). Applying the same widening to PF- would be the natural follow-up.

Reviewer: Approve f98200ef45308727f7c2df1eb57fa7532262a1ae

**Before and after:** nothing visible. **On the demo:** nothing. **Cost:** US$0.

**Risk:** low. The pattern only widens: FO-7s5a, FO-15ab and similar now count as backlog rows for a decision; nothing that counted before stops counting.

**How to revert:** revert this PR.

**Explainer**
What changed: the decision check now recognises backlog ids like FO-7s5a.
Why: #4520's P-886 is implemented by FO-7s5a, and the check could not see it.
What could break: nothing that passed before; a decision is now satisfied by more row ids.

**Questions** (for the tech lead, with my recommendation):
1. #4520 still fails decision-impact on its own rows (NO CAPABILITY P-873 to P-876; NO IMPACT P-872 to P-876, P-882, P-883, P-887). *Recommend:* #4520 tags each with an exempt Kind where that is true (P-873 to P-875 read as plan and spend decisions; P-876 as scope), or names the row that implements it. Widening the exempt Kinds instead would be a separate tooling ruling.

**Done when:** check-decision-impact.sh passes (done); decision-impact.sh prints `P-886 → backlog FO-7s5a` on #4520's branch (done). Exiting 0 there also needs #4520's own fixes (Question 1); the reviewer approves the head; Lead 13 labels.

Item: none (tooling)
Duplicate check: no open PR changes decision-impact.sh (1 Dec).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda6kgH19wDMaFyYpKXr
