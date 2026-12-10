Title: records: shape S4 batch 5

**Records only (BACKLOG.md and this body).** Shaping session S4 of the compressed plan v2 (P-991, P-992, #6238): Should · Additional requirements, second 40 in `moscow.csv` order. Batch 5 of 5 (last): CR-652 to CR-844. Branch from origin/main 39eea8c1 (batch 1 merged as #6267, batch 2 as #6274; batches 3 and 4 on `claude/lucid-mayer-2lu1g9-b3` and `-b4`; each batch's section sits at its own place, no shared lines).

**Rows made Ready** (new section "S4 shaping, batch 5", above "24/7 fixes and QA automation"):

| Row | CR | Area | Size | Sits under (focus) | Waits on |
|---|---|---|---|---|---|
| CP1-SUBMIT submit with gaps; send-back reopens only named questions | CR-652 | runtime + screens | M | R1.101 (not listed) | CP1-STILLNEEDED |
| CP1-PORTAL-TODO portal to-dos opening the same doors | CR-653 | runtime + screens | M | R1.62 ✓ | CP1-STILLNEEDED |
| CP1-UPLOAD-STATE "we're checking it" after upload | CR-654 | screens + runtime | S | R1.66 ✓ | — (baton on `link-page.tsx`) |
| CP1-LINK-SAFE 30-day links, stop at close, no silent overwrite, no minors | CR-657 | runtime (migration if needed) | M | R1.101 (not listed) | — |
| CP1-MONEY-DOOR offline instructions, no Pay without processor, full amount, trust request by link | CR-662 | runtime + screens (money) | M | R1.57 ✓ | — |
| SA11-DATALOC Security & privacy page and export | CR-678 | screens + runtime (migration) | S | R1.1 ✓ | — |
| SA11-IMPORT-PURGE SA-11-41 proof on AG18-FILES' job | CR-680 | runtime | S | R1.105 ✓ | AG18-FILES |
| BUILD-ORDERS map the 14 build orders to our rows | CR-844 | evidence (records; Lead) | S | R1.80 anchor (records) ✓ | DRIVE-SYNC (CR-843) |

Each row has a duplicate check (P-526), touch list, R1 item, size, testable Done when ending "stop after 3 tries" (LR-121), area, quoted decisions and a `Source:` (hashed for SA ids; CP-1 ids by file and line, as batch 4's question 1 explains).

**Founder-step rows in this batch:** none. (BUILD-ORDERS is a Lead row; its wait, DRIVE-SYNC, is the Lead's on the Mac.) WhatsApp rows: none in scope.

**Proposed focus line for the Lead** (P-991, no force-fit; one line for batches 4 and 5): `| R1.101 | CP1-STILLNEEDED, CP1-SUBMIT, CP1-LINK-SAFE, CP1-UPLOAD-STATE | <Lead> | Still needed, submit with gaps, link safety, upload state (S4 b4, b5) |`.

**Questions for the tech lead** (with my recommendation; everything else is shaped):
1. **CP1-PORTAL-TODO and S5's ADOPT-02 "To do" tab.** Both list the client's open to-dos. **Recommendation:** CP1-PORTAL-TODO builds the to-do read and the home list; ADOPT-02's tab shows the same read, after it (no second read).
2. **CP1-LINK-SAFE changes the link life from 14 to 30 days** (`contracts/person-link.ts:32`), per the team's CP1-D12. **Recommendation:** accept (the team's later decision; no firm setting); existing person-link checks are updated to the new period in the same PR.
3. **SA11-DATALOC and PL-5 share one sub-processor list.** **Recommendation:** whichever lands second reuses the first's source; the statement's wording stays Sample, "Unconfirmed: no counsel" (C23).

**Scope complete:** with batches 1-5, every one of S4's 40 rows (CR-560 to CR-844 in `moscow.csv` order) is a Ready row; none was a founder-step row; no WhatsApp row was in scope.

**Duplicate check:** BACKLOG.md (PL-5, FO-7s2, R1.60 a1, AG18-FILES, ADOPT-02, ADOPT-10, CP1-STILLNEEDED named per row), `qa/BUGS.md`, open PRs ("records: shape": other shapers' batches and my batches 3-4), main's code (per row).

**Checks:** `bash product/tools/check-docs.sh` exits 0 ("docs OK") — the first run failed on a link to the map file that BUILD-ORDERS will create; the row now names it without a path link. No gate file, app code, RULES.md or DECISIONS.md touched. US$0.

**Not labelled:** the current Lead labels it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqG3pisqBAmSy8aFr9
