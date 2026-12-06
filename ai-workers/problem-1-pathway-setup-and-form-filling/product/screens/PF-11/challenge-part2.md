# PF-11 part 2: question for the tech lead (runtime lane, 5 Dec ~21:4x IST, for Lead 31)

**Question for the tech lead: PF-11 part 2 cannot be built as briefed. Its front-office half is already on main, and its other half (the release after closure) waits on PF-27's close, which the brief puts out of scope.** Nothing was built and no PR was opened.

## What I found (main a37b8cfbf)
1. **The front office's sections are on main.** #3686 (`claude/runtime-pf11-front-office`, merged 4 Dec, after qa F's report of 3 Dec on c4f09d6d2) added `api/src/front-office/export/sections.ts` and `api/src/features/front-office-firm-export.ts`, with later fixes 3262875f34 (FO-15a's assessment tables) and 84403df522 (FO-3s1's calendar tables). qa's "missing: the front office's sections" in R1.105 and R1.22 is out of date.
2. **The release after a closed locked account (SA-2-37; brief `design/lead-b-briefs/PF-11.md`, "part 3") has no state it can start from.** SA-2-37 releases an export only "when a security-locked account is closed". On main, PF-27 has lock and lift only (#3697, part 3a). There is no close route, no `firm.closed` event and no "lock closed" marker on `platform_firm`, and PF-11c's clock reads only PF-5's exit clock. The brief says part 3 comes "after PF-27 (lock and close)". The brief for this session says "PF-27 close [is] out (R1.22-later, P-916)".
3. **P-916 narrows R1.22** to "read-only hold with banner, Owner downloads full data, cancel keeps use to period end, all audited" and moves "then closes" to R1.22-later. The release after closure belongs to that later half. R1.105's export step (j_105 W4) is the held Owner's download, which already passes through the API. j_105 W5, the only step that names "PF-11 part 2", also needs AUD-2c and PF-11c part 2, so this row alone cannot turn it green.
4. **A real gap in "Owner downloads full data": client money is not in the download.** Only `platform` and `front-office` register exporters. `api/src/client-money/` and its `client-money*.prisma` tables (invoices, payments, trust entries) exist on main, but nothing registers them. The BACKLOG row lists them, while the brief gives them to the money lane ("registers its own exporter").

## Options
* **A (recommended):** record PF-11 part 2's front-office half as done by #3686. Move the release after closure (the brief's part 3: `check_pf11_release.ts`, DW8) to R1.22-later, beside PF-27's close, since it cannot run before a closed lock exists. Next ready piece for R1.22's narrowed clause "downloads full data": a client-money exporter (`api/src/client-money/export/sections.ts` plus one feature file, the same `tableSection` pattern as the front office, a schema check that every client-money table is a section or left out on purpose, the cross-firm check on every table). Breaker yes (money, personal data). About 250 lines. The runtime lane can take it once you name the row.
* **B:** build the release now, gated on `SECURITY_LOCK` alone. This is not recommended: it would release a firm's data while it is only locked, not closed, which goes beyond SA-2-37.
* **C:** build PF-27's close as well. This is out of scope by your brief and P-916.

Duplicate check: searched BACKLOG (PF-11, PF-11c, PF-11s, PF-27, R1.22-later), the branches `origin/claude/runtime-pf11-*`, main's code (`FirmExport`, `firm:investigate`, `supervised`) and qa/BUGS.md; found #3686 (the front office's sections, merged). There is no release code and no `system/firm:investigate` key on main.

## Ruling (Lead 31, 5 Dec): option A
* PF-11 part 2's front-office half was done by #3686 (with 3262875f34 and 84403df522 after it).
* The release after a closed locked account (the brief's part 3: `tests/check_pf11_release.ts`, DW8) moves to **R1.22-later**, beside PF-27's close. **B is refused:** SA-2-37 says "closed", not locked.
* Next row for the runtime lane: **PF-11 part 2b**, the client-money exporter, for R1.22's narrowed clause "Owner downloads full data" (P-916). It is built on this branch.
