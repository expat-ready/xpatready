# qa capability R1.87 — 1 Dec 2026 (main 1cecb10c3)

**Run:** `/qa capability R1.87`, started by Lead 9 after #3675 (AUD-3b part 1, the last missing part) merged as 1cecb10c3. Cloud qa copy, Opus 5.5 medium, isolated copies only (:4476-:4478), live AI off, US$0. Last verdict: Partial, parts missing, on d9a950621 (30 Nov, #4431).

## Verdict: all parts merged, all three clauses confirmed — Partial only until a pack runs on GitHub's runners (P-339)
* **Parts:** AUD-3 part 1 (#3209), part 2 (#3491), part 3 (#3657), the breach-read line (#3660), AUD-3b part 1 (#3675): all on main 1cecb10c3 (the tech lead's ruling of the parts, 25 Nov; Lead 6 on #4431).
* **Not yet Works:** a row moves to Works only with a green pack on GitHub's runners and its run id (P-339). There is no `j_87` (the tech lead, #4431: a separate row after #3675). On 1cecb10c3, walks run [46513777817](https://github.com/expat-ready/xpatready/actions/runs/46513777817) planned no walk and item-proof [46513777891](https://github.com/expat-ready/xpatready/actions/runs/46513777891) skipped `prove`: nothing ran for R1.87 on GitHub. My local evidence would carry it to Works the moment one of those runs does.

## Clauses
| # | Clause | On main 1cecb10c3 | Evidence |
|---|---|---|---|
| 1 | Every read of a firm's data by our staff writes who, when and why | confirmed | probe P1 (who, when: `ourstaff:<id>`, time, one correlation id), P6 (breach read), P7 (why: a read inside a support session carries the session id and the reason as entered, and names our staff member) |
| 2 | the firm sees those lines | confirmed | probe P2, P7; screen check S2 (Activity log page, 400/1024/1440 px); `j_93` W3 |
| 3 | nobody can remove one | confirmed | probe P3 (delete and update refused by `aud_event_no_change`, any user) |

## What I ran (all on main 1cecb10c3)
| Check | Result |
|---|---|
| `tests/qa/probe_r187_firm_sees_our_read.ts` (API and database) | **13/13 twice**, exit 0, same copy (re-run safe) |
| `tests/qa/screen_r187_support_line.ts` (new; screens, Playwright headless) | **9/9 twice**, exit 0 |
| `tests/journeys/j_93.ts` (R1.93; W3 = our read seen on the firm's page) | **26/26 twice** |
| `tests/journeys/j_88.ts` (R1.88, the next capability's first step: the firm reads and filters its Activity log) | **26/26** |

Probe changes in this PR (the two minors of the fresh reviewer on #4431): P7 signs in afresh before starting the session (AUD-3b asks a sign-in within 5 minutes; a slow run no longer fails falsely), and P7 now checks the in-session line's actor names our staff member (the "who").

Screen check (new), as firm A's Owner on My account › Activity log › "ExpatReady staff access":
* the in-session line shows with "ExpatReady support" and a **Support session** pill (pill checked at 1024 and 1440; at 400 px the Who column is hidden by design and the line shows);
* opened from its When cell **by keyboard** (focus, Enter), it says "Done by ExpatReady staff · ExpatReady support"; "Advanced: raw before and after" (opened by keyboard) holds the actor `ourstaff:<id>`, the support session id and `"supportReason"` exactly as entered;
* 400, 1024 and 1440 px: no sideways scroll, **axe 0 violations** (WCAG 2.2 A/AA), no page error;
* firm B's Owner, same filter: no line of it, and the reason appears nowhere on its page.
Screenshots (git-ignored, kept in the copy): `qa/reports/2026-12-01-capability-R1.87/r187-firmA-activity-log-{400,1024,1440}.png`.

## Bugs
**0 Blocker · 0 Critical · 0 Major · 1 Minor new.**
* **QA-802** (UX, Minor, screens): the firm sees the reason only in the raw JSON (`"supportReason": …`), and the page still says "Session start, end, duration and reason show here once support sessions are recorded." although they are recorded since #3675. The clause holds (the firm can see the why); the words do not meet EXPERIENCE's plain-words bar.
* **QA-776 closed** (the ruling on #3675, built by #3675; P7 passes): row in `history/qa-bugs-closed-2026-12-01-r187.md`.

## Could not test
* The shared demo (:4400): cloud copy; the demo runs on the Mac (QA-13).
* A headed walk: run headless only (no display in the cloud copy); our console has no support-session screen (PF-6sb, not built; outside R1.87's ruled parts), so the session is started through the API.
* 200% zoom; coverage (c8) and the full suites: not rerun; main's merge CI is the suite record.
* GitHub's runners: no journey for R1.87 to dispatch (`walks.yml` runs `tests/journeys/j_<n>.ts` only).

## For the tech lead (files qa does not edit, P-314)
1. `MVP-CHECKLIST.md` line 292, proposed: "- R1.87: AUD-3 parts 1-3, the breach-read line (#3660), AUD-3b part 1 (the tech lead's ruling, 25 Nov; later AUD-3b parts come after R1.87 is Works)".
2. BACKLOG row **AUD-3r**: mark done by #3660 (merged 25 Nov; probe P6 passes on main 1cecb10c3).

## Questions for the tech lead
1. **R1.87 to Works:** shall qa write `j_87` now (its row: from this probe's P1-P7 and the screen check, ending at R1.88's first step), so its walk on GitHub's runners gives the run id P-339 asks? Everything else is in place.

## Suggestions
* `j_87` from `probe_r187` + `screen_r187_support_line` — *Needed for the proof*, *Capability*.
* QA-802's fix: show "Reason: …" on a support-session line's opened view and drop the stale sentence — *Later*, *Capability*.
