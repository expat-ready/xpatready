# FO-3v part 1b: review, round 1 (My account › Video, "My meeting link")

Branch `claude/elegant-shannon-gczu2w` · head `f49dab87857246466617d545e9e7a73dca7372e5` · diff `git diff origin/main...HEAD` (5 app/test files + PR body) · R1.112 (video meeting links on bookings), QA-850 · brief `design/lead-b-briefs/FO-3v.md` (part 1 "The My account panel", DW7) and P-916's narrowed Done when. The reviewer did not build this item. Live AI off, US$0.

**Summary: 0 Important, 3 Nit, 1 Pre-existing.** Not a risky PR (REVIEW.md §5: no money, permission, schema, migration or CI change; the API and its 403/422 are already on main and unchanged).

**Verdict: Ship (Approve).** No open Important.

## What I ran
- `run-suites.sh --only "check_fo3v_video_browser.ts"` twice on its own isolated copy: **29/29, PASS** both times (12 s, 13 s).
- My own walk on isolated copy `fo3vrev` :4446 (screens range, never :4400), Playwright driving a real page; the copy was stopped afterwards. Journey report: `journey-test-reviewer-fo3v-part1b-2026-12-05.md` (**9.5/10, pass**).
- `node product/tools/graph.mjs --check`: exit 0 (G1 0, G2 0, G4 0, G5 0).

## Done when, line by line (PR body)
| Line | Proved by | Holds |
|---|---|---|
| Valid https link saved | V2 pass (200, one `fo_video_pref` row exactly the trimmed link, kept after reload, "Use for" says My meeting link); V2 fail (no change → no PUT) | Yes; I also saved a 2,048-character link (accepted, no sideways scroll) |
| Invalid link refused with the field error | V3 ×3 on the page with no request; same three to the API → 422; V3 server (`https://localhost/room`) words on field with focus | Yes; I added `javascript:alert(1)`, a non-ASCII path, `user:pw@`, a `"` and a space: all refused on the field, focus on it, nothing saved |
| Another person cannot set mine | V4: Owner sees own record; `staffId` in body or query → 403; no token → 401 | Yes; I also tried `userId` in the body → 403 |
| Entry and clearing | V1 Case Officer (no video or configure key) sees Video once; V5 Clear + Save → none, "Your join link will follow." | Yes |
| Accessibility | V6 keyboard Tab/type/Enter; axe on empty, error, saved; 375/1024/1440 | Yes; I added 400 px and 1024 at 200 % zoom: no sideways scroll, axe (whole page) clean |
Mutation: the builder disabled the field-error handling and V3 (server) failed; removing the `ACCOUNT_SECTIONS` line fails V1 (`entry.count() === 1`); removing the page's own check fails V3 (a) on `sent.count`. The tests would fail without the change.

## Concept and brief fit
- `ACCOUNT_SECTIONS` gets exactly one "Video" line, `/account/video`, key `null`, added after Availability and nothing moved (brief's parallel-safety rule: add, never reorder). AG-16-73: My account › Video, nothing in Settings.
- AG-4-58 rule 2 words exactly ("Enter a full link starting with https://"), shown under the field with `aria-invalid` and `role="alert"`; the server's own words are shown when it refuses.
- Rule 3 "Use for my video bookings": lists only the sources the person has; in part 1 that is My meeting link or none. With one source it is shown as text, not a picker. That is right while Zoom stays hidden and Meet/Teams are map row 43.
- Inside `PlatformFrame`, crumbs "My account › Video", one h1. The page talks to the API only through `staffApi`, as `web/src/MODULE.md` says.
- Code: zod parses every answer (`contract.ts:6-12`); `busy` guard (a double-click sent 1 PUT); the query key includes the token; load error and save failure each have their own notice with Try again, and the typed value is kept (checked with a forced 500 and a dropped request).

## Findings
**Nit 1** · `video-page.tsx:54`: "Clear the link" only empties the field. If the host then leaves the page, the old link stays saved and nothing asks or warns (I walked it: Clear, then Availability, then back: the server still had the link). Until Save, "Use for my video bookings" still says "My meeting link". Bug class: **action label promises more than it does**. Fix: after Clear, show a hint that Save is needed ("Save to remove your link."), or make Clear save at once and show the existing "cleared" message.

**Nit 2** · `tests/check_fo3v_video_browser.ts:102, 67`: the line labelled "V1 fail" tests the empty state, not a failure of V1's rule. The script also collects only `pageerror`, not console errors, and does not run under `JOURNEY_STRICT` (`acceptance/lib/browser.ts`). Bug class: **test label or strictness**. Fix: rename the line to "V1 empty state". Add a `console` listener that ignores handled 4xx responses, as `browser.ts:21` does. (My own walk saw no console error except the handled 422s and the 500 and abort I forced.)

**Nit 3** · `contract.ts:32-34`: the comment says "The same check the server makes first". `looksLikeLink` is looser than the server's `linkOk` (`service.ts:52-57`: ASCII only, a dotted host, no user or password). That is harmless, because the server's words land on the field (V3 server proves it), but the comment is wrong. Bug class: **misleading comment**. Fix: "a looser first check; the server's `linkOk` decides".

**Pre-existing 1** · `web/src/modules/platform/frame.tsx`: there is no skip link. It takes 18 Tab presses from the top of the page to reach the field (measured). The landmarks (`nav`, `main`) count as a bypass under WCAG 2.4.1, so this is not a failure. It belongs to PF-6 (the platform frame), not this PR. Bug class: **keyboard bypass**. Log it for a later row.

## D1–D20 (one line each)
D1 concept fit: met (brief part 1 panel, DW7) · D2 words: AG-4-58 words exact, plain · D3 menu: one entry, right place · D4 team look: shared Field/Input/Button/Notice · D5 states: empty, loading, error, saved, load-failed, save-failed all present · D6 errors at the field: yes · D7 keyboard: Tab, type and Enter save; Clear is reachable · D8 axe: clean on 3 states and 4 widths · D9 sizes and zoom: 375/400/1024/1440 and 200 % fine · D10 speed: menu to page 406 ms, save 117 ms · D11 data: one row, trimmed, audit line without the URL (V2) · D12 authorisation: server 403/401, no id route · D13 concurrency: last write wins on your own record; a stale tab refetches on focus (React Query default) · D14 duplicates: double-click sends 1 PUT · D15 tests fail without the change: yes · D16 graph: clean · D17 intended user walk: simulated only · D18 docs/cards: unchanged, correct · D19 cost: US$0 · D20 founder walk: simulated only.

## BIC scorecard (EXPERIENCE §6; staff settings screen, most N/A)
BIC-04 (incomplete is normal, invalid refused at the field): **Met**, screenshot `j2-error` (1440) and `j8-1024` · BIC-01–03, 05–20: **N/A** (no case facts, AI, documents, signing or filing on this screen).

## Questions (left out, named for the Lead, P-582)
- `web/src/modules/front-office/routes.tsx` is not on the brief's touch list. One route line is the only way to mount the page, and FO-3st2 did the same. I accept it; it is noted here so the touch list can be updated.
- The step across the boundary (a link saved on this page, then a Video booking's email and `.ics`) is not walked in this PR. The page saves through the same API that part 1's DW2 proves, and qa's j_112 W1-W3 on #5038 walk it.

## Could not check
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); Safari/Firefox.

Reviewer: Approve f49dab87857246466617d545e9e7a73dca7372e5
