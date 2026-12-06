Title: records: UX and wording audit round 2 — journey 6.1 (unchanged since 11 Nov), not yet ready to show; top 10 fixes
Base: main · Head: claude/serene-galileo-ev43xq

## What
The founder's ask of 5 Dec ~13:1x IST through the Founder desk ("Yes, start it now (Recommended)"): a fresh UX and wording audit of the demo app. It re-scores against the 11 Nov baseline and lists every page that still looks or reads like the proof of concept. UX lane, read-only on product code, records only (no app code, no .github, no product/tools). Main `e9c9fd641`, three fresh isolated copies (the six, the configured checkpoint, the finished story), live AI off, US$0, :4400 untouched.

**Report:** `product/design/ux-2026-11-11/round-2-2026-12-05.md` (one-page summary at the top).

| | 11 Nov | 5 Dec |
|---|---|---|
| Journey (same 23 screens, same rubric) | 6.1 | **6.1** (target for this round was 6.7) |
| Whole product | 6.4 | 6.5 |
| First look (sign-in › Programs › pathway › Cases › case › client › Home › Team › Pricing) | — | **6.1** |
| 62 new screens (firm, front office, money, console, public) | — | 6.7 |

**Verdict: not yet ready to show to a co-founder.**
* The daily journey has not changed. 59 of 67 round-1 screens have the same counts, and none of the plan's UX-1 to UX-26 rows has a commit on main.
* The new areas look like a real product, but they are empty on the demo data.
* The product still introduces itself as a prototype: "Prototype" on 46 screens, "Simulated" on 68, "Product Studio" as the tab title on 57.
* It reads as five products (Studio, Cases, firm, Sales and Money, console), with two sign-ins meeting on the case page.

**Top 10** (size · row):
1. Remove the demo chrome from viewer screens (L · FD-8 after IJ-6, FD-6; PF-32).
2. One name, ExpatReady, in the tab and header (S · QA-390 + new row; needs the ruling below).
3. Case home instead of one 8-13k-word page (L · UX-13/B179, FD-6).
4. A connected Sample story so the firm area is not empty (M · FD-4, FD-11).
5. Client questions in client words; country pick-lists (M · UX-10, UX-11).
6. A shorter family questionnaire: 78 parts, ~500 boxes today (L · UX-12).
7. A real Home without the "Release 1 screens" box (S/M · FD-8 + new row).
8. One frame and menu across the product (L · PF-32, FD-6, FD-7).
9. Counts that agree and next steps a person can take (M · UX-6, UX-3, UX-20).
10. No dead or bare ends: sign-up's legal links open "Page not found"; "Not available"; console "Coming soon"; "(not built here)"; US dates (S · new row; UX-23).

**Also in this PR:**
* `score-history.md`: the round-2 summary row, the journey row, and a round-2 section for every screen. Round 1's rows are untouched.
* `inventory/round-2-2026-12-05/`: 125 files and INDEX.
* `shots/round-2-2026-12-05/`: 147 shots, each under 300 KB.
* `tools/round-2/`: crawl with staff sessions, target lists, scores script, history script, README, so round 3 repeats it exactly.

## For qa (only qa edits BUGS.md, P-314)
* **R2-10:** sign-up's Terms of Service, Privacy Notice and Data Processing Terms links (`/legal/*`) open the Studio's "Page not found" (shot `walk-legal-terms-anon.jpg`).
* **R2-07:** a submitted case reads "Readiness: Not ready · 55%"; its timeline shows seven bare "Other change" rows.
* **UXF-03** still stands: countries are typed as free text on the client's Personal details part.

## Backlog rows (Lead 31)
The top 10 are now BACKLOG rows, each with a Done when (`product/BACKLOG.md`, section "App name and round-2 UX audit rows"): fix 2 is BK-384 (ruled P-926, "ExpatReady everywhere"); fixes 1 and 3-10 are **BK-385 to BK-393**, listed right after BK-384. Rows that extend an existing doing row (FD-8, FD-4/FD-11, PF-32/FD-6/FD-7) say so and add only the audit's measurable Done when.

## Question for the tech lead
Answered: the name question (EXPERIENCE §1 [M] vs fix 2) was ruled by P-926; BK-384 carries it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQJrp1iogyt1TcrRmV
