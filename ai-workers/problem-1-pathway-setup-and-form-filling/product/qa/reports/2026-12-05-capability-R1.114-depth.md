# qa capability R1.114 (platform banner, EN/FR, start and end): depth, 5 Dec 2026

Run: cloud qa (Opus 5.5 medium), started by the desk for Lead 31 (Lead 30/31 brief, 5 Dec). Main **5ec22dd86** (holds #4929 PF-114 part 1 and #4933 PF-114 part 2, merged 15:37 UTC). Live AI off, US$0, no priced button. Three fresh isolated copies (:4471-:4474, each started and stopped in one command); never :4400.

## Re-score on main 30f609db4 (Lead 31, ~19:1x UTC): **Works**
#5236 merged at 18:49 UTC; j_114 now walks Dismiss. Lead 31 named the first green j_114 walks run on main's head that includes #5236 as the P-339 run:
* **GitHub's runners:** walks.yml run 47555957655 on 30f609db4 (the push of #5236's merge), job 145786201148, `walk j_114`: 14 PASS, 0 FAIL. Its W2 step: the French-browser user presses Dismiss, the bar leaves and stays gone after a reload, one dismissal row is on the server, and the English-browser user still gets the banner.
* **Independent re-run here:** `node studio/tests/journeys/walk.mjs j_114` on two fresh isolated copies at 30f609db4: 14 PASS, 0 FAIL twice (exit 0).
* **Clauses:** 1 and 2 confirmed (`qa/clauses.tsv`, 30f609db4). The CAPABILITIES row is Works, J j_114. `qa/built/PF-114.md` is removed (re-scored).
* **Still open:** QA-873 (UX, Minor), not a clause.
* **Duplicate:** expat-ready/xpatready#5217 is still open and writes the same row and clauses; it will conflict with this PR. Recommendation: close #5217 as superseded (its j_114 is on main).

## Verdict (first round, main 5ec22dd86)
**Both clauses hold on main's head, twice, by screens and underneath. Partial is the right status until P-339 is met.** P-339 needs the pack green on main's head on GitHub's runners, with the run id and an independent re-run. Clause 1: "Our staff publish one EN/FR banner with a start and an end". Clause 2: "firm users see it only in that window and can dismiss it". The only part missing is the GitHub run on main's head; no product part is missing. Cloud lanes cannot dispatch it (P-439).

**Duplicate:** open qa PR expat-ready/xpatready#5217 (claude/brave-brahmagupta-5srfpv) was opened at 16:06 UTC, minutes after this run's duplicate check found none. It scores the same row with a new journey `j_114`. It confirms both clauses and carries `Completes: R1.114`, so its on-merge walk is the GitHub run Works needs. **This PR does not touch the CAPABILITIES row or clauses.tsv**, so the two cannot conflict. It adds independent evidence (this report, a 14-step probe) and one UX finding (QA-873) that #5217 does not have. My evidence agrees with #5217's: both clauses confirmed on 5ec22dd86, Works after a GitHub run on main's head.

## What was run
| Run | Copy | check_pf114_banner.ts (API, part 1) | check_pf114_banner_web.ts | check_pf114_banner_browser.ts | tests/qa/qa_r114_probe.ts (new) |
|---|---|---|---|---|---|
| 1 | qa114a :4471 (probe on qa114b :4472) | 32 passed, 0 failed | 13/13 | 24/24 | 14/14 (after 2 probe-script fixes, below) |
| 2 | qa114c :4473 | 32/0 | 13/13 | 24/24 | 14/14 |
| 3 | qa873 :4474 | — | — | — | 14/14 |

GitHub's runners (PR head, not main's head): pr-suites run 47530448391 on #4933's head e8496dfb8. Results: `check_pf114_banner.ts` PASS 32/0 (job 145706403146), `check_pf114_banner_web.ts` PASS 13/13 (job 145706403195), `check_pf114_banner_browser.ts` PASS 24/24 (job 145706403186). Since then main has gained FO-15b app code (assessment erasure). It touches no banner file, but P-339 asks for main's head.

The pack's own walk (B1-B6) covers these:
* publish a Warning by keyboard (Advanced, preview, counter, UTC);
* the firm bar on Home, Leads and Cases, with both languages, `lang="fr"`, ▲ and "Warning:", role status, and a URL as text;
* Dismiss: focus goes to `<main>`; it stays dismissed on reload and on a second device, while a colleague and another firm still see it;
* overlap words and "Show it"; stale words;
* End now; an Info banner that cannot be dismissed; an end moved later while the page is open;
* Support: no menu entry and the no-key words;
* axe clean at 1024 and 1440; 375 px Dismiss at least 44 px; 200 % zoom with no sideways scroll; no page error.

