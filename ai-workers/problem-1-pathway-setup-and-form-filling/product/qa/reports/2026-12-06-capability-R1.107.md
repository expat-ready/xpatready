# qa capability R1.107 — re-walk by screens after FO-15s (6 Dec 2026)

Run: cloud qa lane, Lead 32's ask ("re-walk R1.107 once #5263 (FO-15s) merges and again after AS-2cs"). Main **b6b4fdeef** (holds #5263 FO-15s, merge ea4121159, 08:59 UTC). Isolated copies :4476-:4478 only, live AI off, US$0. The shared demo (:4400) does not run in a cloud copy (QA-13 walk not done); the cloud copy has no display, so the walk is headless with screenshots read by eye.

## Verdict
**R1.107 Partial (unchanged), no verdict (P-606). Parts missing: AS-2cs (the Share with client dialog)** only. FO-15s is merged and works. Clauses: c1 confirmed (now by screens), c2 not (1 of 2).

## Walked by screens
New qa walk `prototype/studio/tests/qa/walk_r1107_five_streams_screens.ts`: as the Owner, on a lead's page, Assess › choose the stream › answer its facts from the stream file › Run, for each of the five streams:
* **S1 eligible, 5 of 5 PASS**: Ontario (OINP Workforce Priority), British Columbia (Skills Immigration Skilled Worker), Saskatchewan (Occupation In-Demand), Alberta (AAIP Opportunity), Manitoba (MPNP Skilled Worker Overseas): the card says Qualifies, every rule Met, each with its official https page and "(read 2026-11-25)", the "Not a guarantee" disclaimer (Sample wording) inside the card.
* **S2 not, 5 of 5 PASS**: the stream's "not" profile gives Does not qualify and the failed rule (`profiles.not_fails`) shown Not met with its page (`shots-1024/S2-ab-not.png`: Alberta, "Rules (6 of 7 met)", the 12/24-month work rule Not met).
* **S3 clause 2, FAIL (expected)**: no "Share with client" on the panel; AS-2cs not merged (no PR, 6 Dec search).
* axe (WCAG 2.2 AA, serious or critical) clean on the panel, both states; no page error.
* **19/20 at 1440, 1024 and 400 px** (`screens_1440_run1.txt`, `screens_1024.txt`, `screens_400.txt`), the same single FAIL each time.

`tests/journeys/j_107.ts` **23/23 twice** (`j107_run1.txt`, `j107_run2.txt`): all five streams W1-W4 and W5 the client copy by API (AS-2c).

FO-15s's own browser check (`check_fo15s_assessment_browser.ts`, Ontario and BC, override, review, roles, badge, run-again reason) is the builder's; not rerun here.

## Bugs
0 Blocker · 0 Critical · 0 Major · 1 Minor: **QA-889** (UX, Minor) the History fold-out reads "History (1 runs)".
Also seen, no row: on the first rule of a card the Met pill sits on its own line above the rule's words, while later rules have the pill beside the words (`S2-ab-not.png`). Cosmetic.

## Could not test
Share with client by screens (AS-2cs not built); the :4400 read-only walk; a headed walk; the GitHub walks run of the new qa walk (j_107 runs on GitHub on each main push).

## Questions for the Lead
1. AS-2cs has no PR; it waits on PF-19s for "Send by email". Is it in the 7 Dec scope? R1.107 stays Partial without it.

## Suggestions
* When AS-2cs lands, j_107's W5 should walk the dialog (preview, Mark reviewed, Share) instead of the API, and this qa walk's S3 becomes its check (*Needed for the proof*, *Capability*).
