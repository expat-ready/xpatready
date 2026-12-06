# qa capability R1.107 — re-walk by screens after AS-2cs (6 Dec 2026)

Run: cloud qa lane, Lead 32's ask (second half: re-walk R1.107 after AS-2cs). Main **02534afd6** = the merge of #5282 (AS-2cs, 17:29 UTC) and main's head at scoring time. Isolated copies :4476-:4478, live AI off, US$0. No headed walk (no display in the cloud copy; screenshots read by eye); no :4400 walk (not in a cloud copy).

## Verdict
**R1.107 Partial, no verdict (P-606).** Every named part has merged (AS-2a, AS-2d1, AS-2d2, FO-15a, FO-15b, FO-15s, AS-2c, AS-2cs), but clause 2, **"a client copy can be sent"**, is not met. On screen the copy is made, reviewed, stored and attached to the person's Documents; the dialog says "Nothing is sent". **Missing: "Send by email"**, AS-2cs's own deferred piece. It waits on PF-19s's composer and is not drawn (`share-dialog.tsx:85`). Clauses: c1 confirmed, c2 not (1 of 2). See Question 1.

## Walked by screens
`prototype/studio/tests/qa/walk_r1107_five_streams_screens.ts`, extended for AS-2cs. **32/33 at 1440, 1024 and 400 px**; the one FAIL is S4 each time (`screens_1440.txt`, `screens_1024.txt`, `screens_400.txt`):
* **S1, S2 (c1), 10 of 10**: as before, all five streams give Qualifies with every rule cited, and Does not qualify naming the failed rule (Ontario, BC, Saskatchewan, Alberta, Manitoba).
* **S3 (c2, the copy), 6 of 6 shares**: each stream's eligible lead, plus Ontario's "not" lead. Steps, each by a click:
  * the neutral lead shows "Engage the lead to share an assessment" and no button;
  * rail Engage, then Engage as Individual;
  * the card's Share with client opens the dialog: the PDF preview (at 400 px, "Open the preview in a new tab"), Share held until reviewed;
  * Mark reviewed shows "Reviewed by … on …: <note>";
  * Share gives the toast "Client copy stored on …", exactly one stored copy (`fo_assessment_share`), and the copy listed under the card's Documents.
  * axe clean on the dialog (`shots-1024/S3-Alberta-dialog.png`: "Nothing is sent: the copy is stored on … documents").
* **S4 (c2, sent): FAIL**: the dialog has no "Send by email".

`j_107` 23/23 twice here (`j107_run1.txt`, `j107_run2.txt`). On GitHub's runners on main's head 02534afd6: walks run [47679383385](https://github.com/expat-ready/xpatready/actions/runs/47679383385) job 146176734818, `walk j_107` success.

Walk fixes, harness only (no app defect):
* The sign-in init script now skips frames with no storage; the PDF blob frame threw "reading 'setItem'".
* At 400 px the preview frame is hidden by design, so the walk waits for the visible "Open the preview in a new tab".

## Bugs
None new. QA-889 (Minor, "History (1 runs)") is still seen in the dialog screenshot.

## Could not test
Send by email (not built); a headed walk; the :4400 read-only walk; the new qa walk on GitHub (it lives under tests/qa, not a journey).

## Questions for the Lead
1. Clause 2 says "a client copy can be **sent**". The product stores and attaches the reviewed copy, and the dialog says "Nothing is sent". Is stored-and-attached enough for 7 Dec (a P-916-style narrowing, the founder's call; Send by email moved to a later row, as R1.112-later)? Or does R1.107 wait for Send by email (AS-2cs plus PF-19s's composer)? Until one or the other, it stays Partial.

## Suggestions
* j_107's W5 could walk the dialog (Engage, Share, Documents) as this qa walk does, so the GitHub-recorded walk covers c2 by screen (*Needed for the proof*, *Capability*).
