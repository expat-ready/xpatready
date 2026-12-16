<!-- qa R1.5, branch claude/qa-r15-gh-walk, PR #5795: lines for the Lead or the desk. -->

1. Title: set #5795's title to the body file's first line (`qa: R1.5 — j_5 walks clause 2 ...`); it now carries a test change (tests/journeys/j_5.ts), not records only.
2. After merge: dispatch walks.yml on main with journeys "j_5"; send qa the run id. qa then writes it as clause 2's evidence.
3. Nightly C-ids: none. R1.5 has no acceptance pack, so nightly cannot test it; do not re-dispatch nightly for R1.5.
