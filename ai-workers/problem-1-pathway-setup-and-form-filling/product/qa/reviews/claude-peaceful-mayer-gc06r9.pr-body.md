Title: records: UX patterns gap check, Dec 2026 (option C), with 12 proposed EXPERIENCE.md lines

Records only:
* adds `design/ux-patterns-2026-12.md`;
* removes this branch's earlier hand-over note (folded into the new file; kept in git history);
* adds this body.

No app code, no tools, and no EXPERIENCE.md, RULES.md, STATE.md or DECISIONS.md edit. US$0.

## What
The founder asked on 13 Dec (~14:4x IST, relayed by Founder desk 5) for a cited catalogue of enterprise case and CRM UX patterns. This session's network refuses every official site the ask names, after three tries. The tech lead (Lead 7) chose **option C**: the gap check only, from the sources we can reach and our own screens. So no best-in-class catalogue is written, and nothing is taken from memory.

The document covers:
* **Seven patterns read in our web code, with file:line:** global search (⌘K); saved views and filter chips; table column search and filters; date entry; sorting; bulk actions; and empty, loading and error states. Each pattern is marked Met, Partly or Missing, with the screen named.
* **Gap check against EXPERIENCE §6 and §7:** the BIC and UXL checks these patterns touch.
* **Gap check against the 28 UI rows** in `design/shaped-ui-security-2026-12-11.md`. No shaped row covers:
  * a ⌘K launcher, sortable or sticky table headers, column filters, or saved views beyond Leads and Pipeline;
  * one date field, or one relative-date wording;
  * row selection on Cases, Clients, Invoices or Leads;
  * the 10 files that still show "Loading…" text.
* **12 numbered "Proposed EXPERIENCE.md lines"** for a founder yes. Lines 5, 11 and 12 rest on sources the repository already quotes: Carbon empty and loading (read 8 Dec), and WCAG 2.2 SC 2.4.11 (read 10 Dec). The others are marked "Source owed".

## Done when
* `tools/check-docs.sh` passes: exit 0.
* `tools/names-check.sh` passes on this title and body: exit 0.
* The tech lead reads the diff and labels it (records queue, P-385).

Duplicate check: searched BACKLOG.md, design/ and remote branch names for "ux-patterns" and "patterns catalogue"; none. design/production-look-patterns-2026-12.md (PL-21) covers navigation and visual tokens only.

## Hand-over
Nothing is in flight after this merges. Next: the founder answers lines 1-12. The tech lead then shapes rows for the accepted lines. The full cited catalogue needs option A (allow the eight hosts in the "xpatready" environment) or option B (the Mac).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKou2fxvjVjE6uWPPdMZ
