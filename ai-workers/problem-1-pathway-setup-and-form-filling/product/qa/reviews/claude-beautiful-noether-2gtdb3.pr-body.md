**What and why.** DEMO-SCRIPT (CR-837, BACKLOG row DEMO-SCRIPT; R1.80 "Demo cut"; P-990, P-989). The founder's demo: rehearsal Sat 12 Dec evening, video Sun 13 Dec, fallback Mon 14 Dec. This adds the 3-minute script on the finished story (IR-2d) and a check that every scene stands on a capability that is **Works** on main and on a journey file that exists. qa rehearses from it tonight (DEMO-REHEARSAL); PL-6 captures from it.

evidence lane: no app code changes.

**Plan.**
* `product/design/demo-script-2026-12.md`: 12 scenes (11 product scenes and 1 concept scene), from the audit's 3-minute script (`design/investor-ready-audit-2026-12-07.md` §4). Each scene has its time, its URL on the golden copy, what to click, what the viewer sees, the words, the capabilities behind it and its journey (walk, pack or browser check). Fallbacks per scene. No immigration value is spoken: fees are "worked out and cited", never a number (AGENTS rule 4).
* AI (P-989, P-990 D2): scene 9 shows the built assists (C6.5 document reading, C7.5 form review, C3.2 field-map review) as recorded runs replayed at US$0, with a person deciding. Scene 12 is the one labelled concept scene, "Concept: not built" (the Set-up co-pilot).
* `prototype/studio/tests/check_demo_script.ts`: reads the Scenes table and `qa/CAPABILITIES.md` from a git ref (origin/main by default). It fails a scene that names a capability that is not Works, a journey path that does not exist or is not a walk, pack or check, or an empty cell. It needs exactly one concept scene, carrying the label. It then runs six mutations on copies of the script, and each must fail.
* Moved out of `product/tools/` in round 2, because the stop check (P-314, P-521) keeps that folder for the tech lead.

**Checks and results** (each command and its exit code):
* `tsx studio/tests/check_demo_script.ts` (from `prototype/`): **exit 0, 7 passed, 0 failed, capabilities read on origin/main (145bf8b43a)**.
  * The script: 12 scenes, 0 failing. Scenes 1–11 each PASS with their capabilities Works; scene 12 PASS as the one concept scene.
  * **Mutations, each fails the check:** scene 6 naming R1.5 (Partial) fails, naming the scene ("R1.5 is Partial"). A missing journey file (`j_9999.ts`), a second concept scene, a concept scene without "Concept: not built", no concept scene, and an id that is no row each fail too.
* Round 1 review (fc9b09ab07): Changes, with 1 Important and 3 Nits, all fixed in round 2:
  * **Important:** scene 3 no longer says "as the regulator expects" (the Code names no check step). The 26 items are cited as Code s. 24(3), Unconfirmed: no counsel. "One typo, a refusal" is softened.
  * **Nits:** C3.2 is dropped from scene 9 (not filmed). Scene 9 quotes the app's real words ("Replayed", "A saved AI read, replayed: US$0"). Having no concept scene now fails.

**Before and after:** nothing visible (a records page and a tool)

**On the demo:** nothing (no run on :4400)

**Cost:** US$0 (live AI off, no keys)

**Context share:** about 25% of this session.

**Risk:** low. It adds one design page and one check under `studio/tests/` (not in any suite list). No app or pipeline file changes. The check is not in ci (adding it to ci.yml would be a pipeline change, which the founder merges).

**How to revert:** revert this PR.

**Questions** (each with your recommendation):
* Question for the tech lead: scene 9 assumes the finished story's family case shows a replayed AI review in its Review section. The C7.5 pack proves the replay on its own fixture. Whether the golden reset puts one on the family case is not known on this commit. **Recommendation:** DEMO-REHEARSAL confirms tonight. If it is missing, use the scene's fallback (Rules findings only, the same words). No seed change before the video.
* Question for the tech lead: scene 2 films a live sign-up on the golden copy. **Recommendation:** keep it live, with the fallback written in (Home on the Sample firm).

Docs read: none (no new library API)

**Done when:** `check_demo_script.ts` exits 0 on origin/main ✔ · a scene naming a Partial capability (R1.5) fails it ✔ · every scene names its URL, clicks, what the viewer sees, words and backing rows ✔ · the only scene with no Works row is the one labelled concept scene ✔. Stop after 3 tries.

Mutation: scene 6 naming R1.5 (Partial) fails `check_demo_script.ts`, naming the scene (its first mutation case).

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs, git log origin/main and qa/BUGS.md for DEMO-SCRIPT, DEMO-REHEARSAL, DEMO-RECORD, PL-6 and "demo-script"; none (DEMO-SCRIPT's only record is the row and completion-register CR-837).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRZURAHHBrgY41keZf
