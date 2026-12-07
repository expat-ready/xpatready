# IR-12 — A real front door: fresh challenge (stage 1, P-223 (4))

Independent Opus challenger, 7 Dec 2026, a context that did not draft the concept. Read on branch `claude/screens-ir12-front-door` (76d4fddb2, app code = main cea92632): `concept.md`, `design/layout.html`, the IR-1/IR-8/IR-12/IR-13 rows (`design/second-track-IR-rows-2026-12-07.md`), `EXPERIENCE.md` (BIC-11, UXL-01), `STANDARDS.md` §2-§6 (skim), `design/TEAM-PATTERNS.md`, the cited `qa/CAPABILITIES.md` rows, BACKLOG PF-31, FD-3, IJ-4, IJ-6, FD-8, the web code it changes and the open PRs on the same files. Team sources: **Unverified** (`freshness.sh` not run: needs network; this row reads no team source).

## Verdict
**Build after these changes.** The shape is right and small (no API, no migration, one claims file checked against qa). Four Majors are factual gaps against the code and open PRs, not design faults; each has a one-line fix.

## Objections
**M1 — BR-1's "no network wait" breaks once R1.5's #5530 merges (Needed for the proof; fact, high confidence).** What breaks: a firm member signed in for real reloads or opens a new tab at `/` and sees the landing, not `/home`. Evidence: `modules/platform/session.ts:19-23,44` today reads the token from sessionStorage (synchronous), but open PR #5530 (PF-4br part 2, touches `session.ts` and `modules/platform/frame.tsx`) keeps the token "in this page's memory only" and has "a new tab (or a reload) ask for a fresh token at its first load" through a refresh cookie; only a localStorage mark `xr-staff-signed-in` is synchronous. Fix: BR-1's first branch is "`staffToken()` or the signed-in mark → `/home`" (the frame then says "Checking who is signed in…"); add #5530 to §8's batons and its case to the BR-1 test.

**M2 — BR-1 silently overturns BK-4a BR-6 and P-484 (3) at `/` (Needed for the proof; fact).** What breaks: (a) a stored person this workspace does not know (`user-Z`) opening `/` gets the landing, where today `KnownPerson` sends them to `/sign-in?unknown=1` (`App.tsx:52-55`); (b) a browser with no stored person at `/` gets the landing, not the Configuration author (`lib/api.ts:15-20`, "a page, not a gate", P-484 (3)). Both are asserted: `tests/check_bk4a_browser.cjs:79-88`. Fix: BR-1 adds "a chosen person not known → `/sign-in?unknown=1`" before the landing branch; the concept states that P-484 (3) now holds at `/content` (no stored person = author there, unchanged) and not at `/`, names both test lines in §8, and the Lead records the change against P-484 (founder question 1).

**M3 — The touch list and the root-link scan miss places (Needed for the proof; fact).** What breaks: CI and a silent regression. (a) `web/src/modules.tsx:15-21` `APP_ROUTES` must equal App.tsx's routes word for word (`tests/check_pf1_module_routes.ts` fails otherwise) and is not in §8 ("nothing outside it"); `tests/check_bk3_frame.ts` reads every App.tsx route through `where.ts`, so `/content` needs words there (`where.ts:44` `case undefined` becomes `case "content"`). (b) Root uses that are not links: `pages/programs.tsx:67` (`u.pathname === "/"`: on `/content` the `?sel=` highlight on Back silently stops), `App.tsx:69` (`p === "/"`, menu highlight), `App.tsx:176` (`end={to === "/"}`). (c) The §6 scan patterns (`to="/"`, `nav("/")`, `navTo("/")`, `home="/"`) miss the object form `to: "/"` used at `where.ts:10,56,57` and `components/frame.tsx:66` (the case area's "Content →" link: left at `/`, a demo browser holding a firm session would land on `/home`). Count on main: 20 link sites + 3 comparisons in 10 files, plus `modules.tsx`. Fix: add `modules.tsx` and both checks' expectations to §8; scan also for `to: "/"`, `=== "/"` and `"/"` passed to `nav`/`navTo`, with `front-door/` allowed.

**M4 — Test churn is understated (Needed for the proof; fact, medium confidence on the exact number).** What breaks: the build PR's size and its CI. ~167 test files open the bare root (`goto(\`${BASE}/\`)` and similar); 149 of them set `xr-actor`, so most redirect and still pass, but path assertions on `/` break, e.g. `check_bk4a_browser.cjs:61,72-73` ("lands on Immigration programs" by `pathname === "/"`), and a firm person at `/` no longer sees QA-54's "This page is for the configuration people" notice (they go to `/cases`). The concept's "35 test files" is not reproducible from the tree. Fix: §8 lists the files by a stated grep, and the builder runs the full browser suite on its copy before review; if the diff passes ~800 lines, split tests-follow-up into a second PR named now.

