# MAIL-LOOK review: PR #7896, round 3, fresh reviewer, diff only

Reviewed: `git diff d7e5d76311ca4ae21aa011074c4bdb6dba726177..1c48921f4f4075147bb9b5da65d1bbd522d22fda`. This is the push made after round 2's Approve, and it is reviewed diff only (REVIEW.md, P-293). Commit cf11ae844f adds only `review-2.md`. The code change is in four files: `layout/link-text.ts` (new), `layout/email-layout.ts`, `ports/messages.ts` and `tests/check_mail_look.ts`.

**Summary: 0 Important, 2 Nit, 0 Pre-existing.** Both round-2 nits are fixed. The behaviour is the same as d7e5d763 except for one edge case, Nit 3 below, which is harmless.

## Round 2 findings

* **Nit 1 (a length limit hidden from PL-10, the one-token-file rule): fixed, and the new home is honest.**
  * `bodyWithoutLink` and `isButtonLink` now live in `layout/link-text.ts`, with `export const LINK_LABEL_MAX = 40` (`link-text.ts:9`) used as a plain number (`link-text.ts:17`).
  * PL-10 3 is meant to keep design values (colour, size, space) in the token file. A label-length cap is a text rule, not a design value. The new file holds no colour, px value or style, only string handling, so it is outside the check's intent, not a way around it. The number is named and documented where anyone can read it, not hidden in a regex quantifier.
  * `email-layout.ts` keeps no raw number. PL-10 3 passes on its AST walk.
  * This is the fix round 2 proposed.
* **Nit 2 (out-of-date MailAction comment): fixed** at `messages.ts:35-36`. It now says the link is one line and that only an absolute http(s) link becomes a button. See Nit 4 for a second comment the move made stale.

## Is the behaviour exactly the same as d7e5d763?

**Mostly yes. The one difference is lead-ins that contain characters outside the Basic Multilingual Plane (Nit 3).**

* **split to indexOf/slice.**
  * Old: `const [before, ...after] = l.split(url)` with `rest = after.join(url)`. `before` is the text before the first match, `rest` is everything after it (joining the pieces back with `url` restores later matches), and "no match" means `after.length === 0`.
  * New: `at = l.indexOf(url)`, `lead = l.slice(0, at)`, `rest = l.slice(at + url.length)`, and "no match" means `at < 0`. These are the same for every non-empty `url`.
  * The two differ only when `url === ""`: `split("")` splits into characters, while `indexOf("")` is 0. That cannot happen. The only caller (`email-layout.ts:31-33`) passes `a.url` only after `isButtonLink`, which an empty string fails, and `MailAction` has `url.min(1)`.
* **Digit rule.** Old: `[^\d]` with the `u` flag. New: `!/\d/.test(lead)`. With or without `u`, `\d` is ASCII 0-9, so digit lead-ins are kept exactly as before.
* **Length rule.** Old: `{0,40}` with the `u` flag counts code points. New: `lead.length <= 40` counts UTF-16 code units. They agree on every BMP character (Latin, accented letters, CJK, NBSP) and differ on astral ones, such as emoji. See Nit 3.
* **Everything else** (paragraph split, trimming of `[\s:]+$`, the full-stop rule, the filtering) is unchanged.
* **Differential test** (scratch script, not committed): I compared the d7e5d763 function with the new one on 300,000 random lines built from words, digits, colons, spaces, `\r`, `\t`, NBSP, `é`, an emoji, a repeated link and blank lines.
  * 0 differences in the random run.
  * At the boundaries, 40 and 41 ASCII characters, 40 `é`, "Code ABC" and "Code 1" all give the same result.
  * 21 emoji (21 code points, 42 code units) differ: the old code drops the line and the new code keeps it with a full stop.

## Findings (round 3)

**Nit 3: the 40-character cap now counts UTF-16 units, not characters.**
* Where: `link-text.ts:17`, `lead.length <= LINK_LABEL_MAX`.
* Bug class: a behaviour change in a refactor that should not change behaviour (unit of length).
* Effect: a lead-in of 21 to 40 characters that includes astral characters (emoji, some rare scripts) used to be dropped as a label and is now kept, with a full stop. This only ever keeps words; it never loses any. The doc comment says "characters", which the code no longer matches exactly.
* Fix: `[...lead].length <= LINK_LABEL_MAX`. That restores the code-point count of d7e5d763.

**Nit 4: a second comment now points to the wrong file.**
* Where: `messages.ts:39`, "(isButtonLink in email-layout.ts)". It is a context line in this diff, made stale by the move.
* Bug class: a stale comment. This is a symptom of the same move that fixed Nit 2.
* Fix: change it to "isButtonLink in layout/link-text.ts".

The new comment at `messages.ts:35` runs to 156 characters while its neighbours wrap at about 120. That is cosmetic and not raised as a finding.

## Runs (head 1c48921f)

* `check_mail_look.ts`: 24 passed, 0 failed, including L7 (codes kept, short labels dropped). It rewrote `design/after/signup-verification-390.png` and `-600.png`, and I restored both with `git checkout --`.
* `check_pl10_tokens.ts`: 81 passed, 0 failed. PL-10 3 passes on `email-layout.ts`.
* **Journey test (`.claude/skills/journey-test/SKILL.md`): not run, no score.** The brief allows no server, isolated copy or port, and this push changes no screen. It only moves text functions behind the email output.

Verdict: Approve 1c48921f4f4075147bb9b5da65d1bbd522d22fda
