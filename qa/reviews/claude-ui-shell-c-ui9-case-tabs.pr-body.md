Title: screens: UI-9 (UI-SHELL-POLISH) — case tabs with their own addresses, sections with an "On this tab" scroll-spy

Breaker: yes (new routes; a new screen pattern). No migration; no shared contract changed. **Work in progress: step 1 of 2 (new files only); not wired yet.**

## Explainer
What changes: the case page's sticky "On this page" index (IR-6), which looked like tabs switching by themselves on scroll, becomes one row of real tabs, each its own address: Overview (`/cases/:id`) · People · Documents · Forms · Review · Submission and fees · Notes (Steps joins Overview). Back moves between tabs; a tab keeps its scroll and what was opened in it; IR-6's old `#documents`-style links land on the right tab. Inside a tab, the sections are listed in a sticky vertical "On this tab" list on the left with a scroll-spy, never drawn as tabs. "Next: <tab>" closes a tab where order matters, one secondary button.
Why: concept `product/screens/UI-SHELL-POLISH/concept.md` §11.3 (P-1060), §13 G5, G12, G16, §11.5 F3; founder look-OK P-1052.
What could break: every test and film walk that reads the old index or in-page anchors (updated in this PR at step 2).

## What and why
Row UI-9 (lane UI-SHELL-C). Brief, two steps: (1) new files only, now; (2) wire into `runtime/cases.tsx`, `runtime/case-index.tsx` and the case routes in `App.tsx` only after #7627, #7634 and #7679 have merged (all three edit `cases.tsx`).

Step 1 (pushed):
* `web/src/runtime/case-tabs-rules.ts` — the tab route table, `caseTabPath`, `tabFromSegment`, `nextTabOf`, each tab's sections, IR-6 anchor → tab map (`tabForAnchor`, `oldAddress`), the scroll-spy rule, per-tab scroll memory.
* `web/src/runtime/case-tabs.tsx` — `CaseTabRow` (links with `aria-current="page"`, count badge, edge fade, current tab kept in view) and `NextTab`.
* `web/src/runtime/case-tab-sections.tsx` — `CaseTabSections`, the "On this tab" list (lg and up; none on a phone, as `casedocs-390`).
* `web/src/runtime/case-old-anchors.tsx` — `useOldAnchors` (replace-redirect of old hashes, on load and on every hash change) and `useTabScroll`.
* `tests/check_ui9_case_tabs.ts` — 35 checks, pass and fail sides (passes).
* `tests/check_ui9_case_tabs_browser.ts` — the browser walk (fails on main: no tab row).

## Question for the tech lead
`/cases/:id/review` is already the review-run page (`runtime/review.tsx`), linked from the Review panel and tests. This PR gives the Review tab the address `/cases/:id/findings` and leaves `/cases/:id/review` as it is. Overview's address is the case's own `/cases/:id` (`/cases/:id/overview` shows the same), so the case list's and every existing link keep working. Recommended: keep both as built.

## Done when
CI green on the head; reviewer Approve on the head; breaker report with no open Must; `check_ui9_case_tabs_browser.ts` passes twice on a fresh isolated copy; shots at 1440 and 390 in `design/before` and `design/after` matching `case-1440`, `casedocs-1440`, `casedocs-390`; the axe journey and the Film 1 walk pass.

## Known gaps (to settle at step 2)
* Documents' sections today are per person plus "How each form is filed" (the section files are not ours to edit); the mockup's Missing · Received · Not needed now split needs `checklist.tsx`.
* Count badge: Documents (missing documents, from still-needed) only; Forms' count needs a rule for "needs you".

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpn2bZR12nJtwNR8vb
