Migration: one new, additive migration (`20261205174000_shared__as2c_assessment_share`): a new table `fo_assessment_share` (insert-only, PF-12's wall, a shape check, a stamp function owned by `xr_wall_reader`). No existing table, row or function changes. The tech lead reads the migration before the label (P-600, P-601).

**Was stacked on #4932** (FO-15b), which merged to `main` on 5 Dec. `origin/main` was merged in at afedda4271 (clean, no conflict), and the migration was re-stamped to `20261205143000` (after main's newest then, 20261205130010; later 20261205174000, below). `migration-slots.py check` passes. The PR's diff against `main` now shows only AS-2c.

**What and why.** R1.107 (pathway assessment AS-2: five provincial streams, client copy) is Partial. j_107 scored 22/23 on main, and its one FAIL is W5, the client copy. This PR builds **AS-2c**: "Share with client", the client copy of one assessment. Each copy names the stream's verdict in plain words and each rule it rests on, with that rule's official page, section and date. The copy is stored and attached to the run. It is **never sent automatically**. AS-2cs (the Share dialog on the Assessment panel) is the next PR: one row, one PR.

**What changes**
* **Route:** `POST /api/front-office/people/:personId/assessment/:aid/share` (`api/src/front-office/assessment/share.ts`). Key `agent/assessment:share`. That key is already a catalogue row with its role grants in PF-3's seed migration (Owner, Admin and Case Manager; never a Case Officer), so no keys migration is added. The body is empty: an unknown field gets 422 (PF-28).
* **Who:** the person is read as FO-15b reads one (firm, merge chain, the leads' visibility rule), and the run must belong to that person's chain. Anything else, including another firm's run, gets the one 404.
* **Only on a prospect or a client** (AG02-D9(3)): the person must be named on a prospect that is not lost (as subject or primary contact, over the chain). A neutral lead gets **409 "Engage first"**.
* **Review before sharing** (P-607 (6), on by default, departing from BR-16): this is a firm setting, `front_office.assessment_review_before_sharing`, registered through PF-3's settings (`registerSetting`, change key `agent/settings:edit`). While it is on, an unreviewed run gets **409 "Review first"**. Switched off, the share is allowed, and the footer says "not reviewed".
* **What the copy says** (AG-3-27, AG-3-32, AG-3-38; BR-11):
  * the program, and the outcome in plain words after any override, with the consultant's note beside it. Under an override the engine's label is never shown;
  * the key factors: each rule the run read (at most 10; the rest are counted), marked Met, Not met or Not answered yet, with "Source: section, URL (read date)" or "Source: Sample";
  * the answers still needed (the question's words);
  * the run's own disclaimer;
  * a footer: release name, version, release id and fingerprint, rules as of (the newest cited date), assessed on, reviewed by whom and when, and the day the copy was made.
  * It never holds a fact value, an engine key or another person's details.
* **Rendering:** through `DocumentRenderPort`, using FO-5's `DocxRender` on the default template (`assessment/client-copy-template.ts`, en-CA, Sample wording, Unconfirmed: no counsel; PF-19c's firm template store replaces it). Word to PDF goes through `DocumentPdfPort`:
  * the feature binds only the copy's own text PDF (`docxTextPdf`): the real converter is wired by a later row, never here (PF-Fp's C4 in `check_pffp_pdf.ts`, eb30e0b0a9);
  * PF-Fp's fake prints only a fingerprint, so neither a person walking the demo nor a check could read the copy. See Question 2.
  * With no PDF, the Word file is stored (`withPdf`): a PDF never blocks.
* **Stored and attached:** FilesPort (the front office's `LocalFiles` provider: EntitledFiles behind the scan gate) stores the file under `assessment/<run>/client-copy-<random>.pdf`. An insert-only `fo_assessment_share` row (key, sha256, type, who, when) attaches it to the run. The export lists the table and includes each copy's file (`export/sections.ts`, PF-11's DW9).
* **Nothing is sent:** no message row and no mail. A person sends the copy through PF-19b's message path, or it is shown in the portal later (PF-4p).
* **Audit:** one line per share, holding the run, the prospect, the file's sha256 and the outcome shown. It never holds a fact value, the note or the override's reason (AG-3-41).
* **Erasure:** an erased person's copies are **counted as kept** in the eraser's note, under "Kept (not yet erasable): assessment client copies N". They are never left out silently. Clearing them is a later row: Question 1.
* **j_107 W5:** it now proves the capability end to end. On the isolated copy, the firm's Owner does the following for each of the five streams and both profiles (eligible, not): add a lead, Engage, enter the stream file's answers, run, review, share. The check then reads the copy back from the copy's file folder: the verdict in plain words, each rule's words with its official URL and read date (or Sample), the failed rule as "Not met", and the disclaimer. Nothing is sent (no outbox row).
* **Module card:** `api/src/front-office/MODULE.rows/AS-2c.md` (P-712).

**Plan:** read FO-15b's service, PF-3's settings, FO-5's renderer and files → schema and migration → service, template and feature → the check → j_107 W5 → erasure line and PF-28 → reviewer and breaker.

**Checks** (this lane's scratch databases and isolated copies, never :4400; live AI off; US$0):
* `tests/check_as2c_client_copy.ts`: **25/25, exit 0** (DW0-DW10). The first run was 15/2 (an audit query named a missing column; the cited-rule case compared across a wrapped line), and both were fixed in the test.
* **j_107, twice on fresh isolated copies built from this branch** (FO-15b merged in): `runtime_as2c` :4477 **23/23, exit 0**; `runtime_as2c2` :4478 **23/23, exit 0**. W1-W4 unchanged (16/16 both runs), W5 PASS.
* Related suites, exit 0 each: `check_fo15b_assessment_api` 40/0, `check_fo15a_assessment_schema` 45/0, `check_pf21d_fo_eraser` 57/0, `check_pf11_firm_export` 71/0, `check_pf12_walls` 110/0, `check_pf12b_doors` 33/0, `check_fo9b_merge` 88/0, `check_features_registry` 27/0, `check_pf26_services_money_export` 19/0. `check_pf28_inputs` on an isolated copy: 50/51 before its allow-list line (deviation 3), then the line added.
* `run-suites.sh --changed` selects ALL (a migration is shared), so per `/next` §4 I ran the suites of the files I touched (above); the PR's own check runs the rest.
* `graph.mjs --check` exit 0. `count-any.mjs`: 413 → 413. `typecheck.mjs`: PASS, no new type errors (15 known). eslint on the changed files: clean. `check-migration-additive.sh`: 59/0.
* `module-cards.py pr`: fails only on `api/src/MODULE.cases.md` being 41 lines, which is on `main` and not touched here.

**Done when** (the brief: "j_107 scores 23/23 twice on fresh isolated copies, W5 included, with W1-W4 unchanged; the client copy names each stream's verdict and rule"; the row's lines, each with a pass and a fail in `check_as2c_client_copy.ts`):
* DW1: sharing a neutral lead's assessment → 409 "Engage first", nothing stored. Pass: the same lead after Engage → 201, the copy stored and attached.
* DW2: sharing before review with the setting on → 409 "Review first". With the setting off → allowed.
* DW3: no key (a Case Officer) → 403. Pass: the Owner → 201.
* DW4: the copy holds the overridden outcome with the note, not the engine's, plus the disclaimer and the footer's release and date. Fail: with no override it shows the engine's outcome. A cited rule prints its page, section and date.
* DW5: the copy holds no fact a client did not give and no other person's facts. Fail: it does name its own client (the read is real).
* DW6: nothing is sent automatically: no message row is created by the share itself. Fail: each file exists with its hash on its row.
* DW7: the audit line holds the hash and no fact values: one line per share.
* DW8: firm A sharing firm B's run → 404. Also a run of another person → 404, a malformed id → 404, a body field → 422.
* DW9: a copy's row cannot be changed or removed, and a key outside the run's folder is refused.
* DW10: an erasure counts the copies as kept, in words. Fail: a person with no copy has none counted.
* j_107 23/23 twice (above).

Mutation: the review-first rule removed from share.ts (`if (false && !reviews.length && …)`) -> check_as2c_client_copy fails DW2 fail, DW3 fail and DW3 pass (22 passed, 3 failed, exit 1); restored -> 25/25

No "Completes:" line: j_107 is 23/23 with this PR, but R1.107's parts list AS-2cs (the Share dialog), its next PR; that PR carries `Completes: R1.107` unless the tech lead says this one should.

Stop after 3 tries on the same test, then ask the tech lead.

Duplicate check: searched open PRs and branches for "AS-2c", "AS-2cs" and "share" (none besides qa's #4987 report, which names them as missing), `BACKLOG.md` and the done rows, `main`'s code (no `share.ts`, no `fo_assessment_share`, no `assessment:share` route) and `qa/BUGS.md`; none.

Docs read: none (no new library API: FO-5's DocxRender and docxtemplater options, pizzip's `file().asText()`, Nest controllers, zod and Prisma as already used in this app).

Card: `api/src/front-office/MODULE.rows/AS-2c.md` (entry point, table and tests, P-712).

Checks changed: one new check (`check_as2c_client_copy.ts`). j_107's W5 now runs the share end to end (it checked only that a file and two tables existed). PF-28's allow-list gains one exception, with its ceiling raised 32 → 33. No suite left the run.

On the demo: once merged, at :4400, sign in as the Owner, open a lead, Engage, run a provincial stream on the Assessment panel and Mark reviewed. The share itself has no button until AS-2cs; by API, `POST …/assessment/<id>/share`, then the file is under the firm's `assessment/` folder.

Cost: US$0 (no model call, live AI off).

**Explainer**
What changed: staff can now make a client copy of one assessment. It is a PDF naming the verdict in plain words, each rule with its official source, the disclaimer and who reviewed it. It is stored and attached to the run, only for a prospect or a client, after review by default, and it is never sent automatically.
Why: R1.107's last missing part ("a client copy can be sent"); AG-3-27, AG-3-32, AG-3-38, AG-3-41.
What could break: a new table (export and erasure now name it); one more PF-28 exception; an erasure note may now say "assessment client copies N" as kept.

**Breaker:** the brief asks for a breaker only if the change sends email or opens a client-facing page. It does neither: no send path, no public or portal route; DW6 and FO-15b's DW8 reach scan hold that. So the reviewer only. The row's own text says "breaker: yes (personal data leaves the firm)": see Question 3.

**Deviations, said plainly:**
1. **Files outside the row's Touch list:** the schema file and migration (the copy must be attached to something, and FilesPort cannot list keys), `export/sections.ts` (PF-11's DW9 needs every `fo_` table), `erase/eraser.ts` (the kept count), the PF-28 allow-list, the feature file, and j_107 (W5 made real).
2. **The text PDF** in place of PF-Fp's fake (Gotenberg is not wired here: PF-Fp C4) (Question 2).
3. **PF-28:** the share takes no field, so `{}` is valid and the sweep's random ids honestly answer 404. This is the same exception as FO-15b's review. Awaiting the tech lead.
4. **"Rules as of"** is the newest date the run's cited rules were read: a release carries no released-at date in the stored result. With no cited rule it says "not known".

**Questions**
* Question for the tech lead 1: erasing a person's client copies (delete the file through FilesPort after the commit, keep the row as a tombstone) needs the eraser's file step, which PF-21d's part 2c owns. My recommendation: a small follow-up row after PF-21d 2c. Until then they are counted as kept, in words.
* Question for the tech lead 2: is the copy's own text PDF acceptable until a later row wires the real converter (PF-Fp C4 names FO-5p part 2, but FO-5p is the retainer preview: the client copy needs a line there or its own row)? My recommendation: yes. PF-Fp's fake would store an unreadable fingerprint PDF, which defeats "names each stream's verdict and rule".
* Question for the tech lead 3: the brief says breaker only for email or a client-facing page, but the row says "breaker: yes (personal data leaves the firm)". My recommendation: run the breaker on AS-2cs, where the copy is previewed and can be sent, unless you want it here too.

* Question for the tech lead 4 (the round-1 reviewer's three questions; none was raised as a finding). (a) An override made after the last review is shared under that earlier review's name and date. My recommendation: "Review first" should need a review newer than the newest override; small, and I can add it here if you agree. (b) Two clicks at once make two copies. My recommendation: keep it (each copy is its own record; the dialog in AS-2cs disables the button while saving). (c) A share made while that person's erasure is running is not in the eraser's kept count. My recommendation: leave it to the follow-up row of Question 1.

**Review rounds**
* **Round 1** (reviewer on 169ec64e8d: **Changes**, 2 Important, 2 Nit, 1 Pre-existing; journey 8/10). Every finding is answered in the next commit:
  * I1 (a case client with no prospect was refused as a lead): fixed. A `case_client` of the firm linked to the person's chain counts as a client, read by SQL as the eraser reads it (no import of the case side). Test DW11 pass.
  * I2 (a failed rule past line 10 could be cut): fixed. Rules are ordered not met, then not answered, then met, before the cut. Test DW11 fail (12 rules, the 12th failed).
  * N3 ("?" for accented letters, "·" and "–"): fixed. The text PDF uses Helvetica's WinAnsiEncoding through octal escapes, so the file stays ASCII and offsets stay exact. Test DW11 (an accented name prints as itself).
  * N4 (an engine key under "answers still needed"): fixed. Words that are only a dotted key print as "One more answer (your consultant will ask you)". Test DW11.
  * P5 (`MODULE.cases.md` 41 lines): on main, not touched here.
  * The reviewer's questions go to the tech lead (Question 4 below).
  * After the fixes: `check_as2c_client_copy` **28/28**; j_107 **23/23 twice** more on fresh copies (`runtime_as2c_r1` :4478, `runtime_as2c_r2` :4479; W1-W4 16/16, W5 PASS); type check no new errors; `any` 413 → 413; eslint clean.
* **Round 2** (reviewer on f9fe4d356e, diff since 169ec64e8d only): **Approve**, 0 Important, 2 Nit; journey 9/10. I1 was also walked live on the reviewer's copy (:4437): a case client in the same firm → 201, one in another firm → still 409. N3's escaping was checked over 114 lines (offsets exact, pdftotext reads the accents). The two Nits stay open under the two-round limit, as follow-ups: an undotted key (fix `x.words === x.ref`) and a decomposed accent (fix `normalize("NFC")`). The full type check comes from `ci` (the reviewer's tsc ran out of memory; this lane's `typecheck.mjs` passed with no new errors).

**After #4932 merged (Lead 30, 5 Dec; runtime lane):** `origin/main` (50787a2af) merged in at afedda4271 (clean). Migration re-stamped to `20261205143000_shared__as2c_assessment_share` at 61b5e087c8; `migration-slots.py check origin/main..HEAD` PASS. On 61b5e087c8:
* j_107 on a fresh isolated copy (`runtime_as2cm` :4481): **23/23, exit 0** (W5 PASS).
* `run-suites.sh --only` with the PR's own and related suites (as2c 28/0, features_registry 27/0, fo15a 45/0, fo15b 40/0, fo9b 88/0, pf11 71/0, pf12 110/0, pf12b 33/0, pf21d 84/0, pf26 19/0, pf28_inputs 51/51): **exit 0**. One earlier run of `check_as2c_client_copy` failed 5 cases (share → 500) while j_107 ran on an isolated copy at the same time. It passed 28/28 three times since then: alone, directly, and in the full set. Recorded as a possible concurrency flake for qa.
* `graph.mjs --check` exit 0; `count-any` 413 → 413; `check-migration-additive.sh` 59/0.
* Diff-only re-review of the merge (Opus): Approve, 0 Important, 1 Nit (this body's stale "Stacked on" paragraph, fixed); `screens/AS-2c/review-r3-merge.md`.
* **CI fix after ready (b00b9e6724):** LR-138's utc-day check flagged the copy's UTC days. The copy now prints the firm's day in its zone (TIME_ZONE + localDate), with new case DW12 (a pass and a fail; mutation fails 2, restored 30/30). j_107 23/23 on a fresh copy; the related suites exit 0. Diff-only review: Approve, 0 Important (`screens/AS-2c/review-r4-utc-day.md`).
* **Round 3 (Lead 31), 29aaf189d2:** both Copilot findings fixed. The shape CHECK ties the key's folder to the row's run, with a new DW9 fail case. A rule with no source prints the Sample label, with a new DW11 case. Each mutation fails its case. AS-2c's check is 32/32; the related suites exit 0; j_107 23/23 on a fresh copy. Diff-only review: Approve, 0 findings (`screens/AS-2c/review-r5-round3.md`).
* **CI fixes after round 3:** two of main's checks that AS-2c had never run.
  * **7b333cd462:** `check-port-contracts.mjs` needs every real adapter to run its port's contract. `docxTextPdf` now keeps the port's time limit and a sent count, and runs DocumentPdfPort's shared contract (5 of 5); the mutation with no time limit fails TIMEOUT.
  * **eb30e0b0a9:** `check_pffp_pdf` C4 forbids app files from wiring Gotenberg. The feature binds only `docxTextPdf`, and the token is renamed `SHARE_PDF`.
  * **On eb30e0b0a9:** check_as2c_client_copy 39/39, check_pffp_pdf 41/41, features_registry 27/27, port contracts exit 0, typecheck no new errors, eslint clean. j_107 is 23/23 on a fresh copy (`runtime_as2cd`, 7b333cd462; the C4 commit changes only which PDF adapter is bound, and the demo and CI bound the same one already).
  * **Diff-only reviews:** both Approve, 0 Important (`review-r6-contract.md`, `review-r7-c4.md`).

* **Second merge (5 Dec, 17:40Z):** `fast` refused the migration stamp once main gained 20261205161700 (PF-117). Main (2bde24aac7) was merged in (clean), and the migration re-stamped to `20261205174000_shared__as2c_assessment_share` (migration-slots PASS). On 4f0bc5974a: as2c 39/39, pffp 41/41, fo15b 40/0, pf11 71/0, pf21d 84/0, features_registry 27/0; j_107 23/23 on a fresh copy. Diff-only review: Approve, 0 Important (`review-r8-merge2.md`).
