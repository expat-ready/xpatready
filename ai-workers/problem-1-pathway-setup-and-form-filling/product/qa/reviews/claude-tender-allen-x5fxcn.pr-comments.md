<!-- R1.57 QA-885 (branch claude/tender-allen-x5fxcn): lines for the qa PR opener or the Founder desk to post, each as its own PR comment, in this order. -->

1. Review round 1 (Opus reviewer, on 3a5a6ef560a5038b18be951f6fb6c66fa2977376, the only code commit): Approve, 0 Important, 3 Nits, 0 Pre-existing. The Nits are answered here with no code change, so the approved commit stays the head's code:
   * **N1 (the radio's locator is tied to its frame's index):** the radio is found, checked and polled within about 3 s, in one burst. If Stripe reorders its frames in that window, the walk stops at W4 with the named cause, never silently. Kept as it is.
   * **N2 (the no-choice note claims CAD without checking):** the branch runs only when no `#currency-cad` exists after the card number shows. Lead 43's trace has the currency frame, so this branch is not the path the trace shows. If it ever runs, the note is in the log beside W5's failure. Kept as it is; it can be tightened if a run takes it.
   * **N3 (the label fallback matches only `label[for]`):** the trace's radio has its own id, and `setChecked` with force is the main path; the label is a second try only. Kept as it is.

2. The gate line, exactly (full head SHA of the approved code):

Reviewer: Approve 3a5a6ef560a5038b18be951f6fb6c66fa2977376

3. Keyed proof: walks-stripe runs j_57 only on main, so the run on this PR's merge decides W4. The fix lane reports that run's W4 line, or the failing step from its trace, and stops.
