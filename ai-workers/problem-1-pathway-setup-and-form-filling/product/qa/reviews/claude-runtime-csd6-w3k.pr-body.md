Title: runtime: CS-D6-W3K — end the quarantine of CS-D6 W3's keyboard path (the walk's arrow keys outran Radix's focus move)

Shared contract: none. No migration. Test and tools only: `prototype/studio/tests/check_csd6_reads_browser.ts`, `product/tools/known-failures.tsv`, `product/tools/check-known-failures-quarantine.sh`, one comment line in `product/tools/known-failures.py`. No app code.

Mutation: none: no app rule changed (the screen keeps focus correctly; the walk read too early)

## Explainer
What changed: CS-D6 W3's keyboard walk now waits for focus to move after each ArrowDown and stops only when focus is on "File details…". Its three keyboard lines count again (`ok`), and the quarantine (the `QUARANTINED` constant, `known(`, the known-failures line `csd6-w3-keyboard`) is gone.
Why: BACKLOG CS-D6-W3K (L-PIPE8 P5). The line was past its fix-by date (14 Dec), and the Lead's check raised an ACT on every run.
What could break: nothing in the app. If the menu's focus ever stops moving, each arrow waits at most 5 s and the line says FAIL with where focus was.

## What and why
**Root cause (P-502, found before any change).** Radix's menu moves focus **one task after** an arrow key: `@radix-ui/react-roving-focus` works out the next item from the item the key landed on, then runs `setTimeout(() => focusFirst(candidateNodes))` (dist/index.mjs:191). W3's walk pressed `ArrowDown`, looked once (`file-details` focused or `data-highlighted`?) and pressed again straight away. Any key pressed before the deferred move counts from the same item again. So on a slow runner the 12-press cap ran out partway down the menu, and Enter opened another item ("Document flags…", "Upload a file…", "Not applicable…"). No File details dialog opened.