## What the probe adds (`studio/tests/qa/qa_r114_probe.ts`; all PASS on runs 1-3)
* **Q1** An empty dialog, then Publish: "Write the English message." and "Write the French message." each show on their own field, with aria-invalid. Nothing is written.
* **Q2** 301 English characters: the counter reads "301 / 300" and the field says "At most 300 characters."; nothing is written.
* **Q3** A double click on Publish with Hindi, Arabic, French guillemets and emoji publishes **exactly one** row. The words are kept byte-exact in `plat_banner`.
* **Q4** A firm user at 400 px and at 1024 px reads both messages exactly, with no sideways scroll.
* **Q5** A firm token gets 403 on `GET` and `POST /api/system/banners`. Support's publish gets 403 "Your roles do not include the permission this needs (system/platform-config:manage).", with one REFUSED line on `plat_system_audit`. A firm user who types `/system/banner` gets no Publish button.
* **Q6** Each wrong payload gets 422 `application/problem+json` naming its field, and nothing is written. The payloads: no French, end before start, end in the past, a `link` field (strict object), and severity `danger`.
* **Q7** A stale edit gets 409 "This banner is now at version 2 (you saw version 1). Look at it again and try again. Nothing was saved."; the row keeps the first edit.
* **Q8** Two overlapping publishes sent at the same moment: one 201, one 409 "Another banner is active then. End it first (End now), or choose a window that does not overlap it. Nothing was saved."; one row is written. One-at-a-time holds under concurrency.
* **Q9** The trail has one ALLOWED line for each step: publish (after only), edit (before and after), End now (before and after).
* **Q10** Dismissing twice writes one `plat_banner_dismissal` row. That person's read is then `{banner:null}`; a colleague still gets the banner.
* **Q11** Reload with a filled dialog writes nothing and returns to the list; Back does not publish.

Two probe-script fixes on run 1, not app faults:
* My trail query dropped the publish line: a JSON-null `before` made the concatenation NULL. Fixed with `jsonb_typeof`.
* My own sessionStorage init script threw on an opaque page and showed up as a page error. Fixed by guarding it.

## Against the requirement and decisions
These were checked by screens and the API:
* SA-12-23: one banner at a time; EN and FR both required; a window; info or warning; dismissible; no link, and a URL stays text.
* SA-12-25: one audit line for each publish, edit and end, with before and after.
* SA-07 v2.17 Appendix A: Owner only (Support refused and audited).
* P-842: R1.114 is in Release 1.

No difference from our decisions found.

## Bugs
0 Blocker · 0 Critical · 0 Major · 2 Minor new (QA-873 here; QA-874 from Lead 31's brief, below); QA-863 widened.
* **QA-873 (UX, Minor, new).** A scheduled banner cancelled before its start reads in History like one that ran. The row shows its window collapsed to the start ("9 Dec, 10:16 UTC → 9 Dec, 10:16 UTC", so the planned end is lost) and "Ended: Platform Owner (Sample), 5 Dec, 16:16 UTC". No word says it was cancelled and never shown (`web/src/modules/system/banner-page.tsx:70`).
  * Replayable: `studio/tests/qa/qa_r114_qa873.ts` fails today (0/1) and passes when the row says cancelled.
  * Not a clause failure: the clauses are about publishing and the firm view. It does not block a verdict.

## Lead 31's two added records (same PR, records only)
* **QA-863 widened (test-only, qa's j_10).** #5216 ran J-10 W2 platform twice. It fails on 67 body probes answered 404, because their path key has no Sample value. The routes, added as part (f):
  * `system/banners/:id` (+`/end`)
  * `system/platform-settings/:key` (+`/revert`)
  * `system/switches/:key`
  * `platform/tasks/bulk`
  * `platform/saved-views`
  * `system/erasure/requests/:id/cancel`
  * `system/maintenance`
  * `platform/custom-fields/values/:kind/:id`
* **QA-874 (Bug, Minor, new; QA-860's class).** `web/src/pages/programs.tsx:148-151`'s Ctrl/Cmd+K `window` listener has no `useTabActive()` guard. A hidden Programs workspace tab swallows Ctrl/Cmd+K on the shown page (#5218's review). Logged from the code; not walked this round.

## Coverage and graph
* c8 was not run this round (medium effort, one capability). The packs above are the business-rule tests for SA-12-23 and SA-12-25.
* The graph was not regenerated: no app code changed and only test files were added.

## What I could not test
* **Read-only walk on the shared demo (:4400):** it does not run in this cloud container (`curl :4400` gave no answer).
* **A headed walk:** the container has no display. The person-view judgement comes from full-page screenshots at 1440 and 400 (published current banner, empty-publish errors, firm Home at 400). Those screenshots are in the session scratchpad only and are not committed.
* **The 5-minute re-read and tab focus on a real clock:** covered by the pack's fake-clock steps only.

## Questions for the Lead
* **Question for the tech lead:** #5217 and this PR both score R1.114. Recommendation: let #5217 carry the CAPABILITIES row and clauses (its `Completes: R1.114` on-merge walk gives the P-339 run id), and merge this one as added evidence plus QA-873. If you prefer one PR, close this one and I will move QA-873 and the probe into #5217's lane by message.
* **Question for the tech lead:** if #5217's on-merge walk is not taken as the P-339 run, can you dispatch item-proof (pr=4933) or pr-suites on main's head for the three PF-114 suites? Cloud lanes cannot (P-439).

## Suggestions
* QA-873's fix: in History, a banner ended before its start reads "Cancelled before it started" and keeps its planned window (*Later*, *Capability*).
