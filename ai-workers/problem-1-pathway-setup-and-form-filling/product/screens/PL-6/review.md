# PL-6 review, round 1 (CR-830, R1.80 "Demo cut")

**1 Important, 3 Nit, 0 Pre-existing**

Branch `claude/beautiful-noether-2gtdb3`, head 00c219d611de0523bb4bc22a6907c86a6dd843a9, base origin/main 7343284484.
This is an evidence (test-tool) PR with no app code and no screen. Risky paths (REVIEW.md §5): none.
I read the PR body, the BACKLOG row PL-6, `git diff origin/main..00c219d611`, the private delivery
(`expat-ready/private` ca79b49 `demo/2026-12-12-pl6/`: the how-to, capture.json, PNGs 05, 07, 09 and 10), and the
builder's capture.json files under `studio/var/demo-capture/2026-12-12T04-09-06` (PASS) and `…T04-15-06` (mutation).
As the brief asked, I did not run the capture.

## What holds (checked)
* **The chrome list parses all 8 entries.** I ran the script's own two regexes on `tests/check_ir1_recording_browser.ts:47-51`
  and got 8 of 8 back, `(simulated)`/i, `\(as [A-Z][^)]*\)` and `Prototype · demo workspace` included. Both capture.json
  files list the same 8.
* **Each failure exits non-zero.** A failed step, any chrome string or any `pageerror` marks the scene FAIL and sets
  `code = 1` (`capture-demo.ts:244-245`). A missing or extra scene sets 1 (`:232-235`). A thrown set-up step sets 1
  (`:254-255`). The copy failing exits 3 and no video exits 2. The mutation proves the chrome path: exit 1, scenes 6-10 FAIL,
  each naming its strings.
* **Scenes come from the script.** They are read from the `## Scenes` table of `design/demo-script-2026-12.md` (`:36-49`),
  and a scene with no step fails the run.
* **Isolation and cost.** :4400 is refused (`:27`). The copy is an isolated.sh copy with `AI_LIVE=off` and no keys. The
  browser aborts `stripe.com`, `fake-rail.example` and `signing.fake.invalid` (`:125`). Nothing in the script writes SQL; the
  only writes are by screens or by the reset tool `demo-golden.sh`.
* **Rule 4 (immigration values come from official sources):** 4500.00 is the seed's Sample prospect value
  (`samples/demo-front-office.json:10`). **Rule 5 (no personal names):** Daniel Haddad and the Raman family are the seed's
  made-up Sample people.
* **The how-to's labels and routes match the app:** Sales › Retainer templates (`sales-frame.tsx:58`), "Check and send"
  (`retainer-page.tsx:256`), My account › Trust (`account-sections.ts:32`), "Send me a code" and "Confirm code". The scene 9
  text matches PNG 09: Review says "No findings" and shows the "Rules checks run on every form…" line.
* `npx eslint --no-warn-ignored studio/tests/demo/capture-demo.ts`: exit 0. I skipped tsc: `api/tsconfig.json` includes only
  `../tests/*.ts`, not `tests/demo/`.

## Findings

**I1 (Important): a wrong evidence note, which made a PR claim and a tech-lead question false.**
- Where: `capture-demo.ts:196`, the scene 7 note `(await hand.count()) ? "reached by the officer's hand-off button" : "reached by address…"`.
- Bug class: state read after navigation.
- What goes wrong: the note re-counts the hand-off locator after the click has already left the case page. On
  `/questionnaire` the count is 0, so the note always says "no hand-off button showed".
- The capture shows the button was clicked:
  - Both capture.json files (and the private copy) end scene 7 at `/cases/<id>/questionnaire?from=user-O`.
  - Only the hand-off adds `?from=` (`web/src/runtime/cases.tsx:436,582`). The address fallback (`:194`) opens
    `/questionnaire` with no query.
  - PNG 07 shows "Hand back to the Case officer". The page shows that button only to the person who was handed over in
    this tab (`questionnaire.tsx:524-525`).
- Effect: three statements are false.
  - The PR body's finding "Scene 7: no hand-off button showed on the family case with recording on. The client's
    questionnaire was opened by address".
  - The tech-lead question "should scene 7 go back to the officer's hand-off?".
  - The scene 7 note in the delivered capture.json.
- Fix:
  - Store the count before the click (`const viaHandOff = (await hand.count()) > 0;`) and use it in both the branch and the
    note.
  - Correct the PR body's scene 7 line and drop that half of the question.
  - Correct the note in the private capture.json. You can also re-run the capture, but it is not needed: the film itself
    is right.
  - The how-to's scene 7 row ("from the officer's hand-off button; if none, by address") is already right.

