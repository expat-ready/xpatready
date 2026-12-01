**What and why.** Shaping lane S1 (P-872), records PR 5: R1.107, R1.112 and R1.36, shaping only what is missing and naming the existing rows. Only `product/BACKLOG.md` changes. Main ed969dc37 is merged in (no conflict).

**Checks and results**
- `task-spec.py` PF-20f → exit 0. PF-20, PF-20s, PF-19c and PF-21 → exit 0, now that a table header is repeated above PF-19ad (Lead 9, Q2). PF-19ad itself still has no Source line, which was already true before.
- AS-2a2 and J-36 → exit 0 with the tooling PR `claude/tooling-s1-r1row-as-j` (R1_ROW reads AS- and J- ids; Lead 10). Before it, the tool answered "no Release 1 row", as it does for AS-2d1, AS-2c and J-5 on main.
- trace `--check`, run as CI runs it → 0 fails, with both the current and the widened tool. `check-docs.sh` → exit 0.

**R1.107.** Shaped and approved in `screens/AS-2/shape.md` (Lead 5, #3663); AS-2a merged.
- New **AS-2a2**: the combination page for an assessment-only release says "Assessment only", with no Open a case and no forms to-do, and each gate shows its source (review m6 on #3663). Touch: `engine/setup-checklist.ts`, `web/src/pages/combination.tsx`, a new browser test. Relies on: AG-3-19, AG-3-13, P-650, P-577.
- **AS-2d1 and AS-2d2** amended (old text kept) to the shape and P-831's five streams. Files go to `samples/provincial-streams/`; AS-2d1 starts with C3.6's gate kind. Both wait only on AS-2a (merged).

**R1.112.** No row needed:
- FO-3v part 1 merged (#3418).
- FO-3v part 2 (Zoom) held until Zoom approves our app (P-580).
- Meet links in R1.43's FO-3s rows (held on Google OAuth).
- Teams with FO-3s3 (deferred, P-621).

**R1.36.** The six-part plan is in #3646's body; PF-20 part 1 merged; FO-12b, FO-12c, FO-12s and PF-20s are rows.
- New **PF-20f**: #3646's round-2 minors n1-n4 and n6, until now only in a PR comment (AGENTS rule 10). Touch: `automation/engine.ts`, `registry.ts`, `tests/check_pf20_engine.ts`. Relies on: AG-2-31/33/59, P-584 (2).
- New **J-36**: the journey W1-W4 with `Completes: R1.36`. Relies on: AG-2-31/33/90/91, P-606.

PF-20f and AS-2a2 are ready. J-36 is ready once its parts merge. **Merge the tooling PR first** so `task-spec.py` reads AS-2a2 and J-36.

**Done when:** every row passes `task-spec.py` (with the tooling PR), pr-rules and trace are green, and the Lead approves. **Risk:** low (records only). **How to revert:** revert this PR. **Cost:** US$0.

Item: none (records)
Duplicate check: read origin/main ed969dc37 on 1 Dec; open PRs searched for AS-2a2, AS-2d, FO-12b, FO-12c and PF-20 parts (none open); every open PR's file list checked against the touch lists.

---

## S1 hand-over (1 Dec ~10:3x IST; context about 46%, Lead 10's limit)

**State of the lane**
- Merged: re-wave #4390; rows #4408 (PF-116, PF-119, PF-121).
- Pushed, opened by the Lead from the bodies on branch `claude/records-s1-bodies`: `claude/tooling-s1-r1row-as-j` (R1_ROW), and `claude/records-s1-shaping-3`, `-4` and `-5` (this PR). All have main ed969dc37 merged in, merge cleanly into each other, and pass trace `--check` (0 fails).
- Open questions: batch 3's Question 2 (cite SA-07 Appendix A's template grants into PF-120).

**Next, in the brief's order**
1. R1.52, R1.66 and R1.97: shape only what is missing and name the existing rows. For R1.97, the AUD-1c hash chain (#2129, parked by P-707) and its write-once export (needs the cloud account) are marked waits on, not ready. R1.52 and R1.66 are wave 4 (held: Google OAuth, AWS).
2. Then the follow-up rows from the Lead's 30 Nov rulings:
   - R1.60 parts a2 and b (`screens/R1.60/rules.md` on #3371).
   - An import undo voids an import's consent through a new ConsentPort operation (PF-19a; #4370).
   - The client portal's read of CLIENT_VISIBLE notes, after PF-4p (#4375).
   - A support session closes when the staff member loses `system/firm:impersonate` (R8-m1 on #3675).
   - #3864's r3-m1..m6 Minors and two Nits (R1.79).
   - FO-5p's follow-ups on #4374: the service methods made public after #3681 and #3424, the preview button, a guard against a double "Send me a test", and more preview record types.

**How S1 works (learned the hard way)**
- Requirement text only from `task-spec.py`, run on a scratch copy of BACKLOG with `--backlog` (P-604).
- Every hash from `trace-requirements.py --cite`; never type one (14 hand-typed hashes were all wrong).
- No "map row N" in a Source cell: trace `--check` fails it. Run `--check` as CI does, with main's `history/BACKLOG-done-*.md` beside the base.
- Insert new rows away from other open PRs' BACKLOG hunks (read the hunks with `gh api pulls/N/files`).
- Snapshot every open PR's file list once per batch and check the touch lists against it.
- GitHub writes (create or edit a PR, comment) are refused in this session; the Lead opens PRs from body files.
- Allowances so far: SA8-D15 (PF-119's viewer, for the builder); SA-06 and SA-07 Appendix A for PF-113, PF-114 and PF-118's grants; SA-09 BR-1 and BR-3.
- Tool limits: `trace-requirements.py` cannot cite table-cell ids (SA7-D33, SA8-D15); PF-19ad has no Source.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda6kgH19wDMaFyYpKXr
