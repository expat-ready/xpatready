# PR 7410 (STRAY-CASE-NOTFOUND): steps for the Lead that this lane may not take

* 16 Dec 15:3x UTC: **re-run failed part 1** of run 49823222639 on head e2adc3661ccd0f5d41463432faa58a95d93bab1b (https://github.com/expat-ready/xpatready/actions/runs/49823222639/job/153511784548). No code cause: `check_runtime_r1c.cjs` FAIL `axe: client-group-remove-confirm has no WCAG A/AA violation — color-contrast (1): .bg-danger`. The same suite on this head passed 146/146, exit 0, on two fresh isolated copies (:4447). Parts 2 to 6 of the run were green. This lane tried the re-run and was refused, word for word: "Rule P-911 (lane REST): `repos/expat-ready/xpatready/actions/runs/49823222639/rerun-failed-jobs` is not one of the two allowed paths (repos/expat-ready/xpatready/pulls, repos/expat-ready/xpatready/issues/<n>/comments)." No built-in browser is available in this cloud session.

## For the Lead to post on PR 7410 (16 Dec, 17:2x UTC): the review r3 verdict
The merge queue's shard 22 red (`check_qa317_sheet_browser.ts` "break F1", the intended Page-not-found change) was fixed in 353fa57dc2, and review r3 of the delta 99ce1e3fb4..353fa57dc2 approves it (0 Important, 0 Nit; `review-r3.md`). The lane's post of this line was refused, word for word: "Rule P-911 (lane REST): the body holds gate line(s) the Lead posts, not a lane: 'Reviewer: Approve 353fa57dc21e6edcfd446d2eea5c76a4dbd058ea'. Fix: keep those lines in product/qa/reviews/<branch>.pr-comments.md for the Lead; post the rest." Line to post:

Reviewer: Approve 353fa57dc21e6edcfd446d2eea5c76a4dbd058ea
