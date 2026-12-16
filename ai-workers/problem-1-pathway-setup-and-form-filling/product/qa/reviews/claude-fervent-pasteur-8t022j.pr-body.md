Title: enforcer: C16 reads array rows as UNKNOWN and status-marked titles as not lanes (PIPE-C16-READER)

**The founder merges this PR:** it changes `.claude/skills/enforcer/enforcer.sh` (a `.claude/` path, a gate file). The ready opener will not mark it ready by itself.

## Explainer
What changed: the Enforcer's C16 check counts building lanes from the Founder desk's `sessions-live.json`. It now answers UNKNOWN when the file's rows are not objects, instead of "0 building lanes". It also stops counting sessions whose titles begin with a status mark and word ("▶ CURRENT Lead ·", "▶ FOUNDER CHAT ·", "▶ CURRENT Desk ·", "⏸ STANDBY", "✓ ENDED") as building lanes.
Why: at Lead 68's hand-over (8 Dec 17:0x IST) the real count was 7 and C16 counted 10. A file whose rows were written as arrays loaded as 0 lanes, which is a false alarm.
What could break: a lane whose title starts with a status word in capitals (STANDBY, ENDED, DONE, PAUSED) is no longer counted. A lane title that starts with "Desk" or "Founder chat" is no longer counted either. Both are deliberate: those sessions are not building.

## BACKLOG row (for the Lead to adopt, P-949)
| PIPE-C16-READER | Pipeline fix, now | **The Enforcer's C16 reads sessions-live.json wrongly.** Rows written as arrays load as 0 lanes. Titles that start with a status mark ("▶ CURRENT Lead ·", "▶ FOUNDER CHAT ·", "▶ CURRENT Desk ·", "⏸ STANDBY", "✓ ENDED") are counted as lanes (Lead 68 hand-over 17:0x: real 7, counted 10). Fix: rows that are not objects answer UNKNOWN (never 0); a leading status mark and word are stripped before the not-a-lane match. Done when: a test feeds array rows → UNKNOWN, the five titled sessions → not lanes, two real lane titles → 2. Fresh Opus review; Approve line; the founder merges (.claude/) | Pipeline | A529, A553, P-948 |

## What and why
* **`load(f, strict=False)`** (the shared PYROWS reader): with `strict=True`, any row that is not an object raises `ValueError("N of M rows are not objects")`. C16 calls it strict, so the run says `UNKNOWN building lanes: sessions-live.json unreadable (ValueError 2 of 2 rows are not objects)`: a FAIL for the Lead, the lanes-low timer carried, never 0. C21 still calls `load(f)` and behaves as before.
* **`STATUSMARK`**: `^[^\w]*\s*(?:(CURRENT|LIVE|ACTIVE|STANDBY|ENDED|DONE|PAUSED)\b)?[\s·:|-]*`, matched with case kept. C16's `lane(t)` strips this prefix and then applies NOTLANE to the rest. An empty rest is not a lane, and a STANDBY, ENDED, DONE or PAUSED session is never a lane, because it is not building.
* **NOTLANE** adds `Founder (desk|chat)` and `Desk\b` (the founder's chat and "▶ CURRENT Desk").
* Rests on A529/A553 (Enforcer) and P-948 (pipeline lanes are not bound to a builder area). Live AI off, US$0.

## Done when
`bash .claude/skills/enforcer/enforcer.sh --self-test` exits 0 (128 ok, 0 FAILED). The new cases:
* `ok C16: rows written as arrays: UNKNOWN, never 0` and `ok C16: array rows never say 0 building lanes`
* `ok C16: the five status-marked titles are not lanes, two real lane titles are 2`
* `ok C16: a STANDBY or ENDED lane is not building, a CURRENT lane is`

The fresh reviewer confirmed that each case fails without the change (arrays: "0 building lanes"; titles: 7).

## Review
A fresh Opus reviewer reviewed code commit `2dbeec1b65e482dfdf35a32610019220d28119fb`: **0 Important, 2 Nit, 0 Pre-existing**, Verdict: Approve (`product/qa/reviews/claude-fervent-pasteur-8t022j.review.md`). The answers to the Nits and the staged Approve line are in `product/qa/reviews/claude-fervent-pasteur-8t022j.pr-comments.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKow5gM1KbgJboeSFDNY
