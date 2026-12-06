# PR comments for the FO-6ds r154 part 1 PR (#5502, branch claude/peaceful-heisenberg-qhkpqk), staged by the screens lane: the desk or the Lead posts these

Comment 1 (the review line; REVIEW.md §6: round 2's Approve was on 456b3cb44a, and the J-54 W6 race fix 7fc8471061 came after it, so a fresh Opus reviewer that had read no earlier round reviewed the whole head):

Fresh reviewer: Approve 7fc8471061e018e5d871a123fa99c96c425f3538

(0 Important, 2 Nit, 0 new Pre-existing; the round 1 Pre-existing on `graph.mjs` still stands. Details in `product/screens/FO-6ds/review.md`, section "Fresh reviewer, whole head 7fc8471061", and `journey-test-fresh-reviewer-2026-12-06.md`; journey score 9/10. On its own isolated copies (:4447, :4448; stand-in rail, Live AI off) the reviewer ran `check_fo6ds_r154_browser` 43/43 twice, `check_fo6ds_send_browser` 51/51 and `j_54` 22/22, with W3 and W6 and the card's Signed copy button all PASS; `tsc` was clean and `graph.mjs --check` exit 0. The head after 7fc8471061 adds only records: `git diff 7fc8471061..HEAD --stat` lists `product/screens/FO-6ds/review.md`, `product/screens/FO-6ds/journey-test-fresh-reviewer-2026-12-06.md` and this file. So the line to post, once the poster has checked that diff, is `Reviewer: Approve <PR head>`, per P-318 (1)'s records-only rule.)

Nits, not fixed in this PR (each would move the head off the reviewed commit; the Lead may take them into part 2):
1. `firm-sign.tsx:166` (same pattern as `retainer-page.tsx:90`): the download's object URL is revoked right after `a.click()`. Revoke it on the next tick.
2. `firm-sign.tsx:68`: `firm?.name || repName` never falls back, because the signing read always returns a name. Prefer `repName(...)`, then the signer's name.

Left for rows (the reviewer's list): j_54 W3 by screens (qa's file); a test for the polling back-off; requests sent earlier with a firm signer stay Client signed until part 2 (G4).
