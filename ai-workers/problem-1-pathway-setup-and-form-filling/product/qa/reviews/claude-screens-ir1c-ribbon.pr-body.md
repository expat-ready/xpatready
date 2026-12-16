Title: screens: IR-1c — recording mode hides the "Sample data" ribbon (Film 1)

**IR-1c, screens lane (second track, Film 1 path).** Founder decision via the desk, 16 Dec 06:12 IST: "I don't want demo data banner"; the data stays flagged; ruling: Lead 4. With recording mode on (IR-1, `?recording=on`), the "Sample data" ribbon is not drawn and leaves no gap above the header. With recording off nothing changes. Display only: no API, data, seed, schema or shared contract change; "(Sample)" inside stored names stays (IR-2b, Film 2). Live AI off, US$0.

## Explainer
What changed: `web/src/components/sample-ribbon.tsx` reads `useRecording()` (`web/src/lib/demo-chrome.ts`, IR-1). While it is true the component returns nothing and its effect removes `--sample-ribbon-h` (`RIBBON_VAR`) from the page root, so the header and the panels pinned under it (`top-[calc(3.5rem+var(--sample-ribbon-h,0px))]`) sit at the top. The effect re-runs when the switch changes, so turning recording off draws the ribbon again and sets the variable again.
Why: the founder records Film 1 with recording mode on and does not want the banner on screen. The values stay Sample and labelled in the data (AGENTS rule 4); only the on-screen ribbon is hidden while filming.
What could break: only the ribbon. `main.tsx` and `sample-ribbon-words.ts` are untouched; the ribbon is still mounted once at the root, and IR-2a's check passes unchanged with recording off.

## Plan
1. Duplicate check (below). 2. `sample-ribbon.tsx`: hide while recording, clear the variable. 3. `check_ir1_recording_browser.ts`: the recording-on cases on a configuration page, a firm page and a client page, with recording-off controls. 4. `check_ir2a_sample_ribbon_browser.ts`: an explicit `?recording=off` case. 5. Mutation. 6. Both checks 3 times on fresh isolated copies. 7. Opus reviewer on the exact head (no breaker: no money, permissions, schema or new screen). 8. `Reviewer: Approve <head>`, ready, label.

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (no IR-1c row; IR-1 and IR-2a are the parents), open PRs (#7307 is the AGENTS rule 4 wording, a records PR, no code; #7278 touches neither file), main's code (`useRecording` is not used by `sample-ribbon.tsx`), qa/BUGS.md (no ribbon row); none.

## Done when; stop after 3 tries on the same test
Done when:
* (1) `tests/check_ir1_recording_browser.ts` IR-1c fail cases (plus: the switch flipped from another tab on an open page drops the ribbon and clears the variable, and brings both back when flipped off): with `?recording=on`, no `[data-sample-ribbon]`, `--sample-ribbon-h` empty and the frame header's top at 0 px on a configuration page (the Content area, `/content`), a firm page (the signed-in staff frame, `/account`) and a client page (the client's questionnaire). Its pass cases (controls): with recording off, one ribbon and the header below it on the same three pages, and back after `?recording=off`.
* (2) `tests/check_ir2a_sample_ribbon_browser.ts` passes unchanged, plus its IR-1c pass case: `/home?recording=off` shows exactly one ribbon, visible.
* (3) both checks pass 3 times on fresh isolated copies (exit codes below).
* (4) the Opus reviewer approves the head.
Stop after 3 tries on the same test, then "Question for the tech lead".

Mutation: sample-ribbon.tsx without `if (recording) return null` (the ribbon drawn while recording) -> check_ir1_recording_browser.ts IR-1c fail cases on the configuration, firm and client pages fail, `{"ribbons":1,"cssVar":"","headTop":25}` (28/31, exit 1)
Mutation: sample-ribbon.tsx effect deps `[]` and no `removeProperty` while recording (the variable left set) -> "IR-1c fail (switch flipped on, open page)" fails, `{"ribbons":0,"cssVar":"25px","headTop":0}` (33/34, exit 1)

## Checks
All on commit 7fc392e13a (the code head; later pushes change only this body file), isolated copies on screens ports 4441-4448, never :4400:
* `tsx tests/check_ir1_recording_browser.ts ir1c_f<n> 444<n>` (starts and stops its own fresh copy), 3 runs: **34/34 exit 0, 34/34 exit 0, 34/34 exit 0**.
* `isolated.sh screens_ir2af<n> 4448 start --ttl 60 PLATFORM_IDENTITY=local && tsx tests/check_ir2a_sample_ribbon_browser.ts 4448 xr_studio_screens_ir2af<n>` (a fresh copy each, stopped by trap), 3 runs: **40/40 exit 0, 40/40 exit 0, 40/40 exit 0**. IR-2a's existing 39 cases pass unchanged; the 40th is the new `?recording=off` case.
* Each mutation above: run, caught (exit 1), reverted.
* `run-suites.sh --changed origin/main..HEAD`: 31 suites, **31 PASS, exit 0**.
* `tsc -p web/tsconfig.json --noEmit`: exit 0. `eslint` on the 3 changed code files: clean. `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* `module-cards.py tree`: fails only on lines already failing on main (`MODULE.cases.md` at 41 lines, `MODULE.rows/PF-113.md`, `CP1-PORTAL-SWITCH-UI.md`, `IR-6.md`), none this PR's; this PR adds `components/MODULE.rows/IR-1c.md`.
* Walk at 1440 (the IR-1 check's screenshots, git-ignored, `product/screens/IR-1/screenshots/ir1-*-1440.png`): Content area off (ribbon above the header) → `?recording=on` (no ribbon, header at 0 px) → staff frame → the case → the client's questionnaire by the officer's hand-off → `?recording=off` (ribbon back once).

Docs read: none (no new library API; React `useEffect` dependencies and `useSyncExternalStore` already used in demo-chrome.ts)

## On the demo
At :4400 after the merge: open any page with `?recording=on`: no "Sample data" ribbon and the header at the very top; `?recording=off`: the ribbon is back, once.

## Cost and context
US$0, live AI off, no model call. Context: small.

## Questions
None.

## Size
Code and tests: about 50 changed lines. This body file: the rest.
