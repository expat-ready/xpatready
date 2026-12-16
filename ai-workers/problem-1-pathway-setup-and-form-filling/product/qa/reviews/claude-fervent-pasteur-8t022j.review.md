# Review: PIPE-C16-READER, the Enforcer's C16 reads sessions-live.json right

Branch `claude/fervent-pasteur-8t022j`. Commit reviewed `2dbeec1b65e482dfdf35a32610019220d28119fb`. This is round 1: a full review of `git diff origin/main..2dbeec1b65` (one file, `.claude/skills/enforcer/enforcer.sh`) under the root `REVIEW.md`.

**0 Important, 2 Nit, 0 Pre-existing**

## What I checked
* **Done when, array rows → UNKNOWN:** self-test "C16: rows written as arrays: UNKNOWN, never 0" plus "array rows never say 0 building lanes" (`enforcer.sh:387-389`). Without the change, `load()` drops the two list rows, `n=0`, and the output is "FAIL C16 lanes-low: 0 building lanes", which does not match the expected text. So the test discriminates. This fixes the root cause (a list of non-objects was read silently as an empty list), not the symptom.
* **Done when, five titled sessions → not lanes, two real titles → 2:** self-test "the five status-marked titles are not lanes, two real lane titles are 2" (`:390-393`). With the old NOTLANE and no stripping, all five marked titles count, so the result is 7, not 2. The test discriminates. The extra case at `:394-396` (STANDBY/ENDED lanes do not count, a CURRENT lane does) also passes.
* **Self-test run:** `bash .claude/skills/enforcer/enforcer.sh --self-test`: **exit 0**, 128 `ok`, no `FAILED` (Linux, Python 3.13; no network).
* **STATUSMARK behaviour (my own probe of `lane()` with the exact regexes, 38 titles):** these are lanes: `screens PF-12`, `PIPE-C16-READER enforcer`, `Leaderboard lane` (`Lead\b` does not match), `12 screens` (a leading digit is `\w`, so nothing is stripped), `Active forms`, `ACTIVE forms`, `LIVE preview runtime`, `[forms] PF-4`, `(screens) PF-1`, `_draft screens`. These are not lanes: `▶ CURRENT Lead · 69`, `▶ FOUNDER CHAT · 8 Dec`, `▶ CURRENT Desk · 8 Dec`, `⏸ STANDBY`, `⏸️ STANDBY` (with VS16), `✓ ENDED`, `✅ DONE`, `▶CURRENT Lead`, `▶ CURRENT: Lead`, `— Lead`, `· qa run`, and a bare `▶`. `▶ CURRENTLY screens` stays a lane (`\b` holds). The group is optional, so `sm.match` always matches: no `None` crash. A non-string title is now `str()`-ed; before, `nl.search` on a number would raise.
* **Bash 3.2 / macOS:** nothing new for bash. STATUSMARK is single-quoted, so `\w`, `\s` and `·` reach Python unchanged through argv. The `$'\n'` and `[[ =~ ]]` usage was already there. Python on macOS decodes argv as UTF-8, so `·` in the character class is safe. The test helpers use `printf '%s'` and `case`, both portable.
* **C21 unaffected:** `load(f)` at `:198` keeps `strict=False`, and the non-strict path returns exactly what it returned before. The `bad` count is computed but only acts when strict.
* **STANDBY/ENDED/DONE/PAUSED never a lane:** reasonable. C16 counts *building* lanes, and a paused or ended session is not building. CURRENT/LIVE/ACTIVE are only stripped, so a `▶ CURRENT runtime PF-5` lane still counts. Not risky (§5): no money, permissions, schema or CI workflow. It is an agent-tooling script.

## Findings

1. **Nit (case-sensitive status words, inconsistent matching).** At `.claude/skills/enforcer/enforcer.sh:99` STATUSMARK is compiled without `re.I` (`:142`), while NOTLANE is compiled with `re.I`. So `▶ Current Lead` and `▶ Current Desk` count as lanes (the rest, `Current Lead`, does not start with `Lead`), and `Standby screens` counts while `STANDBY screens` does not. The observed titles are upper case, so the Done when holds today, but a desk that writes its mark in title case brings back the original over-count. Fix: make the word group case-insensitive, `(?i:(CURRENT|…|PAUSED))\b`, and compare `m.group(1).upper()` at `:146`. Or do it only when a mark precedes the word (`^[^\w]+`), so that an unmarked `Active forms` is never touched.
2. **Nit (broad NOTLANE prefix).** At `:96` the new `Desk\b` with `re.I` also excludes lane titles that start with the word "desk" (`desk lane screens` and `Desk-rework screens` both probed as not-lanes). Likewise `DONE-list screens` is dropped, because `\b` matches before `-`. This is unlikely in today's lane naming (`screens|forms|runtime|evidence …`). Fix (optional): anchor to the desk forms actually used (`(Founder |Strategy )?desk\b` only after a stripped status mark), or add a self-test line so a later rename is caught.

## Questions (left-out work, P-582)
* None. The row's three Done-when cases are covered. Mixed-case marks (Nit 1) could become a small X-row if the Lead expects desks to write title-case marks.

Verdict: Approve
