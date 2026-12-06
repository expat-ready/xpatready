# qa capability R1.114 — one platform banner, EN/FR, with a start and an end (5 Dec 2026)

Cloud qa (Opus 5.5 medium, P-788), brief from Lead 14 typed by the Founder desk. Main **5ec22dd86** (all parts merged:
PF-114 part 1 #4929, part 2 #4933 at 15:37 UTC). Fresh isolated copies (:4476, :4477; never :4400), live AI off, US$0,
no priced button.

## Verdict
**Works (P-339).** Walks run [47555957655](https://github.com/expat-ready/xpatready/actions/runs/47555957655), job
"walk j_114", 14 PASS 0 FAIL on main 30f609db4 (main's head at 18:5x UTC): the runtime lane's `j_114` for Lead 31
(#5225, #5236), which reached main while this PR was open. Both clauses confirmed, independently, by this qa walk.
Open: QA-873 (UX, Minor, another qa run's depth report `2026-12-05-capability-R1.114-depth.md`).
The CAPABILITIES row and clauses were set to Works first by that depth run (on main); this PR keeps them as main has them and adds this walk as further evidence.

## The qa walk (`studio/tests/qa/check_qa_r114_window.ts`, by screens, real clock; written as j_114, moved to tests/qa when main's j_114 merged first)
j_114 **15/15 twice** on two fresh copies (`2026-12-05-capability-R1.114/j114-run1.txt`, `j114-run2.txt`).

| Step | Clause | Result |
|---|---|---|
| W1 Owner signs in on the console card, Banner from the menu | 1 | PASS |
| W2 no French → refused on the French field; end before start → refused on the end field; nothing written | 1 (fail) | PASS |
| W3 publish EN + FR, start and end ~2 min ahead → listed as scheduled; DB exactly as typed; one ALLOWED audit line with the after | 1 | PASS |
| W3 a second overlapping banner → "Another banner is active then", Show it; nothing written | 1 (fail) | PASS |
| W4 before the start: firm Home shows no bar, API `banner: null` | 2 (fail) | PASS |
| W5 inside the window: users of Sample firm and Sample solo both see it, English then French (`lang=fr`), URL as text | 2 | PASS |
| W6 Dismiss → gone, gone on reload and on the API, one dismissal row; the other firm's user still sees it | 2 | PASS |
| W7 after the end: the open page loses the bar without a reload; API null; console shows it in History | 2 (fail) | PASS |
| W8 Support member: no Banner menu entry, API 403 in words; firm token cannot publish (403) | roles | PASS |
| W8 400 and 1024 px, Banner page and a firm page with a Warning bar: no sideways scroll, axe-core clean | a11y | PASS |
| W9 next capability's first step: Security settings (R1.115) opens from the menu | next | PASS |
| no page errors | — | PASS |

Clauses (A389, `qa/clauses.tsv`): 1 "Our staff publish one EN/FR banner with a start and end" **confirmed**;
2 "firm users see it only in that window and can dismiss it" **confirmed**.

## Underneath
Builders' packs on main at merge: `check_pf114_banner.ts` (part 1, fake clock: window edges, 422s, 409 overlap, no link,
dismissal per person, roles, audit, migration) and `check_pf114_banner_browser.ts` / `_web.ts` (part 2), green in ci for
#4933. This walk adds the real-clock window (a banner seen before, in and after its window by an open page).

## Bugs
None new.

## Not tested
Headed walk (cloud copy, no display; the headless recording on GitHub stands in). 200 % zoom on the firm bar is in the
builder's B6 (720 px), not repeated here. The real Cognito pool (R1.5, held) — the local stand-in signs our staff in.

## Questions for the Lead
None.

## Suggestions
None.
