Title: records: shape S1 batch 5 — L-60-u, R1.107-later; Lead 97 rulings recorded

Records only: `product/BACKLOG.md` (2 rows added to S1's Ready table, 3 notes on P-916 follow-up rows) and this body. No app code, no gate file, no tools, no RULES.md or DECISIONS.md edit. US$0. Shaping session S1 of the compressed plan v2 (P-991, P-992), carrying out Lead 97's answers (10 Dec, 11:5x IST) to batch 4's questions. The current Lead reads and labels this batch.

## What
* **L-60-u** (ruling 5): changing the trust answer asks the Owner to sign in again. It uses the shared `requireStepUp` guard, as Connect and the set-up already do. Size S, focus R1.58.
* **R1.107-later** (ruling 3): "Send by email" on the share dialog sends the stored client copy (same sha256) as an attachment through the one send path. It has a fixed message and no composer. Size S/M, focus R1.107.
* The other rulings are recorded on the P-916 follow-up rows:
  * R1.52-later is out of Must; WhatsApp is later (P-987, P-992 (3)). Ruling 1.
  * R1.43-later is out of Must; P-621 stands. Ruling 2.
  * Refunds by the Platform Owner are not Release 1 and are parked as later (SA-4-49). Ruling 4.
* Ruling 6 (the trace-requirements id pattern) is in its own tools branch, `claude/elegant-cray-kwx93b-tools`, a tools path that the founder merges.

## Checks run
* `tools/trace-requirements.py --check` against origin/main's BACKLOG plus its history: PASS.
* `tools/task-spec.py L-60-u` and `R1.107-later`: exit 0 with the tools branch's pattern. On main today they say "no Release 1 row" until that branch merges.
* `tools/check-docs.sh`: docs OK. `tools/names-check.sh`: clean.

## Focus list (for the Lead)
Add L-60-u under R1.58 and R1.107-later under R1.107.

## Hand-over
Scope S1 is closed:
* 26 R1 and 13 PL Must rows are shaped, found done, found duplicate, ruled out of Must, or listed as founder steps. The accounting is in batch 4's body.
* Founder steps, not shaped: CR-001, the Zoom app submission, and the follow-up permission change for PF-11x-p2.
* Nothing is in flight in this session after this push and the tools branch.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJphKKZCFAiMWUditzD
