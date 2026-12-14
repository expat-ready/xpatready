Title: records: SEC-2c and the P-1012 fix rows (QA-1126, PL-22-K5 plain words and tooltips, PL-16c-1 field error) — BACKLOG next in line

Records only: four shaped BACKLOG rows in one new section at the end of `BACKLOG.md`, from Lead 7's ruling P-1012 (13 Dec 15:45 IST), shaped by the Answers Lead.

* **SEC-2c** (M4): ZAP 10055 "CSP: Wildcard Directive" (Medium, x 8) from SEC-2a's re-scan run 49089724668 (#6800). Cause in code: `api/src/platform/http/security-headers.ts:45` `frame-src … https:`. Narrow it to `'self' blob:` plus the configured signer host; Done when is no 10055 on a staging re-scan.
* **QA1126-WHERE-USED**: "See where used" moves out of the tooltip and becomes a visible link (P-1012 (3)).
* **PL22-K5-PLAIN**: no decision codes on the case page (QA-1120), and tooltips on the 18 icon-only menus (QA-1121).
* **PL16C1-FIELD-ERROR**: a refused client wording's reason appears at the field (QA-1124).

Each row has a duplicate check, a touch list, a Done when with a fail step on main 00ed1d811, and "stop after 3 tries". No code, no migration, US$0.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
