Title: records: S7 batch 1 follow-up — the tech lead's answers on PF-4pm, RQ-03, RQ-07; PF-4pm builds on its earlier row

Records only: in-place edits to three rows of `product/BACKLOG.md` "Ready rows, shaped S7, batch 1" (merged in #6546), one dated note on the earlier PF-4pm row (Release 1 rows from the specifying lanes), and this body. No app code, no tools, no RULES.md, STATE.md or DECISIONS.md edit. US$0.

## What
This records Lead 6's answer on #6546 (comment 7644666451, 12 Dec, 10:1x IST). Lead 6 took over from Lead 5.
* **PF-4pm:** the undo rule is recorded as the tech lead's decision. Undoing a merge moves a moved portal login back only if nobody has signed in since; otherwise the login stays, and the undo says why. AG-2-16 does not cover the undo, and the founder may override this.
* **RQ-03:** the shaping note's Question 2 is answered. A second case uses the latest unchanged clearing check, and a changed name, email or phone asks for a new one. Legal point: Unconfirmed: no counsel. RQ-04 goes next on the day list (Lead 6 tells the Founder desk).
* **RQ-07:** the note's Question 4 is answered. A `RELATED` link kind is added, and CS-98a reuses `case_link`.
* **Correction (S7's own miss):** #6546's PF-4pm row said `PF-4pm` had only the P-916 follow-up line in BACKLOG. That was wrong: a fuller PF-4pm row exists (Lead B, rev 16.41, in "Release 1 rows from the specifying lanes"). It covers the email release, the automatic-merge refusal, the preview, the invitation race and the both-have case, and it left only-B as a founder question. The S7 row now builds to that row. It overrides it only on the two points decided since: option M for only-B (P-896 (1)), and Lead 6's Undo rule. The test name is the earlier row's (`check_pf4pm_merge_portal.ts`), and the size is about 650 + 150 lines. The earlier row gets a one-line dated pointer, and its facts are kept (P-188).
* Scope: S7 stops after batch 1, as Lead 6 agreed. No other rows are added.

## Done when
* Each changed row's own text still passes `tools/brief-check.sh`: exit 0, checked by the same method as #6546.
* `tools/check-docs.sh` passes: exit 0.
* `tools/names-check.sh` passes on this title and body: exit 0.
* Stop after 3 tries on any refused step.

Duplicate check: no other open PR edits these three rows. The open PR list was read 12 Dec 10:1x IST on origin/main after #6546 merged; `git log origin/main --grep S7` shows #6546 only.

## Hand-over
Nothing is in flight after this PR merges. Shaping session S7 is closed.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSmmN9dRJNfGoMqodh
