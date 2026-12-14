# FOCUS-FRAME (CR-183): where the work stands (screens lane, branch claude/charming-volta-hfq0ze)

Pushed before the account switch (14 Dec); no PR yet (no pr-body file, so the opener has not opened one).

Done on the branch:
* `web/src/lib/focus-soon.ts`: `focusSoon(get, { frames, may, ready, then, retake })`: tries now, after the render (microtask), then a few frames; a move is confirmed on a frame; never takes focus back unless `retake`.
* `template-page.tsx` `insert()` uses it (`ready`: the new text is in the box; `then`: the caret after the mark). Its local selector `focusSoon` (50 ms timer) is untouched.
* `components/bulk-lines.tsx` uses it (`back`: `may: lost, retake`; Undo: `retake`), same behaviour as its own helper.
* `tests/check_focus_frame_sites.ts`: counts raw `requestAnimationFrame(() => …focus())` sites (127 after this change; 128 on main ceed1f1e7) and fails above CEILING; counter pass and fail. 4/4 PASS.
* `web/src/MODULE.rows/FOCUS-FRAME.md`.

Next steps (row's Done when):
1. `tsc` on web (not run yet) and eslint on the changed files.
2. `check_pf120_templates_browser.ts`, K walk: type "Hello {{ client_name }}, your booking on ", Tab to `[data-insert-field="booking_date"]`, Enter, read the caret right after the mark (focus in the body), type " is confirmed.", save; expected WhatsApp body "Hello {{ client_name }}, your booking on {{ booking_date }} is confirmed.". Add `PF120_CPU_SLOWDOWN` (CDP `Emulation.setCPUThrottlingRate`) in `fresh()`.
3. Rebuild web; 10 runs in a row with `PF120_CPU_SLOWDOWN=4`, fresh isolated copy each; mutation: `insert()` back to the bare frame → the throttled check fails.
4. Reviewer (Opus) on the head, pr-body file in product/qa/reviews/claude-charming-volta-hfq0ze.pr-body.md, push.
