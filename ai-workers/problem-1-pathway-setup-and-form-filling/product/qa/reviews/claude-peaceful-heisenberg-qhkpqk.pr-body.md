Title: test(R1.54-BSDLG): j_54 W2 on BoldSign — pick a signature style before "Save & use"; fail with BoldSign's words if the dialog stays open

**Row R1.54-BSDLG (founder desk 3, from Lead 50); QA-879 try 2 of 3; screens lane.** This PR changes only `tests/journeys/j_54.ts`'s `signBoldSignPage`, plus a small `dialogStuck` helper beside it. No app code, no workflow. Live AI off, US$0.

Run 47772380258 (walks-boldsign on main at 6f715a4c0) got past the disclosure (#5662's fix). Its W2 then stopped in BoldSign's signature dialog: "clicked: disclosure, continue, start signing, signature box, use, use, use, …".

## Explainer
What the replay shows (artifact 16037954903, `trace-1.zip`, read before any change, P-502):
* The dialog opens on **Type**. "Your name" (`#signatureControl_signNameTextbox`) is already filled with the signer's name, so `fill()` and keyup were not the cause.
* Below the name are four typed styles. Each is a `role="button"` labelled "Choose font N of 4 for the signature text", and none is picked.
* The button is **"Save & use"** (`.bs-use-button`). Every click answered with the toast **"Choose your signature type"** (screencast at the 2nd Use click), and the dialog stayed open.

The one cause: no signature style was picked.

What changed:
* In the dialog, the walk clicks Type, then types the name key by key **only if the box is empty** (`pressSequentially`, so BoldSign's key events fire). It then picks **"Choose font 1 of N"** and clicks **Save & use**. "save & use" is added to the button words.
* If the dialog is still open 5 s after Save & use, the walk stops at once. W2 fails with the reason: `BoldSign's signature dialog stayed open 5 s after Save & use; BoldSign said "<BoldSign's toast or alert>" (clicked: …; dialog kept in boldsign-dialog/ beside the recording)`.
* On a recorded walk (`WALK_OUT`), the dialog's HTML and a screenshot go to `boldsign-dialog/` in the uploaded artifact, so a next stop is read, not guessed.

What could break: nothing on the stand-in rail, because `signBoldSignPage` runs only with the BoldSign key. Finish and its confirmation, after the dialog, have not yet been reached on BoldSign. If one stops, W2's "clicked:" list names it.

## Plan
1. Read run 47772380258's log and replay 16037954903 (done). 2. Fix the one cause and add the 5 s stop with BoldSign's words and the saved dialog (done). 3. Prove both paths on BoldSign's own dialog markup (ids, classes and aria-labels from the trace) in Chromium (done). 4. j_54 on the stand-in rail, fresh copy. 5. A fresh reviewer. 6. walks-boldsign on main: see Questions.

## Done when; stop after 3 tries
Done when (founder desk 3): walks-boldsign is green with its run id in this PR, j_54 runs end to end, and a fresh reviewer approves. Stop after 3 tries and report.

Mutation: drop the style click (`tryClick("style", …)`) on the replayed dialog, which answers "Choose your signature type" until a style is picked -> Save & use leaves the dialog open, and the walk stops in 5 s with `BoldSign said "Choose your signature type"` (the run's failure, now in words); with the style click -> the dialog closes.

## Checks
* BoldSign's dialog markup from the trace, in Chromium:
  * style picked: `seen: style, save & use; closed: true`;
  * dialog kept open: `closed: false, said: "Choose your signature type"`, so the stop line carries BoldSign's words.
* j_54 on the stand-in rail, fresh isolated copy (`isolated.sh bsdlg 4446`): in the hand-over comment.
* `tsc` on j_54.ts and `eslint`: in the hand-over comment.

## Questions for the tech lead
* **walks-boldsign cannot run on this branch.** `walks-boldsign.yml` runs only `if: github.ref == 'refs/heads/main'`, and its environment `boldsign-test` allows main only. The lane REST guard also refuses a dispatch from this lane (P-911, quoted on #5662). Recommendation: merge on the stand-in run, the replayed proof and a fresh reviewer, then dispatch walks-boldsign on main and add its run id here. If it stops, the new stop line and `boldsign-dialog/` say why, for try 3.

## Size
One test file: `signBoldSignPage` and its helper `dialogStuck`.

Cost: US$0, no model call, and no vendor call from this lane: BoldSign's page was read from the recorded trace. Docs read: none (Playwright's `pressSequentially`, `waitFor({ state: "hidden" })` and `locator.or` are already used in this repository).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowpEwGxqpvE9vN7QUU
