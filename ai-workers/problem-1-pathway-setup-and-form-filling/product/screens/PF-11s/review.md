# PF-11s review — Security & your data › Export, and the hold page's "Download your data"

Reviewer (fresh context, did not build it) · 5 Dec 2026 · round 1, whole diff `origin/main...84f194f0` · REVIEW.md, skill
screen-review, skill journey-test (report: `journey-test-reviewer-2026-12-05.md`, score **8.5/10**).
Read: concept.md (C1–C6), challenge.md and its answers, task-spec PF-11s, PR body, `api/src/platform/firm-export/{service,routes}.ts`.
Ran: `check_pf11s_export_browser.ts` on isolated `pf11s_rev` :4483 → **24/24 PASS, exit 0**; then my own break pass on the
same copy (focus trace, 400/1024 px, 200 % zoom, list error + Retry, refused request, the Admin's keys), copy stopped after.

**2 Important, 2 Nit, 1 Pre-existing**

Verdict (screen skill): **Ship after fixes**

## Findings
1. **Important — the "By" column breaks one letter per line at 1024 px** (bug class: layout squeeze at a required width).
   `web/src/modules/platform/saas/export/export-page.tsx:21` gives Details `w-full` and `:27` gives the By cell
   `[overflow-wrap:anywhere]`, so at 1024 px the cell shrinks to one character: "You" draws as Y / o / u (my screenshot
   `export-1024.png`, Owner, a Downloaded row). 1024 px is in the Done-when; EX4 measures only sideways scroll and axe, so it
   passes. Fix: let the By cell keep its words (`whitespace-nowrap`, or a `min-w-[8rem]` with wrapping by word, not
   `anywhere`), and add to EX4 that the By cell is one line high at 1024 px.
2. **Important — focus still drops to the page body while a download runs; challenge answer 5 says "Fixed" but is not**
   (bug class: focus lost on a disabled control; claim not proved). `export-page.tsx:31` passes `busy={busy === r.id}`, and
   `components/ui/controls.tsx:37` turns `busy` into `disabled={disabled || busy}`, so the pressed Download button is
   disabled and loses focus. Measured: activeElement BODY → the note DIV after the file arrived. On the 401 and
   "session changed" paths (`:97`, `:102`) no note is set, so focus stays on the body. Fix: do not pass `busy` to the
   pressed Download (draw the spinner with `aria-busy` and keep `aria-disabled`), and assert in EX1 that focus is on the
   button while the download runs; correct answer 5 in challenge.md.
3. **Nit — the Export page's deletion line is gated on `:request` too** (silent deviation). `export-page.tsx:72`
   needs `canBilling && canRequest`; concept C4 says "when the person holds `agent/subscription:pay`". The sample Admin
   holds `:pay` (checked: `/api/platform/me`), so a held firm's Admin sees the date on Plan and billing but not on Export.
   Fix: drop `&& canRequest`, or change C4 to say Owner only.
4. **Nit — size after the requester sentence.** `export-page.tsx:29` appends " 18 KB." after "Only the person who requested
   it can download it." (EX2 output). Fix: put the size before the requester sentence in `rowNote`.
5. **Pre-existing — the deletion day is drawn in the browser's time zone** (`saas/export/contract.ts:228`), the same as
   PF-5s's own "kept until" line; named in the PR for one shared fix in PF-5s, not this PR.

## D1–D20 (simulated only for D17 and D20)
D1 Requirement fit 9 — AG-16-20's one button, five states, history; SA-2-33 in hold; SA-2-38 wording (EX3) · D2 Data integrity 9 — one requested and one downloaded audit line, zip "PK" · D3 Reuse 9 — server keys, PF-5s billing contract · D4 Rule integrity 9 — Admin POST 403, requester-only download · D5 Stability 8 — operationId kept on a lost answer; list error → Retry recovered · D6 Freshness 9 — sources hashed · D7 AI trust N/A · D8 Orientation 9 — crumbs My account › Security & your data › Export · D9 Flow 9 — hold panel → Export by keyboard · D10 Language 8 — plain, Sample marked; Nit 4 · D11 Feedback 9 — one role=status region, Queued then Ready · D12 Visual 6 — finding 1 · D13 Accessibility 6 — axe clean 1024/1440, 400 px and 200 % no sideways scroll; findings 1, 2 · D14 Team look 9 · D15 Speed 8 — Queued→Ready in seconds; LCP/CLS not measured (no JOURNEY_STRICT) · D16 Testability 9 — 24 checks, four named mutations · D17 7 simulated only · D18 Provenance 8 — wording Sample, no legal claim · D19 Closure 9 — R1.105 W4 screen half walked · D20 7 simulated only.

## BIC scorecard (EXPERIENCE §6 is for case-side screens; this is a firm settings screen, so most are N/A)
BIC-01–10, 12, 15–17: N/A (no case facts, documents, filings or reviews). BIC-11 one primary per panel: Met (request box,
hold panel; `ex3-hold-panel-1440.png`). BIC-13 errors where they happen: Met (refusal "Try later." shown and focused).
BIC-14 help in place: Met (pill plus a words line per row). BIC-18 states: Met (Loading…, empty, error + Retry).
BIC-19 layout at 1440/1024: Partly (finding 1). BIC-20 keyboard and zoom: Partly (finding 2; 200 % zoom fine).

## Scope and records
Files beyond the row's Touch line are each named with a reason in the PR body (judgement rule 12 held). j_87, j_88 and
check_aud4s follow the moved menu entry; every other test reaches the Activity log by address (grep). No new account,
key or paid call (rule 80): no outside request in the check. Capability, not scaffolding: EX3 sets the hold by SQL as
test setup only; the walk itself uses the product's screens.

## Questions (left-out work, P-582)
* While a firm is only set to cancel, the billing record has no deletion date, so the panel cannot say it (SA-2-38 asks
  for it on the cancellation confirmation): the PR's recommendation for a PF-5 row stands.
* The 410 path (a Ready row that expired before the press) is not walked in a browser; PF-11 part 1b tests it in the API.

## Could not check
Graph (P-86): `graph.mjs` always rewrites `qa/graph.json`, and this review may write only its two files, so not run. A
real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); a second fresh-copy run.

Reviewer: Changes 84f194f0d47ae06e1e3ec4921101c7839430c940
Verdict: Changes 84f194f0d47ae06e1e3ec4921101c7839430c940
