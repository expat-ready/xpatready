**What and why.** Row PF120-K-FLAKE (screens; Lead 44, from the founder's order of 7 Dec): `check_pf120_templates_browser.ts`'s "K pass: keyboard only … the WhatsApp draft is saved" failed both tries in merge batches 47711202618 and 47720057278, blocking #5530 and #5432. This PR fixes its root cause in the product, not with a retry.

**Root cause.** In CI every step of the walk was true (`toLink`, `toTab`, `onWa`, `toBody`, `toSave`, `kSaved`); only the saved WhatsApp body was wrong. The channel tabs' arrow-key handler (`template-page.tsx` `onTabKey`) moved focus to the new tab inside `requestAnimationFrame`. When a frame came late, as in CI's chrome-headless-shell (Playwright's own Chromium 1248, which CI installs), focus went back to the tab while the walk was already typing in the message. Save draft then saved a cut message. A person typing quickly on a slow machine loses typing the same way.
* Reproduced here by making every frame late: at 30 ms, three runs saved `"Hello {{ client_na"`, `"Hello {{ client_name "` and `"Hello {{ client_name }"` (exit 1 each). At 80, 150, 250 and 400 ms it passed, because the frame lands before or after the typing.
* Ruled out first:
  * 5/5 plain local runs pass.
  * 12 runs under load (6 in parallel, twice) pass.
  * main merged with #5530 passes (both failing runs held it).
  * the 8 suites before it in the failing part, replayed on one copy, then the check: 40/40.
  * the image's chrome-headless-shell 1243: 2/2.

**The fix.** The handler focuses the new tab at once: every tab is always drawn, so no frame is needed (`e.currentTarget.querySelector('#tpl-tab-…').focus()`). The K walk now runs with every frame 30 ms late (`addInitScript`), so any focus moved on a later frame fails it on every machine. The failure line also names the saved body (`waBody`).

Duplicate check: open PRs searched for "pf120", "template", "flake", "keyboard" at 01:0x UTC 7 Dec: only #5570 (QA-808, another suite); BACKLOG and qa/BUGS.md name no PF120-K row; none.

Done when: `tests/check_pf120_templates_browser.ts` passes 10 of 10 on a fresh isolated copy built from this branch, and a reviewer approves. Fail test: the same check against a copy of the old handler fails "K pass" every time with the frames late. Stop after 3 tries on the same test and ask the tech lead.

**Checks (local, isolated copies, live AI off)**
* Old handler (copy `kfl2`, main + #5530), with the new check: **exit 1, 39/40**, "K pass" FAIL.
* Fix, fresh copy `kfix` :4832, `tsx studio/tests/check_pf120_templates_browser.ts 4832 xr_studio_kfix` ten times: **10/10 exit 0, 40/40 each**. There is no `--repeat` option in the tools; this was a shell loop of ten.
* `web`: `tsc --noEmit` exit 0. eslint on template-page.tsx exit 0. `graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413 at base, 413 now.
* `run-suites.sh --changed origin/main..HEAD`: **309 suites chosen**, every browser suite, because `template-page.tsx` has no route found (the same as #5512). As the /next skill says for an ALL pick, I stopped it and ran only the touched files' suite, `check_pf120_templates_browser.ts`, 10 times (above); the PR's GitHub check runs the rest.
* Walk: the K walk is the keyboard walk at 1024 px: list → Tab to the template → Enter → Escape a dialog (focus back) → arrow to WhatsApp → type → Save draft. axe is clean at 1024.

Card unchanged: web/src/MODULE.md (no entry point, invariant, table or test added; PF-120-3.md already lists this check).
Mutation: the old handler fails the check (39/40) with the frames late. The fix passes 10/10.
Explainer: N/A (a focus fix inside one console page; no new behaviour to explain).
Docs read: none (no new library API: DOM `focus()` and Playwright `addInitScript`, as other checks here use it).
On the demo: http://localhost:4400/system/templates/<key>: the arrow key between Email and WhatsApp moves focus at once.
Cost: US$0 (no model call, live AI off).

**Note for the tech lead.** `insert()` in the same file also focuses the message on the next frame, after placing a field. I left it: it runs after a click, waits for the new text before placing the caret, and no check fails on it. Say if you want a row for it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovaBokv6PjawbJesUu
