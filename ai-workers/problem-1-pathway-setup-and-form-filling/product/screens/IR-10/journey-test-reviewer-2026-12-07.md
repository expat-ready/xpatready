# IR-10 journey test, reviewer role (7 Dec 2026), head 9ffa97d63f36dca975088b07835eae19ca084e3d

Two screens: the case page's form rows under "Prepare application", and the retainer page's "Regulator's Code" box. I used my own isolated copies (screens ports 4446 and 4447, never :4400). Live AI was off, cost US$0, and I pressed no priced button.
Method: the browser suites as replayed journeys (Playwright, headless), their screenshots, and a read of the data underneath. I did no headed hand walk (see "Not tested").

## Journeys
1. **Main, case officer:** read each form's state under Prepare application, then open its evidence. Expected one status per form and a closed Evidence fold-out. Got that: one pill per row ("5 facts to answer or confirm before filing · 1 mandatory form field left empty · Validated copy read back"; "Checked copy, not for filing · Facts confirmed"), and Evidence folded below the draft line (bk19 shot 05, r1c 15-forms-generated).
2. **Alternate, barcode form:** read back a validated copy whose barcodes are missing, then one that is right. Got "Read back, not validated" in the status with the words to press Validate beside the button, then "Validated copy read back" (`data-validated` not_validated, then current). BK-19 15/15.
3. **Error, at a smaller width:** the not-validated words at 1024 and 400 px. They wrap, there is no sideways scroll, and the button stays on screen (BK-19 review M3 lines pass).
4. **Main, Owner or representative:** download the starter, upload it, prepare a retainer, read the Code box. Got "26 of 26 items marked in this agreement's template", 26 ticked lines in the Code's words, and "Details" folded with "Unconfirmed: no counsel" and the source date (FO-5s 66/66, `draft-blocked-1440.png`).
5. **Error, Potential conflict on the starter (QA-780):** Send is refused because the starter does not print the disclosure, and the fix links to Retainer templates. This is still true with the new (o) line (QA-780 checks pass).
6. **Wrong role:** a read-only person gets no Prepare (FO-5s line passes). On the forms side, the roles are unchanged by this diff.
7. **Screen boundary:** the drafts list goes to "See the items and how we check", where the dialog lists every item with the Code's full words. That passes.

## Data underneath
`check_fo5b_retainer_checklist.ts` 31/31: a template uploaded from the starter has `marked` 26 and every placeholder known. The draft's `items[].text` equals the Code file's text. With (k) removed, 25 are marked. No write path changed; `text` is read only.

## Break it
Long words: the Code lines clamp at 2 lines and wrap at 375 px (FO-5s width lines pass). Reload: the status is computed from the view on each render, with no client state. Double click: unchanged code paths. A hostile file is out of scope (no upload code changed).

## Findings
See `review.md`: Nit 1 ("a copy can be filed" in Evidence while facts are open, `forms.tsx:243`), Nit 2 (the browser check sees only the all-marked case), Nit 3 (clamped Code words with only a hover title, but the dialog has them in full), and one Pre-existing count mismatch on the form row (`cardFacts` vs `facts`).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1 and J4 end as the brief says |
| Next step obvious | ½ | the fill-trial "Not yet" reason now sits behind a closed Evidence next to disabled buttons |
| Plain words | ½ | Evidence says "a copy can be filed" while facts are open (Nit 1) |
| Feedback and state | 1 | the pill takes the tone of its worst part; read-back states kept |
| Correct data | 1 | 26/26 from the API; items carry the Code's words |
| Error recovery | 1 | BK-19 words and button kept; QA-780 refusal and fix kept |
| Accessibility and screen sizes | 1 | axe AA in both suites; 375/400/1024/1440 px with no sideways scroll; screen-reader "marked" text |
| Speed | ½ | not measured by me; the builder had one page-time miss under load |
| Visual quality | 1 | one pill per row; 26 neat lines (screenshots) |
| Trust and sources | 1 | Sample and Unconfirmed: no counsel on the starter; source and "current to" date in Details |

**8.5 / 10: pass** (8 or more, no 0). The fixes that would raise it, most valuable first: reword Evidence's first line (Nit 1), and show the fill-trial reason as one short visible line next to the disabled buttons, for example "Not yet: see Evidence".

## Not tested
A real screen reader on the `aria-describedby` that now points into a closed `<details>`; an intended user's unaided walk (D17 and D20 stay with the founder); `check_runtime_r1c.cjs`, `check_c3_jc3_browser.ts`, `check_qa391_kept_forms_browser.cjs` and `j_53.ts` run by me on this head.
