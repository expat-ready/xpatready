**For the founder's morning list (Lead 12, 18 Dec 04:1x IST):** apply `product/qa/reviews/claude-runtime-phone-staging-walk.workflow.patch` to `.github/workflows/staging-walk.yml` (workflow files are merged by the founder only); until then this PR waits, and QA-1460's phone run on staging waits on it.

**PHONE-STAGING-WALK (P-1080): the staging walk gets a phone mode, so P-1080's phone checks can run on staging itself.** Asked by the founder through the Founder desk on 18 Dec, after the qa retest (#7649) could not walk staging from a qa lane: staging needs a real password and authenticator code, which only the GitHub job may read.

**What changes**
* `studio/tests/check_r15_staging_walk.ts <url> --phone`: signs in as the smoke staff user at 390 × 844 (the same password, code and time limit as the walk's step 1). It opens Home and checks it as a person would on a phone: no sideways scroll, no cut or off-screen text, no overlapping controls, controls at least 24 × 24 px, focus visible, axe 0 serious. It keeps one masked screenshot and signs out. Moments 1-4 (client link, questionnaire, upload, signing) print SKIP with the reason: no client can sign in on staging today (`design/staging-personas-2026-12-17.md`). They are walked on a copy by `tests/qa/phone_390_moments.ts` (#7649). A moment that fails is a FAIL line and the run stays green (P-1080: film it on desktop, log it). A run that reaches no verdict exits 1.
* `studio/tests/lib/phone-look.ts`: those checks as one function, to share with the qa copy walk.
* **Workflow (proposed, not changed: P-314; the founder merges pipeline files):** `product/qa/reviews/claude-runtime-phone-staging-walk.workflow.patch` adds the input `phone` (boolean, default false) to `staging-walk.yml`. When ticked, the job runs `--phone` instead of the walk. Its summary is "Staging phone walk (P-1080)", and the screenshot lands in the usual `staging-walk-<run>` artifact. Ticking film and phone together is an error before the secret is read. Nothing else in the job changes: the same triggers, quiet-staging wait, role, single secret id, permissions and film path.
* `tests/check_film_staging_signin.ts`: its usage-line pattern accepts the new `[--film | --phone]` (exits unchanged).

**Tests (this copy, main a9ea7d9608)**
* New `tests/check_phone_staging_walk.ts`, against a stub sign-in page (never staging): **10/10 PASS**. P1 a phone-fit Home gives PASS, four SKIPs, sign-in with the email, password and a code of the key, sign-out, and a 780 px screenshot. P2 a cut menu and a 16 px button give a FAIL line, exit 0. P3 stuck at the code step: exit 1, no verdict. P4 bad secret or self-signed: exit 1, nothing opened. P5 no secret printed. U1 usage. W0-W3 the workflow with the patch applied.
* `tests/check_film_staging_signin.ts`: every check passed (F1-F12 SKIP here, no ffmpeg; CI runs them). With the patch applied to the live workflow: its W0-W4 still pass, as do the new W0-W3.
* `product/tools/typecheck.mjs`: no new type errors (15 known).

**After the merge, and the founder's apply of the workflow patch:** Actions › staging-walk › Run workflow on main, tick **phone**, or `gh workflow run staging-walk.yml --ref main -f phone=true`. Today it should FAIL moment 5 as QA-1460 describes, and that is a logged bug, not a red run.

**Not reviewed yet:** this cloud lane's GitHub token is refused. It could not run the reviewer agent, label this PR or comment. The Lead decides the row and the review.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpbXp7qUXiENR9YMAc
