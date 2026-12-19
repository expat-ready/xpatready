Title: screens: UI-9 (UI-SHELL-POLISH) — case tabs with their own addresses, sections with an "On this tab" scroll-spy

Breaker: yes (new routes; a new screen pattern). No migration; no shared contract changed.

## Explainer
What changes: the case page's sticky "On this page" index (IR-6), which looked like tabs switching by themselves on scroll, becomes one row of real tabs, each its own address: Overview (`/cases/:id`) · People · Documents · Forms · Review (`/findings`) · Submission and fees · Notes. Steps joins Overview. Back and Forward move between tabs; each tab keeps its scroll and what was opened in it; IR-6's old `#documents`-style links land on the right tab (the address is replaced, so Back does not bounce). Inside a tab, its sections are listed in a sticky vertical "On this tab" list on the left with a scroll-spy (lg and up; none on a phone, as `casedocs-390`), never drawn as tabs. "Next: <tab>" closes People, Documents, Forms and Review, one secondary button. Documents carries a count badge: the documents the tab says are missing (the same number as its "Request all missing"), with its words for a screen reader.
Why: concept `product/screens/UI-SHELL-POLISH/concept.md` §11.3 (P-1060), §13 G5, G12, G16, §11.5 F3; founder look-OK P-1052.
What could break: every test and film walk that read the old index or an in-page anchor: all updated here (list below).

