# Review: FO-5p (retainer preview with a real record, "Send me a test"), R1.45 (firm templates, preview with a real record)

PR #4374, branch `claude/runtime-fo5p-preview`, round 1 at `39b1440edc303618c638a481b5aa26dd681bafae`. Reviewer: a fresh context that did not build it.
API-only runtime row (no screen): screen dimensions (D1-D20, the BIC scorecard (case-side screen checks), widths, axe) do not apply. Rules: root `REVIEW.md` first, then the reviewer's 18 judgement rules.

**2 Important, 3 Nit, 0 Pre-existing**

## What I ran
* `tests/check_fo5p_preview.ts`: 21 passed, 0 failed (scratch database on :54329).
* `tests/journeys/j_45.ts` on an isolated copy `rv45` on :4437 (runtime ports 4430-4439, never :4400): 17/17. The copy is stopped and its database dropped.
* On the same copy, a real `POST …/preview/test-email` went through the app's own mail path (MessagesMail): 200 in 0.16 s, one `msg_outbox` row, one `retainer.template.test_sent` audit line, sent to the caller's own address.
* A scratch probe of `markPreview` after `renderDocx` (the real render path), converted with LibreOffice and read page by page with `pdftotext`. Plain document: 4/4 pages marked. Firm default header with `evenAndOddHeaders`: 4/4. `titlePg` with no header: 4/4. Tracked section change: **0/4** (finding 1).

## Findings
1. **Important** (bug class: regex over nested XML; the safety mark fails open). `preview/mark.ts:67-71`. The `w:sectPr` regex stops lazily at the first `</w:sectPr>`. When Word tracked a page-setup change, that first close belongs to the nested `<w:sectPrChange><w:sectPr>…</w:sectPr></w:sectPrChange>`. The section's `has` set then counts the **old** properties' `headerReference`s (and an old `titlePg`). A section whose current properties name no header, while its tracked earlier properties did, gets no header of ours, and the file comes back with **no mark on any page**. I reproduced it through `renderDocx` and then `markPreview`: 4 pages, 0 marks in LibreOffice. The upload does not refuse tracked changes: `docx.ts` has no tracked-change check, and the allowlist passes such a file. So a firm's own template can reach this. This breaks the header comment's promise (`mark.ts:8`, "never sent unmarked") and the Done-when line "the preview shows … the mark". The test's independent checker has the same blind spot (`check_fo5p_preview.ts:61-68`). **Fix:** before reading `has` and `titlePg`, cut `<w:sectPrChange\b[^]*?</w:sectPrChange>` out of the section body, and match the sectPr so that the nested close is not taken as its end. Or refuse with `Unmarkable` when a `w:sectPrChange` is present (fail-closed). Add a pass and a fail case for it to the check.
2. **Important** (bug class: external call inside a DB transaction; the test proves only the fake). `preview/service.ts:231-237`, with the claim at `:99-100` and in test D5 (`check_fo5p_preview.ts:203`): "the note and the hand-over go together". The running app binds `MAIL_PORT` to MessagesMail. Its `send` commits its **own** transaction on another connection (it stores the attachment, then writes the outbox row) and dispatches before it returns (`platform/messages/send/mail.ts:37-42`). So the email is not in the note's transaction. The outer transaction holds a connection open across a second transaction and the dispatch. If the outer commit then fails, or passes Prisma's 5 s interactive-transaction limit (P2028; a slow file store or SES dispatch in the test environment), the email has gone out, the template-history note is rolled back, and the caller gets a 500. `Retainers.tx` turns such a limit into a 503; this path has no such guard. A retry then sends a second email. The suite uses `fakeMail` only, so it proves the refused-email direction and nothing else. **Fix:** follow the house order (`identity/service.ts:405-415`, `client-money/invoices/money.ts:281-291`): send first, then write the note in its own short transaction. A refused email still notes nothing, as tested. For true atomicity, use MessagesMail's `sendIn(tx, …)` and dispatch after the commit (PF-19r, the outbox rule). Correct the comment either way.
3. **Nit** (type check bypassed). `preview/service.ts:146-160`: `Retainers`' private `prospectFor`, `signerFor`, `mergeValues` and `clock` are reached through `as unknown as Inner`, a hand copy of their signatures. If service.ts renames a parameter, changes its type or reorders parameters, the code still compiles. Only these tests would catch it at runtime. The reason (two open PRs on service.ts, P-526b) is fair for now. **Fix:** a follow-up row makes them public (or exports one helper) once those PRs merge, and deletes `Inner`.
4. **Nit** (rule 99, business language). `preview/service.ts:201`: a gap's label comes from `PLACEHOLDERS`. For fees, J-45's run shows `"Fee rows (loop: {#fees} … {/fees})"`, template syntax in the list a person reads beside the download. **Fix:** give blockers a plain label (`fees` → "Fee").
5. **Nit** (lost state). `preview/service.ts:234-238`: MessagesMail answers `held: true` when the firm's daily cap holds an email. `sendTest` drops it and answers `sentTo` as if the email went now. The invitation path reports `emailHeld` (`identity/service.ts:416`). **Fix:** pass `held` through in the answer.