**N1 (Nit): the reason given for scene 5 is wrong; the instruction is fine.**
- Where: the how-to's scene 5 row, the PR body's "Scene 5" line, and `capture-demo.ts:184`.
- Bug class: unproven claim.
- What they say: "a local copy has no signing-vendor page … signing cannot finish."
- What the app does: a `PLATFORM_ENVIRONMENT=local` copy registers the stand-in signing page
  (`features/front-office-signing.ts:36`, `signing/choose.ts:25`), so signing does finish locally. That page is titled "Test
  signing page (no real signature)" (`signing/fake-page.ts:59`).
- Why stopping at step 2 is still right: the page is a test page and must not be filmed. Paying does need a connected
  account (J-61 writes one by SQL).
- Fix: change the reason to "step 3 opens the local test signing page, which must not be filmed; paying needs a connected
  payment account".

**N2 (Nit): the commit labels disagree.**
- Where: `capture-demo.ts:33,257`.
- Bug class: mislabelled provenance.
- `capture.json` calls the working tree's HEAD `main`. The PASS capture records bfaf0f7388. That run started 5 s before
  9634e3d5b6 was committed, which is the commit the PR body names.
- Fix: rename the field `head`, add `main` from `git rev-parse origin/main`, and make the how-to and the PR body name the
  same commit.

**N3 (Nit): the drift guard is weak.**
- Where: `capture-demo.ts:56`.
- Bug class: partial parse accepted.
- What goes wrong: the floor `list.length < 5` lets a CHROME entry the regex cannot parse drop silently. One example is a
  label with a `"` in it. Then the stated "the two cannot drift" stops being true.
- Fix: compare against the count of `["` openers in the block, and stop with exit 2 when they differ.

## Journey score
Not scored (N/A). This PR has no screen and no app change, and the brief told me not to run the capture, so there is no
journey to walk. The 12 scenes were judged from the builder's capture.json files and the PNGs above.

## Questions (left-out work, P-582)
* Should the golden reset seed a retainer template? I agree with the PR's recommendation of a small runtime row after Sun 13 Dec.
* The how-to does not say how the founder becomes the client live for the scene 7 address fallback when recording mode
  hides the person picker. With I1 fixed, the hand-off button covers it.

## Could not check
I did not run the capture (6 minutes, needs a scratch ffmpeg). I did not watch `video.webm`.

Reviewer: Changes 00c219d611de0523bb4bc22a6907c86a6dd843a9

---

# PL-6 review, round 2 (diff only: 00c219d611..ba1db24c2044904cf3acb86f3fb7ac7d2b089334)

**0 Important, 0 Nit, 0 Pre-existing**

I read only `git diff 00c219d6 ba1db24c`: the script, the PR body, and this file, which is committed unchanged. I also read
the new run `studio/var/demo-capture/2026-12-12T04-31-47/capture.json` and the private commit b328b92 (the how-to and
capture.json). `npx eslint --no-warn-ignored studio/tests/demo/capture-demo.ts`: exit 0.

**Round 1 findings**
* **I1 (wrong evidence note): fixed, root cause.**
  * The hand-off count is now read once before the click (`byHandOff`, `capture-demo.ts:195`), and both the branch and the
    note use it (`:196,199`).
  * The new run's scene 7 says "reached by the officer's hand-off button" at `…/questionnaire?from=user-O`. The private
    capture.json says the same.
  * The PR body's scene 7 line is corrected, and that half of the tech-lead question is gone.
* **N1 (scene 5 reason): fixed.**
  * The script note (`:186`), the PR body and the how-to's scene 5 row now say: step 3 opens the local test signing page,
    which must not be filmed, and paying needs a connected payment account.
  * This matches `signing/fake-page.ts:59` and `signing/choose.ts:25`. The instruction is still "always stop at step 2".
* **N2 (commit labels): fixed.**
  * `capture.json` records `head` (HEAD) and `main` (origin/main) (`:33-34,260`). The new run has head 06e96910da and main
    2e3f756857.
  * The how-to's commit line names head 06e96910da on app main 7343284484 (the merge-base of 06e96910da and origin/main
    is 7343284484), with origin/main 2e3f756857 at the time. Its 10:01–10:07 IST matches the run's 04:31–04:37 UTC. The PR
    body's "Done when" line names the same commits and private b328b92.
* **N3 (weak drift guard): fixed.**
  * The parse now exits 2 unless the parsed count equals the number of `["` openers in the block (`:57-58`). Today that is
    8 of 8, and the new run lists the same 8 strings.

The new run is 12 of 12 PASS: no demo chrome and no page error at any scene. Nothing new in the diff.

**Journey score:** not scored (N/A), as in round 1. There is no screen and no app change.

Reviewer: Approve ba1db24c2044904cf3acb86f3fb7ac7d2b089334
