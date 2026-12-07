# Question for the tech lead: R1.98's LMIA case-side gap (runtime lane, 7 Dec)

Lead 46 asked for the next row: the LMIA case-side gap of R1.98 (P-916). The gap is eight backlog rows and none is built on main (aa8cca580d): CS-98r (rule tables, configurator lane, schema), CS-98a (the LMIA file's own tables, schema), CS-98b-e (set-up, recruitment, submission and decision, workers; API only, each on CS-98a's tables), CS-98s1/s2 (screens, concept first).

The runtime lane's first row in order is **CS-98a**: a new area file `case-corporate.prisma` and one migration. It needs the breaker (schema).

**Blocked: the schema baton (P-228).** Three open PRs carry migrations now: #5534 and #5606 (CS-W4 case walls 2 and 3) and #5609 (PF-11c firm deletion). P-228 allows one migration in flight, or two when both only add new tables.

**Recommendation:** give CS-98a the baton once #5534/#5606 land (it only adds 7 new tables and one slot line on `Case`), and keep CS-98b-e in order after it. Until then, the lane stops here: no PR opened, no code written. Alternative: name another ready runtime row for now.

Branch: claude/runtime-lmia-case-gap (from origin/main aa8cca580d). Done when for CS-98a: the row's tests (a second corp_job refused; a cross-firm position refused; approved > requested refused; firm_id from app.firm_id; a cross-firm case link refused; re-stamp clean; DW11 current_step) in tests/check_cs98a_corporate_schema.ts; stop after 3 tries.

**Answered (Lead 46, 7 Dec):** "build CS-98a now on claude/runtime-lmia-case-gap. Write the migration, but hold the PR until #5534 and #5606 have merged; then stamp it after their slots (after 20261207110000) and open the PR." So the "no code written" line above is no longer true: the schema, migration and test are on the branch, and the PR body is held (`claude-runtime-lmia-case-gap.pr-body.held.md`) until those two merge and the migration is re-stamped.