**Evidence.**
- The 7 Dec failure (batch run 47862339977, job 146782587387, shard 12): the first try printed only `FAIL  CS-D6 W3: keyboard only: ⋯ → File details… → Check, each with Enter` and then `TimeoutError`. In the suite of that day (at ff8104b0), the third line did a bare `dialog…evaluate`, which throws when no dialog is open. So the dialog had not opened by keyboard, which matches this cause. (The second try's failure was the separate "element is outside of the viewport" click, fixed since by FLAKY-CSD6 in `details()`.)
- A probe (a scratch copy of W3 looped on one page, not committed) logged every focusin, focusout, key event and `data-highlighted` change. In a failing loop, 12 `ArrowDown` presses moved focus only accept → reject → upload → not-applicable → flags, two or three presses per move, and Enter landed on `menuitem/flags`. The old walk missed in 12 of 15 loops on that probe.
- The other suspects in the brief are ruled out. With the fixed walk the probe went 25 of 25 loops green under 4× CPU throttling (CDP `Emulation.setCPUThrottlingRate`). Focus always came back to the line's ⋯ after Escape and stayed on Check after the check. **Focus is not lost for a person** (WCAG 2.4.3 holds), so this is a walk fix, not a screen fix. A person waits for the highlight to move. Radix's per-key delay here was about 6–13 ms, well inside a key repeat of about 33 ms.

## Plan
1. Forcing test first (commit 65db35db): `CSD6_FORCE_W3_SLOW_MENU=1` adds an init script that makes a 0 ms timer set while an arrow key is handled wait 150 ms. That widens exactly Radix's deferred focus move, deterministically.
2. Fix (commit 41c21994): the walk takes a handle on the focused element, presses `ArrowDown`, and waits (up to 5 s) for focus to leave it before the next press. It stops on focus alone, because Enter acts on focus and `data-highlighted` is only the attribute that follows it. The three `known(` lines are `ok(` again (the keyboard line's FAIL now says `menuOpen`, `inMenu` and where focus was). The `QUARANTINE` constant and `known` are removed. `CSD6_FORCE_W3_FAIL=1` stays as the proof that the lines count.
3. `known-failures.tsv` line `csd6-w3-keyboard` removed. `check-known-failures-quarantine.sh` read that real line. It now tests the `quarantine:` mechanism on a sample line (ok before the date, ACT after, a bad date is ACT) and checks that the real table has no `csd6-w3-keyboard` and that the suite has no `QUARANTIN` and no `known(`, with its six W3 lines `ok`.

## Checks and results
Forcing test, red before the fix and green after (each on its own isolated copy):
| run | walk | three lines | env | result |
|---|---|---|---|---|
| before, quarantined (main's suite + the forcing hook) | old | `known` | `CSD6_FORCE_W3_SLOW_MENU=1` | `QUARANTINED … FAIL` keyboard only, `QUARANTINED … FAIL` focus on Check, note "the keyboard did not open the dialog" (16/16, exit 0: the quarantine hid it) |
| before, counted (old walk, `known`→`ok`) | old | `ok` | `CSD6_FORCE_W3_SLOW_MENU=1` | **17/19 passed, exit 1** (the same two FAIL lines) |
| after | new | `ok` | `CSD6_FORCE_W3_SLOW_MENU=1` | **19/19 passed, exit 0** |
| after | new | `ok` | `CSD6_FORCE_W3_FAIL=1` | 17/19 passed, exit 1 (the lines really count) |

**5 green runs in a row** of `check_csd6_reads_browser.ts` at 41c21994, each on its own fresh isolated copy (`zsh studio/tools/isolated.sh csd6_w3k_<n> 449<n> start PLATFORM_IDENTITY=local`, then `tsx studio/tests/check_csd6_reads_browser.ts 449<n> xr_studio_csd6_w3k_<n>`, then stop), 17 Dec 22:59Z–23:03Z, the three lines counted as `ok(`:
```
run 1:
PASS  CS-D6 W3: closing the dialog hands focus back to the line's ⋯ button
PASS  CS-D6 W3: keyboard only: ⋯ → File details… → Check, each with Enter
PASS  CS-D6 W3: after the check, focus is still on the Check button (never dropped to the dialog)
PASS  CS-D6 end: back on the line, where the next capability starts
19/19 passed
exit=0
run 2:
PASS  CS-D6 W3: closing the dialog hands focus back to the line's ⋯ button
PASS  CS-D6 W3: keyboard only: ⋯ → File details… → Check, each with Enter
PASS  CS-D6 W3: after the check, focus is still on the Check button (never dropped to the dialog)
PASS  CS-D6 end: back on the line, where the next capability starts
19/19 passed
exit=0
run 3:
PASS  CS-D6 W3: closing the dialog hands focus back to the line's ⋯ button
PASS  CS-D6 W3: keyboard only: ⋯ → File details… → Check, each with Enter
PASS  CS-D6 W3: after the check, focus is still on the Check button (never dropped to the dialog)
PASS  CS-D6 end: back on the line, where the next capability starts
19/19 passed
exit=0
run 4:
PASS  CS-D6 W3: closing the dialog hands focus back to the line's ⋯ button
PASS  CS-D6 W3: keyboard only: ⋯ → File details… → Check, each with Enter
PASS  CS-D6 W3: after the check, focus is still on the Check button (never dropped to the dialog)
PASS  CS-D6 end: back on the line, where the next capability starts
19/19 passed
exit=0
run 5:
PASS  CS-D6 W3: closing the dialog hands focus back to the line's ⋯ button
PASS  CS-D6 W3: keyboard only: ⋯ → File details… → Check, each with Enter
PASS  CS-D6 W3: after the check, focus is still on the Check button (never dropped to the dialog)
PASS  CS-D6 end: back on the line, where the next capability starts
19/19 passed
exit=0
```
Other checks:
- `bash product/tools/check-known-failures-quarantine.sh`: 6 passed, 0 failed, exit 0.
- `python3 -I product/tools/known-failures.py` on the real table: no csd6 and no quarantine line left.
- `eslint tests/check_csd6_reads_browser.ts`: exit 0.
- `node product/tools/typecheck.mjs --project api=…/api/tsconfig.check.json`: `PASS  no new type errors (15 known, 0 fixed)`.

## Before and after
Nothing visible: test and tools only.

## On the demo
Nothing.

## Cost
US$0, no model call.

## Risk
Low. Only the test's walk and the known-failures table change. Each new wait is bounded (5 s per arrow, 12 arrows at most) and says FAIL instead of hanging.

## How to revert
Revert this PR. That puts the quarantine and its known-failures line back (and the ACT, since its date has passed).

## Questions
1. The known-failures `quarantine:` test kind now has no real line. Keep the mechanism for the next quarantine (recommended: its tool test now runs on a sample line), or remove it? Recommendation: keep.
2. The BACKLOG row CS-D6-W3K is the Lead's to close (builders do not edit BACKLOG.md, P-314). Recommendation: mark it done once this PR merges.

## Done when
5 green runs in a row on isolated copies with the three lines counted (above); the forcing test red before the fix and green after (above); the known-failures line `csd6-w3-keyboard` and the `QUARANTINED` constant removed in this PR (done). Reviewer: a fresh reviewer session gives "Reviewer: Approve <sha>".

Duplicate check: no open PR touches `tests/check_csd6_reads_browser.ts` or `known-failures.tsv` (the files of all 40 open PRs read through the REST API, 17 Dec). The only csd6 branches, `claude/lead-csd6-clock` (30 Nov) and `claude/runtime-csd6-keep` (24 Nov), predate 8 Dec and do not touch the known-failures line.