**m1 — BR-7's premise is wrong (Needed for the proof; fact, high confidence).** "Public pages have no boundary (a crash there blanks the app)" is false: every route in `App.tsx:47`, public ones included, renders inside `WorkspaceRouter` → `TabHost` → `TabBoundary` (`workspace.tsx:286,327`); only `PersonNotice` sits outside, and it renders nothing. Fix: drop the new top-level boundary; `ErrorPage` becomes `TabBoundary`'s body only. The "error public" test still runs (it proves the new words on a public page).

**m2 — A kept `/` tab leaves a ghost tab (Needed for the proof).** `<Navigate replace>` inside a tab calls `move()`, which, when another tab already shows `/content`, focuses that tab and leaves the `/` tab in the strip (`workspace.tsx:172-177`). Fix: inside a tab the root decision calls `useLeaveTab()` (closes this tab when another shows the target, `workspace.tsx:66,186-197`), else `Navigate replace`; add the case to BR-5's test.

**m3 — The outside frame draws a wrong "where" line (Needed for the proof).** `Frame` always draws `WhereLine` (`frame.tsx:136`); `whereFromAddress("outside", "/")` answers "Your questions" (`where.ts:19`), the same for `/no-such-page`. Fix: `where.ts`'s outside branch gives `/` no crumb and an unknown address "Page not found" (`where.ts` is already in §8).

**m4 — Two or three filled "Start free trial" in one view (Needed for the proof).** `layout.html:29,32,40`: header and hero are both filled and visible together at 1440; §4 itself calls the header's "the one filled button". BIC-11/UXL-01. Fix: the header's becomes outline (or link); hero and closing band keep filled (never on screen together).

**m5 — BR-5 is not true in a browser that also holds a firm session (Needed for the proof).** BR-1 puts the staff session first, so a Content person's old `/` bookmark opens `/home` in a tab where a firm session lives (demo walks do this). Fix: say so in BR-5 (the precedence is right: the real sign-in wins) and test it.

**m6 — Batons (fact).** Verified: IR-13 #5628 `public-footer.tsx`, IR-3 #5593 `frame.tsx` (+ `platform/frame.tsx`), IR-9 #5590 `simulated-people.ts` (+ `pages/sign-in.tsx`), IR-8 #5631 `workspace.tsx`. Missing: DEMO-MENU #5572 (`App.tsx`, `lib/api.ts`; in the merge queue, #5632) and #5530 (M1). Fix: add both to §8.

**m7 — BR-8's link target will move (Not built).** IJ-6 retires `/sign-in`; FD-3 adds `/walk`. Fix: the demo link reads one constant, so IJ-6/FD-3 change one line. No duplication found with PF-31, FD-3, IJ-6 or FD-8: they own sign-in, the walk and demo chrome; IR-12 owns only `/`, not-found and the error body.

## What is sound
* BR-1's other branches are synchronous today: `staffToken()` (`session.ts:44`), `systemToken()` (`modules/system/session.ts:46`), `personChosen()` (`lib/api.ts:27`); `Navigate replace` in a tab goes through the tab's navigator and `replaceState` (`workspace.tsx:179-185,312-317`).
* BR-4's explicit prefix list is complete: Shell's table (`App.tsx:126-151`) is `/`, `/start`, `/review` (+7 under it), `/structure`, `/c/…` (3), `/library/…` (7), `/release`, `/ai`, `/ai/:batchId`, `/releases`, `/activity`; nothing else reaches Content through the catch-all except unknown addresses (which BR-6 now owns, including unknown `/platform/…`, `/front-office/…`).
* Sign-in's `nav(homeOf)` (`pages/sign-in.tsx:26`) and the picker's (`frame.tsx:181`) keep working once `homeOf` returns `/content`; `PersonNotice` is outside the routes and untouched.
* All 15 cited rows are **Works** in `qa/CAPABILITIES.md` (R1.26, R1.37, R1.104, R1.53, R1.61, R1.58, R1.80, R1.63, R1.74, R1.62, R1.76, R1.8, R1.14, R1.89, R1.90; R1.13 for the server only). The copy stays inside each row's done-when; "on your site" rests on the existing embed (`modules/front-office/embed/`).
* BR-2's claims file checked against qa is better than competitors' unverifiable numbers; no scope added; legal lines marked.

## Back-end plan (element → record → API → rule → test)
| Element | Record | API | Rule | Test |
|---|---|---|---|---|
| Landing | none (`front-door/claims.ts`) | none | BR-2, BR-3 | `check_ir12_claims.ts`; no `/api/` request in `check_ir12_front_door_browser.ts` |
| Root decision | browser storage only (staff token or mark, system token, `xr-actor`) | none | BR-1 (with M1, M2) | browser check, mutation on the firm branch |
| Not found / error | none | none (client error reports Not built) | BR-6, BR-7 | browser check; `/_throw` Local only |

## Questions for the founder
1. **A fresh browser at `/` sees the landing; the "no stored person = Configuration author" default (P-484 (3)) stays at `/content` only?** Recommended: yes; an unknown stored person still goes to the sign-in page as BK-4a BR-6 says. Alternative: keep the author at `/` on Local copies only (the landing is then not what a Local demo shows first).

## Lead response

## Agreement

## Build discoveries
