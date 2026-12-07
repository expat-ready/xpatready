# Fresh review: R1.54-BSDLG (j_54 W2, BoldSign's signature dialog)

Reviewed: `git diff origin/main...HEAD` on `claude/peaceful-heisenberg-qhkpqk` at `8eb0625f9e4d28dda550d654fdead86327fa75e9`, round 1, fresh reviewer.
Files: `prototype/studio/tests/journeys/j_54.ts` (`dialogStuck`, the dialog branch of `signBoldSignPage`) and `product/qa/reviews/claude-peaceful-heisenberg-qhkpqk.pr-body.md`.
This is a test-only change, so it is reviewed as code, not as a screen (no D1-D20 scores). The journey-test skill gives no score here because there is no user-facing screen. The stand-in rail run is below.

**Summary: 0 Important, 3 Nit, 0 Pre-existing.**

## The five checks

1. **The fix addresses exactly the cause from the trace.** In run 47772380258 the name was prefilled, no typed style was picked, and Save & use showed "Choose your signature type".
   * The change adds one click on the first style, `getByRole("button", { name: /^choose font 1 of \d+ for the signature text$/i })` (j_54.ts:270). It is scoped to `#bs-signature-dialog` and matches the aria-label in the trace.
   * Two other edits are not hit-and-trial. Neither changes behaviour when the name is prefilled, as it was in the run:
     * The name locator now looks for `#signatureControl_signNameTextbox` first.
     * `fill` became `pressSequentially`, and only for an empty box.
   * "save & use" was added to the button words. `.bs-use-button` already matched, so this is a harmless fallback.
   * The stuck path cannot loop: after one failed Save & use the walk returns at once. Run 47772380258 clicked "use" over and over instead.
2. **The 5 s stop makes W2 fail with a reason.**
   * If the dialog is not hidden within 5 s, the branch returns `dialogStuck(...)`, a non-"signed" string (j_54.ts:271-273).
   * That string flows: `finish()` (j_54.ts:308) → `signByEmail`'s `how` (j_54.ts:327-328) → W2's second `ok()` (j_54.ts:359-360).
   * W2's condition is `w2.signed && …`. The dialog never closed, so `signedOf` is false and W2 FAILs. The detail `{ how }` carries "BoldSign's signature dialog stayed open 5 s after Save & use; BoldSign said "…" (clicked: …)".
   * `waitFor({ state: "hidden" })` on the `filter({ visible: true })` locator resolves when the dialog is hidden or detached, so a closed dialog continues the loop correctly.
3. **Where the files go, and secrets.**
   * Files are written only under `join(WALK_OUT, "boldsign-dialog")`, and only when `WALK_OUT` is set. In walks-boldsign, `WALK_OUT` is `$RUNNER_TEMP/walk`, the folder that is already uploaded.
   * The log line passes through `ok()`, which runs `hideLinks` over the detail (j_54.ts:73). Toast and alert texts and click names hold no link.
   * Could the saved dialog HTML hold a link or token? It is only `#bs-signature-dialog`'s outerHTML. In principle that could include an `<img src>` or a hidden form token.
   * That adds no new exposure, for three reasons:
     * The same artifact already holds `trace-*.zip`, with full DOM snapshots of BoldSign's page and the navigation to the signing link.
     * The envelope is withdrawn at the walk's end (`revokeIfOpen`), so the link is dead once the artifact exists.
     * It is BoldSign's sandbox, with Sample signers.
   * No API key can reach the page or the files: the key stays server-side in the copy's env and is never put into the browser.
   * Not a finding.
4. **Stand-in rail.** `signBoldSignPage` is reached only from `finish()`'s `if (BOLDSIGN)` branch. I ran it on my own copy (`isolated.sh frv2 4448`, `PLATFORM_IDENTITY=local`): **22/22 passed** on `[rail: stand-in page]`, with no page error. Unaffected.
5. **TypeScript and readability.**
   * `mkdirSync`, `writeFileSync` and `join` are all used, and there are no unused variables.
   * `tsc --strict --noUnusedLocals` on j_54.ts gives no errors, and `eslint tests/journeys/j_54.ts` is clean.
   * The code reads well apart from the Nits below.

## Findings

* **Nit 1 (doc placement): j_54.ts:204-211.** `dialogStuck` was put between `signBoldSignPage`'s JSDoc block and the function. Two doc blocks now stack, and editors attach `signBoldSignPage`'s doc ("Returns "signed" or what stopped it") to nothing. Fix: move `dialogStuck` and its doc above line 204.
* **Nit 2 (paired evidence): j_54.ts:220-221.** `Date.now()` is called once for the `.html` name and again for the `.png` name, so the two files of one stop can carry different stamps. That matters when W2 and W3 both stop and four files sit side by side. Fix: `const stamp = Date.now();` and use it for both names.
* **Nit 3 (timing on a path not seen yet): j_54.ts:269-270.** When the name box is empty, the style is clicked right after `pressSequentially`. If BoldSign draws the styles only after the keys, `tryClick("style")` may find nothing, and the walk stops after 5 s. The stop is honest: "clicked:" lacks "style". The trace shows the name prefilled, so this path is not the run's cause. Fix if wanted: wait up to 3 s for the style button to be visible before `tryClick`.

## PR body
It is accurate against the diff. It states the cause and cites the run and the replay. The mutation is described. It states honestly that W2 on BoldSign can only be proven by a dispatch on main after the merge.

**Verdict: Approve** (no open Important; the Nits are optional).

Fresh reviewer: Approve 8eb0625f9e4d28dda550d654fdead86327fa75e9
