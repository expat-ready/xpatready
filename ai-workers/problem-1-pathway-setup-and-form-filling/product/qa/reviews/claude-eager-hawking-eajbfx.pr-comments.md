<!-- qa lane (milestone M3-UI, lane 1, P-1009), branch claude/eager-hawking-eajbfx, PR #6818, 13 Dec: steps for the Lead, since a lane's label, ready and PR edit are refused by hook P-911. -->

1. Label #6818 `review: approved` (records PR: the scorecard `qa/ui-proven-2026-12-13.md`, QA-1110..1119, QA-1130 in `qa/BUGS.md`, four qa scripts in `studio/tests/qa/ui-proven-1213/` that no suite runs). It was opened as a normal PR, not a draft; no ready step is needed.
2. STATE "UI proven N/28": **+0 from this lane** (7 of 8 scored, none counts). It would be +5 (PL-20, PL-16b, PL-1, PL-5, PL-14) once QA-1110 is fixed.
3. Question for the tech lead: PL-6 is not scored, because its capture needs Playwright's ffmpeg-1013 and a cloud image has 1011. Recommendation: run `capture-demo.ts` on a GitHub runner or on the Mac, then send this lane (or any qa lane) the capture to score.
4. Question for the tech lead: QA-1110 (off-scale type sizes on every screen) is a Must under EXPERIENCE §1 [M] and BIC-19, and alone it keeps every screen from counting. Recommendation: keep it a Must and fix it once in the shared chip and heading components (PL-22b) before the remaining rows are re-scored.
5. Question for the tech lead: PL-16b is suites plus the story's data, not a screen. Recommendation: decide whether it is one of the 28.
