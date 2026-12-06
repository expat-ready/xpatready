# PR comments for the AS-2cs PR (branch claude/hopeful-curie-g04ot3), staged by the screens lane: the desk or the Lead posts these

Comment 1 (round 1, the worse of the reviewer's and the breaker's verdicts):

Reviewer: Changes badaa7dd0f95a805922bc971647e1a0d1768e054

Comment 2 (round 2, the gate line; P-318 (1)):

Reviewer: Approve be96116d383f8c2d0133b745c85e8e04d0342102

(0 Important, 1 Nit; `product/screens/AS-2cs/review.md` "Round 2". The head after it adds only records: `git diff be96116d38..HEAD --stat`
shows only `product/qa/reviews/claude-hopeful-curie-g04ot3.pr-body.md`, this file and `product/screens/AS-2cs/review.md`. The
ready opener needs an Approve on the exact head, so the line to post names the PR's head once the poster has checked that diff:
`Reviewer: Approve <PR head>`. After the rebase on main once #5263 merges, the rebased head needs that line again on a pure
rebase, or a new review.)

Comment 3 (checks on be96116d38): check_as2cs_share_browser 45/45 twice on fresh isolated copies; check_as2c_client_copy 39/39,
check_fo15b_assessment_api 40/40; check_fo15s_assessment_browser 56/56; j_107 23/23 (on badaa7dd0f; W5 by screen in the check's S3);
typecheck no new errors; eslint clean; graph exit 0; any 413 = base.

Comment 4 (Questions for the tech lead): the six in the PR body's "Questions".

Comment 5 (round 3, diff only since be96116d38, on a4f900c049: the merge of #5263's head b631c448ca and the AG02-D9(3) test):

Reviewer: Changes a4f900c0494cfaa892420bd12a605f1ddfbb0d16

(1 Important: after FO-15s's P-236 words came in, the dialog's "will receive" line named the staff screen's outcome word while the
client copy prints the template's word. Fixed at the root in the next commit: the line names no outcome; the client's word is read
only from the PDF preview; a check step fails on the old dialog.)

Comment 6 (Question for the tech lead): round 3 above had no "Lead allows round 3:" line (REVIEW.md §6); Lead 33's message of 6 Dec
asked for "a diff-only re-review" after the merge, which the lane read as that allowance. Recommend: post
`Lead allows round 3: diff-only re-review after the FO-15s merge (Lead 33, 6 Dec)` and `Lead allows round 4: Important 1's fix`,
or the lane runs a fresh reviewer on the whole head (REVIEW.md §6). Also: which outcome words should the client copy use after
P-236 (the template keeps "Likely eligible", the staff screens now say the case check's words)? Recommend: keep the client copy's
plain words (P-236's header names the case-check words for staff screens) and record it.

Comment 7 (fresh reviewer, whole head, REVIEW.md §6):

Fresh reviewer: Changes b580a3714b676392652b51edfbc295eab990e054

(2 Important: no loading or error state when the client copies read fails; a network failure on Open or the preview was an
unhandled page error. Both fixed in the next commit with fail steps (50 checks); on b580a37's web files the check fails at the first
one. `product/screens/AS-2cs/review-fresh.md`.)

Comment 8 (Question for the tech lead): the fresh reviewer asks for a diff-only round on the fix commit. That is a fifth review of
this PR (rounds 1-3 and the fresh reviewer). Recommend: post `Lead allows round 4: diff-only on the fresh reviewer's two fixes`; the
lane then runs it and stages `Reviewer: Approve <head>`. Also the fresh reviewer's question: the preview is re-checked only against
the newest override and review, not the firm setting; recommend adding the setting to AS-2s-f2's server-side check.

Comment 9 (round 4, diff only, b580a3714b..22436dc85a plus records, allowed by Lead 35; the gate line, P-318 (1)):

Reviewer: Approve 884afe34698afbdacd989b11d7ddee03b9d415a0

(0 Important, 0 Nit; both fresh-review Importants fixed at the root, each with a fail step; check 50/50 on the reviewer's own copy with
JOURNEY_STRICT=1; journey score 9.5/10; `product/screens/AS-2cs/review-fresh.md` "Round 4". The head after it adds only records:
`git diff 884afe3469..HEAD --stat` shows only `product/screens/AS-2cs/review-fresh.md` and this file. Post it as
`Reviewer: Approve <PR head>` once that diff is checked. After #5263 merges, the lane merges origin/main (a pure merge of main keeps
the line, P-318 (1)).)

Comment 10 (merge-only, diff-only re-review after the one merge of origin/main for QA-887, Lead 38, P-933; the gate line now):

Reviewer: Approve 83509c996cad127fd7be356312163126cbdf194d

(0 Important. The merge brings in only main's changes; every AS-2cs and FO-15s line is byte-identical to the round-4 approved
884afe3469; nothing main changed is used by AS-2cs (`screens/AS-2cs/review-fresh.md` "Merge re-review"). On 83509c996c:
check_as2cs_share_browser 50/50, check_fo15s 56/56, check_as2c_client_copy 39/39, check_fo15b 40/40 (run-suites, exit 0);
typecheck PASS after `prisma generate` (main's new tables). Commits after it are records only (`review-fresh.md`, this file, the
hand-over), so the line to post names the PR's head after `git diff 83509c996c..HEAD --stat`. #5263 (FO-15s) is still not in main.)

Comment 11 (merge after #5263 FO-15s merged: GitHub showed a conflict, so origin/main merged once more, P-270; diff-only re-review,
reviewer + breaker, Lead 38; the gate line now):

Reviewer: Approve b65e067b8fc26f61363ca5e831b3023d21fe2c0c

(0 Important. b65e067b8f merges origin/main 4021e1d77c cleanly; every AS-2cs and FO-15s line is byte-identical to the approved
83509c996c; the PR's diff vs main is now 19 files, all AS-2cs. Main's FO-12s Follow-ups section sits beside the panel and does not
touch it; main's one migration does not touch fo_assessment*. Breaker on its own copy: check_as2cs 50/50, focus/Escape, 1024 px and
200 % zoom, keyboard-only, reload mid-Share, follow-up + share in either order all held (`screens/AS-2cs/review-fresh.md`
"Merge re-review (main at b65e067b8f)", `break-report.md` "Merge break pass"). On b65e067b8f: check_as2cs_share_browser 50/50,
check_fo15s 56/56, check_as2c_client_copy 39/39, check_fo15b 40/40 (run-suites, exit 0); j_107 23/23; typecheck PASS (15 known).
Commits after it are records only (review-fresh.md, break-report.md, this file, the hand-over): post the line on the PR's head after
`git diff b65e067b8f..HEAD --stat`.)

Comment 12 (Lead 40's two suite failures on 0c7ac43799 fixed, Mac lane on the new account, 6 Dec ~22:xx IST; diff-only re-review;
the gate line now):

Reviewer: Approve dc88f9c1dcfadbad4f67fd2ed1fc24ae60642702

(0 Important. CI's parts (9) log: (1) axe color-contrast on `button[data-share-confirm]`, "the dialog, reviewed", 1st try only: the
shared Button's `transition-all` blends grey to blue for ~150 ms when the preview loads, and axe sampled the blend; Share now has
`transition-none` (tailwind-merge drops `transition-all`, checked), so only its two AA colour pairs are ever drawn. (2) "S3 pass:
Open shows the stored copy" got about:blank on both tries: CI installs Chrome Headless Shell (log: chromium-headless-shell v1248),
which has no PDF viewer, so Open's PDF arrives as a download and the tab stays blank. Product unchanged; the check now reads the
bytes Open hands over, as the tab's blob: or as the download, with every listener set before the click (`Promise.any`); the four
assertions are unchanged and an empty read still fails. Reviewer: Round Lead 40 (9c6d70beba) and Round Lead 40b (dc88f9c1dc) in
`screens/AS-2cs/review-fresh.md`. Not run on the Mac: this lane's sandbox refuses a browser launch (Chrome cannot create its
socket directory), so the suite's proof is CI's pr-suites on the new head. Commits after dc88f9c1dc are records only: post the
line on the PR's head after `git diff dc88f9c1dc..HEAD --stat`. main not merged in (no conflict, P-270).)
