records: BACKLOG row CSD1-DW9-RACE

Why: in merge-queue batch #6943 (run 49158713831), `check_csd1_part3.ts`'s DW9 quarantine line passed only on retry (B122 report on https://github.com/expat-ready/xpatready/pull/6909). The test waits for the file's scan state, then reads the staff checklist, which the quarantine's follow-up updates a moment later. Lead 7 (14 Dec 02:5x IST) asked for a test-flakes row shaped like PF5T-TERMS-RACE, queued after it.

* **CSD1-DW9-RACE**, after PF5T-TERMS-RACE.

Records only. Docs check exit 0.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
