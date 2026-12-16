Title: pipeline: LAB-AUTONOMY — remove the unused verify skill (trial list empty, OS-72 trial ended)

**Gate path (.claude/): Claude Approvals blocks it, so the founder merges this PR. Live AI off, US$0.**

* **Why:** `.claude/skills/verify/lanes.txt` names no lane. Its own header says "No name here (or no file): verify is off everywhere". Yet the skill's description loads in every session, and Claude Code tells every session to run `/verify` before each commit. That costs a skill read that ends in a no-op.
* **Source:** https://code.claude.com/docs/en/skills.md (skill descriptions are loaded at session start so the model can choose them). The official prompt audit (`/claude-api prompt-audit`, Group 1d) flags dated trial text and instructions for features that are switched off.
* **Change:** delete `.claude/skills/verify/SKILL.md` and `lanes.txt`. Nothing in code reads them (`git grep` finds only design and history notes). The design is kept: `product/design/self-checking-builders-2026-11-25.md`.
* **Risk:** none at run time, because the skill was off. If a lane later needs the pre-commit check, restore it from git.
* **Undo:** revert this PR.

Row: LAB-AUTONOMY (founder ask, 9 Dec).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
