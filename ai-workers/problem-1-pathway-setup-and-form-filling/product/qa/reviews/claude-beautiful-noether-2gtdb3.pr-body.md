**What and why.** DEMO-SCRIPT (CR-837, BACKLOG row DEMO-SCRIPT; R1.80 "Demo cut"; P-990, P-989). The founder's demo: rehearsal Sat 12 Dec evening, video Sun 13 Dec, fallback Mon 14 Dec. This adds the 3-minute script on the finished story (IR-2d) and a check that every scene stands on a capability that is **Works** on main and on a journey file that exists. qa rehearses from it tonight (DEMO-REHEARSAL); PL-6 captures from it.

evidence lane: no app code changes.

**Plan.**
* `product/design/demo-script-2026-12.md`: 12 scenes (11 product scenes and 1 concept scene), from the audit's 3-minute script (`design/investor-ready-audit-2026-12-07.md` §4). Each scene has its time, its URL on the golden copy, what to click, what the viewer sees, the words, the capabilities behind it and its journey (walk, pack or browser check). Fallbacks per scene. No immigration value is spoken: fees are "worked out and cited", never a number (AGENTS rule 4).
* AI (P-989, P-990 D2): scene 9 shows the built assists (C6.5 document reading, C7.5 form review, C3.2 field-map review) as recorded runs replayed at US$0, with a person deciding. Scene 12 is the one labelled concept scene, "Concept: not built" (the Set-up co-pilot).
* `product/tools/demo-script-check.py`: reads the Scenes table and `qa/CAPABILITIES.md` from a git ref (origin/main by default). It fails a scene that names a capability that is not Works, a journey path that does not exist or is not a walk, pack or check, or an empty cell. It allows exactly one concept scene, and that scene must carry the label.
* `product/tools/test-demo-script-check.sh`: the self-tests (the pass and five mutations).

**Checks and results** (each command and its exit code):
* `python3 -I product/tools/demo-script-check.py`: **exit 0, 12 scenes, 0 failing, capabilities read on origin/main (145bf8b43a)**. Scenes 1–11 each PASS with their capabilities Works; scene 12 PASS as the one concept scene.
* `bash product/tools/test-demo-script-check.sh`: **exit 0, 6 passed, 0 failed**.
* **Mutation:** scene 6 names R1.5 (Partial) → `FAIL scene 6 (The case opens itself): R1.5 is Partial on origin/main`, exit 1. A missing journey file (`j_9999.ts`), a second concept scene, a concept scene without "Concept: not built", and an id that is no row each fail too, exit 1.

**Before and after:** nothing visible (a records page and a tool)

**On the demo:** nothing (no run on :4400)

**Cost:** US$0 (live AI off, no keys)

**Context share:** about 25% of this session.

**Risk:** low. It adds one design page and two tools. No app, pipeline or suite file changes. The check is not in ci (adding it to ci.yml would be a pipeline change, which the founder merges).

**How to revert:** revert this PR.

**Questions** (each with your recommendation):
* Question for the tech lead: scene 9 assumes the finished story's family case shows a replayed AI review in its Review section. The C7.5 pack proves the replay on its own fixture. Whether the golden reset puts one on the family case is not known on this commit. **Recommendation:** DEMO-REHEARSAL confirms tonight. If it is missing, use the scene's fallback (Rules findings only, the same words). No seed change before the video.
* Question for the tech lead: scene 2 films a live sign-up on the golden copy. **Recommendation:** keep it live, with the fallback written in (Home on the Sample firm).

Docs read: none (no new library API)

**Done when:** `demo-script-check.py` exits 0 on origin/main ✔ · a scene naming a Partial capability (R1.5) fails it, exit 1 ✔ · every scene names its URL, clicks, what the viewer sees, words and backing rows ✔ · the only scene with no Works row is the one labelled concept scene ✔. Stop after 3 tries.

Mutation: scene 6 naming R1.5 (Partial) makes `demo-script-check.py` exit 1, naming the scene (case 2 of `test-demo-script-check.sh`).

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs, git log origin/main and qa/BUGS.md for DEMO-SCRIPT, DEMO-REHEARSAL, DEMO-RECORD, PL-6 and "demo-script"; none (DEMO-SCRIPT's only record is the row and completion-register CR-837).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRZURAHHBrgY41keZf
