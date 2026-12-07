<!-- R1.57 QA-885b (branch claude/tender-allen-x5fxcn): lines for the qa PR opener or the Founder desk to post, each as its own PR comment, in this order. The QA-885 lines that were here are on #5539. -->

1. Review round 1 (Opus reviewer, on c241e72f442c7fa75667e166ea70a86e6ac3baae, the only code commit): Approve, 0 Important, 1 Nit, 0 Pre-existing. The Nit is answered here with no code change, so the approved commit stays the head's code:
   * **N1 (the "came without account" NOTE can repeat on every 2 s pass):** it appears only if Stripe leaves `account` out of listed events, and then it is the evidence that the walk set it. Noise in the log only, nothing wrong. Kept as it is; one line per event can come in a later change if a run shows it.

2. The gate line, exactly (full head SHA of the approved code):

Reviewer: Approve c241e72f442c7fa75667e166ea70a86e6ac3baae

3. Keyed proof: walks-stripe walks j_57 only on main, so the run on this PR's merge decides W5, W6 and W9; then qa re-walks R1.57 keyed on main.
