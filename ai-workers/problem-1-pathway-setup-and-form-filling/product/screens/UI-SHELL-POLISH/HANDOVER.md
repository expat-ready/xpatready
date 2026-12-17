# UI-SHELL-POLISH · hand-over (17 Dec, before the 15:00 IST account switch)

Row UI-SHELL-POLISH · Item R1.80 · stage DESIGN (no app code) · tech lead: Lead 8.

## What is true
* **PR 1, https://github.com/expat-ready/xpatready/pull/7537** (concept, copy audit, challenge, shots and mockups): every check green, Lead read the diff at `5d4d8beba2`, in Mergify's queue (rule `records`). Its first batch, which it shared with #7536 and #7539, timed out after 1 hour because `ci` never reported. Mergify then re-tested it on its own. Nothing of this PR's to fix.
* **The addenda commit** on `claude/hopeful-hawking-fgin9b`, after #7537's head: concept §11, which covers the founder-bar addenda from the tech lead's 04:13 UTC comment:
  * the dialog pattern;
  * colour and elevation (P-1059);
  * tabs never switch on scroll (P-1060);
  * the records-only tab row (P-1063);
  * ten faults (P-1061);
  * the look-OK list (P-1052).
  It also brings new before shots (`design/before/dialog-open-case-*`, `tab-row-1440`, `case-scrolled-1440`) and new mockups (`design/mockups/<dialog|tabs|casedocs|colours>-*`), plus this file. It was not pushed while #7537 was queued: rule B193 refuses a push to a queued branch.
* `product/tools/check-docs.sh` exits 0 with the addenda.

## In flight
* Session: the cloud session named in the commit trailers. Branch: `claude/hopeful-hawking-fgin9b`.
* Once #7537 merges: restart the branch from `origin/main`, cherry-pick the addenda commit(s), push. The qa PR opener then opens PR 2. Its body is `product/qa/reviews/claude-hopeful-hawking-fgin9b.pr-body.md`; update its Title to "UI-SHELL-POLISH addenda (§11)" first.
* Two things the tech lead must do on PR 2:
  * write a new "Lead read the diff" line, because the billing PNGs match the money path;
  * log the qa rows F1, F2, F3, F4, F6, F8 and F9 from concept §11.5. A lane does not write `qa/BUGS.md`.

## Next step
The founder's look-OK, per screen (P-1052), through the desk. The order is in concept §11.6: Home, Leads, case page, Open a case, tab row, billing, phone menu, colour and elevation. Each screen has a before shot (`design/before/`) and after shots at 1440, 390 and 375 (`design/mockups/`). The founder's answers to Q2 (Settings layout) and Q4 (title size, Proxima Nova) go back into `concept.md` before any build PR. After that, the first build PRs, in order: UI-1a (tokens, including P-1059), then UI-2 (menu look), then UI-10 (tab row). UI-10 also fixes F11: on staging, the founder saw Calendar and Email open as tabs; its test asserts that settings pages make no tab.

## Open questions
* Q1 and Q3: for the tech lead, in concept §9.
* P-1047: cited in the brief, but not in `DECISIONS.md` on main.
* P-1052, P-1059, P-1060, P-1061 and P-1063: not yet on main when §11 was written.