## What and why
Row UI-9 (lane UI-SHELL-C). Step 1 (new files) and step 2 (wiring, after #7627, #7634 and #7679 merged; main merged in once, at that point, because the wiring sits on their `cases.tsx`).

New files:
* `web/src/runtime/case-tabs-rules.ts`: the tab route table, `caseTabPath`, `tabFromSegment`, `nextTabOf`, each tab's sections, IR-6 anchor → tab (`tabForAnchor`, `oldAddress`), the scroll-spy rule, per-tab scroll memory.
* `web/src/runtime/case-tabs.tsx`: `CaseTabRow` (links with `aria-current="page"`, count badge, edge fades, the current tab kept in view on a phone), `NextTab`, `useCaseTabCounts` (the Documents tab's own checklist read, asked once the Overview's reads answered, PL-1 G1).
* `web/src/runtime/case-tab-sections.tsx`: `CaseTab` (a tab drawn once first opened, then kept and hidden) and `CaseTabSections` (the "On this tab" list).
* `web/src/runtime/case-old-anchors.tsx`: `useOldAnchors` (replace-redirect of old hashes) and `useTabScroll` (each tab's scroll).
* `tests/check_ui9_case_tabs.ts` (38 checks) and `tests/check_ui9_case_tabs_browser.ts` (64 checks; fails on main: no tab row).

Wired:
* `runtime/cases.tsx`: route `:id/:tab?` (an unknown tab: the not-found page; `/cases/:id/review` stays the review run page), `CaseTabRow` in place of `CaseIndex`, each panel in its tab with IR-6's ids and hooks unchanged, the release notice where main has it (under the Overview's home area).
* `runtime/case-index.tsx`: keeps `useJumpOnLoad` only (the index is gone).
* `runtime/release-update.tsx`: after Move, the case opens Forms (Prepare application) and focuses what moved (the toast already says "See them in Prepare application"; C9.5 BR-5's focus).
* `App.tsx`: unchanged (`/cases/*` already routes to `cases.tsx`).
* Card: `MODULE.rows/UI-9.md`.

Suites updated (each now opens the tab that holds what it reads; no check weakened): A24-3, AG-9, B115, B151, B170d1, B171, BK-4c, BK-19, BK-21, bug batch A, C1.3, C1.16, C6.12, C6.13, C6.9, C7.5 ×2, C7.6, C8.1, C8.2, C8.3, C9.2, C9.5, CS-D5 ×2, CS-D6, CS-NT1d, Film scenes 7 and 10 (and `demo/scene-screens.ts`, `capture-demo.ts`, `capture-staging.ts`, the 12 Dec rehearsal), IR-1, IR-2d, IR-5, IR-6, batch H, PL-1, PL-22 K5 ×2, QA-417, QA-446, QA-866, stray not-found, UI-6 header.

## Question for the tech lead
`/cases/:id/review` is already the review-run page (`runtime/review.tsx`). This PR gives the Review tab `/cases/:id/findings` and leaves `/cases/:id/review` as it is. Recommended: keep as built.

## Known gaps
* Documents' sections are per person plus "How each form is filed" and Eligibility (the section files are not ours to edit); the mockup's Missing · Received · Not needed now split needs `checklist.tsx` (a BB row).
* Count badge: Documents only. Forms' "needs you" count has no rule yet.
* Page title (breaker m2, Minor): every tab reads the case's title. It is built from the frame's crumbs (`components/frame.tsx`, UI-10). For UI-10: add the tab's name.
* Workspace (UI-10, not ours): a tab's item is its whole path, so Ctrl-clicking a case already open on another tab of the case (`/cases/:id/documents`) opens a second workspace tab. A plain click reuses the tab. For UI-10: treat `/cases/:id/<tab>` as one item.

## Shots (mockup · before on main · after on this branch)
Golden demo copy, the Owner signed in, recording off, scale 1. `design/before/ui9-*` (main, the IR-6 index) and `design/after/ui9-*` (this branch).

| | Mockup | Before | After |
|---|---|---|---|
| Case, 1440 | <img src="https://github.com/expat-ready/xpatready/blob/7956588f4378a4a1b27688f0e76b60a8c4439e76/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/mockups/case-1440.png?raw=true" width="300"> | <img src="https://github.com/expat-ready/xpatready/blob/7956588f4378a4a1b27688f0e76b60a8c4439e76/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/before/ui9-case-1440.png?raw=true" width="300"> | <img src="https://github.com/expat-ready/xpatready/blob/7956588f4378a4a1b27688f0e76b60a8c4439e76/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/after/ui9-case-1440.png?raw=true" width="300"> |
| Documents, 1440 | <img src="https://github.com/expat-ready/xpatready/blob/7956588f4378a4a1b27688f0e76b60a8c4439e76/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/mockups/casedocs-1440.png?raw=true" width="300"> | <img src="https://github.com/expat-ready/xpatready/blob/7956588f4378a4a1b27688f0e76b60a8c4439e76/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/before/ui9-casedocs-1440.png?raw=true" width="300"> | <img src="https://github.com/expat-ready/xpatready/blob/7956588f4378a4a1b27688f0e76b60a8c4439e76/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/after/ui9-casedocs-1440.png?raw=true" width="300"> |
| Documents, 390 | <img src="https://github.com/expat-ready/xpatready/blob/7956588f4378a4a1b27688f0e76b60a8c4439e76/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/mockups/casedocs-390.png?raw=true" width="160"> | <img src="https://github.com/expat-ready/xpatready/blob/7956588f4378a4a1b27688f0e76b60a8c4439e76/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/before/ui9-casedocs-390.png?raw=true" width="160"> | <img src="https://github.com/expat-ready/xpatready/blob/7956588f4378a4a1b27688f0e76b60a8c4439e76/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/after/ui9-casedocs-390.png?raw=true" width="160"> |

Differences from the mockups, on purpose or not ours: the shell's left menu and its phone layout (frame.tsx, UI-10); Documents is per person (no Missing · Received · Not needed now split: `checklist.tsx`, a BB row); the header is UI-6's.

## Breaker
`qa/reviews/claude-ui-shell-c-ui9-case-tabs.break.md` (fresh agent, head a5f0156ce): 2 Must, 4 Minor. Fixed on d61b14acd, each with a check:
* M1 answer-line links (`#a-…`, Eligibility) land on People at the line, focused;
* M2 the Documents badge counts what the tab says is missing (its own checklist read, one shared request);
* m1 focus after "Go to <tab>" goes to the new tab;
* m3 `#findings`;
* m4 tab names in any letter case.
Open: m2 (Minor), every tab has the case's page title. The title is built from the frame's crumbs (`components/frame.tsx`, UI-10's); see Known gaps.
No open Must.

## Results (this cloud copy, each on a fresh isolated copy, never :4400, live AI off, US$0)
* `check_ui9_case_tabs.ts` 38/38. `check_ui9_case_tabs_browser.ts` 64/64 twice on one fresh isolated copy (head c76fc5b92).
* On main the browser check fails (no tab row).
* Axe journey `check_pl11_a11y.ts`: 250/250, exit 0 (head a5f0156ce; the case page at 1440 and 375, light and dark).
* Film 1 walk (`tests/demo/capture-demo.ts`, golden copy, recording on): **12 of 12 scenes PASS**, on a5f0156ce and again on d61b14acd. As for UI-6 and UI-8, it ran without its video, from an uncommitted copy with only `recordVideo` and the ffmpeg check removed: this image has no ffmpeg-1013 and its download hosts are blocked. The video run belongs on the Mac.
* After the merge with main (a5f0156ce): B115 20/20, B171 14/14, BK-4c 46/46, BK-19 15/15, BK-21 23/23, bug batch A 12/12, C1.16 55/55, C6.9 55/55, C9.5 65/65, CS-D5 preview 54/54, CS-D6 19/19, CS-NT1d 56/0, CS-W3 166/166, QA-866 6/6.
* After the breaker fixes (d61b14acd): AG-9 request 21/21, IR-6 46/46, PL-1 13/13 run alone (S1 median 926 ms, S2 1314 ms; one earlier run while two other copies loaded the machine, load 2.5, missed S1 at 1211 ms), UI-6 header 38/38.
* The other suites in the list above passed on the draft wiring branch (main plus the three gating PRs). CI runs them all on this head.
* Web typecheck: 0 errors. eslint on the changed files: only errors already on main (`cases.tsx` 6, `release-update.tsx` 1).

## Done when
CI green on the head; reviewer Approve on the head; breaker report with no open Must; `check_ui9_case_tabs_browser.ts` passes twice on a fresh isolated copy; shots below; the axe journey and the Film 1 walk pass.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpn2bZR12nJtwNR8vb
