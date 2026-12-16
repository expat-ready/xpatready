# PR comments for #5747 (rows R1.54-BSDLG / FO-6jb-f2, branch claude/peaceful-heisenberg-qhkpqk), staged by the screens lane: the desk or the Lead posts these

Comment 1 (the review line; a fresh Opus reviewer that had read no earlier round reviewed the whole diff):

Fresh reviewer: Approve 8eb0625f9e4d28dda550d654fdead86327fa75e9

(0 Important, 3 Nit, 0 Pre-existing: `product/screens/FO-6ds/review-bsdlg.md`. The reviewer ran the stand-in rail on its own copy (`isolated.sh frv2 4448`): 22/22. `tsc --strict --noUnusedLocals` and `eslint` on j_54.ts are clean.

The head after 8eb0625f9e adds only records. `git diff 8eb0625f9e..HEAD --stat` lists `product/screens/FO-6ds/review-bsdlg.md` and this file. So the line to post, once that diff is checked, is `Reviewer: Approve <PR head>` (P-318 (1), records only).)

Nits, not fixed here (each would move the head off the reviewed commit):
1. j_54.ts:204-211: `dialogStuck` sits between `signBoldSignPage`'s doc comment and the function. Move it above the comment.
2. j_54.ts:220-221: two `Date.now()` calls. Use one stamp, so the .html and .png from one stop share a name.
3. j_54.ts:269-270: when the name box is empty, wait up to 3 s for the style button. This path did not happen in run 47772380258, where the name was prefilled.

Comment 2 (walks-boldsign): a lane cannot dispatch it (P-911 refusal quoted on #5662), and the job runs on main only. After merge: dispatch walks-boldsign on main and add the run id to this PR. If W2, W3 or W7 stops, its line now carries BoldSign's own words, and `boldsign-dialog/` in the artifact holds the dialog's HTML and a screenshot.