## Checked and holding
* **Design (2):** JSON with the base64 `.docx` beside the gaps, `Cache-Control: no-store`, `stored: false`. Sound: nothing is stored, so there is nothing to sign a link for.
* **Design (3), the OOXML (Word file format):**
  * The added `w:headerReference`s go first in `w:sectPr`, where the schema puts header and footer references.
  * `r`, `v` and `o` are declared where they are missing. One relationship and one content-type override are added for `header9N.xml`. The name matches the allowlist's `/word/header\d*\.xml`.
  * Inheritance follows ECMA-376 §17.10.5: a section without a header kind inherits it from the section before; the first section shows none. `titlePg` and `evenAndOddHeaders` are honoured, including `w:val`.
  * A missing or external header part is refused (fail-closed).
  * The exception is finding 1.
* **Design (5), the key:** `agent/retainer:draft` on both routes. Every role holding it also holds `agent/retainer:download` (`pf3_platform_tables` migration), so the returned bytes give no one more than they already have.
* **Firm scoping:** the template (`firmId`), the file (`files.get(ctx.firmId, …)`) and the prospect (`prospectFor`: the firm, then own-or-all) are all scoped to the firm.
* **404 / 422 order:** a malformed path id → 404, then the body → 422, then the template → 404, the representative → 422, the prospect → 404. Nothing about another person's record leaks: the Case Officer gets 404 naming nothing (D1, J-45 R1 fail).
* **One render shape:** `renderData` (`preview/service.ts:244-251`) is identical, character for character, to `renderVersion`'s shaping (`service.ts:416-420`), and D2 compares a draft's stored file with the preview line by line.
* **Done-when, each with a pass and a fail:**
  * A record the person may not open → 404: D1, and J-45 R1 fail.
  * Real values and the mark: D2. The fail case here is weak: see finding 1.
  * A missing must-fill value is listed: D3.
  * Nothing stored, no version: D4, whose control is that a draft moves the same counts.
  * The caller's own address only: D5. A body naming `to` → 422, nothing sent.
* `disclosureFor` and `representatives` only read. The note's detail holds no prospect, person or address (D5).
* Rule 12 (every file in the diff belongs to the row): yes.

## Questions (left-out work, P-582, for the Lead's X-row or register row)
* AG-12-89 names a lead, client, case **or organisation**. Only prospects (and won prospects, the clients) can be picked; leads and cases cannot.
* AG-12-89's "values that would send to approval" are not shown. "Resolved conditional sections" works only through docxtemplater's own rendering, and no test covers it.
* `language` is answered, but no test checks it.
* The preview button on the templates screen is not built (the PR says no concept has been approved).
* "Send me a test" has no idempotency key or per-person limit (it goes only to the caller's own address, under the firm's daily cap).

## Could not check
I did not open the file in Microsoft Word (LibreOffice only). I did not run `graph.mjs`: it rewrites `qa/GRAPH.md`, and this review writes only its own two files.

Journey score (reviewer, API-only, scaled): **7.5/10**. Report: `screens/FO-5p/journey-test-reviewer-2026-11-30.md`.

Reviewer: Changes 39b1440edc303618c638a481b5aa26dd681bafae
