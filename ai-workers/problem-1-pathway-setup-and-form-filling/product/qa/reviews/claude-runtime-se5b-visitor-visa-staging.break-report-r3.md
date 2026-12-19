Breaker: Changes df0219702e2858e2a5513df1089a6acf5855300c

# Break report r3: SE-5b step e, the stored reading of IRM 0002 (Lead 21's ruling on #7865)

Target: PR #7865 at df0219702e (branch claude/runtime-se5b-visitor-visa-staging), newest change fe84fab186..df0219702e.
Read: Lead 21's ruling (issue comment 7859858274), `api/src/sources.ts` (`readerInstalled`, `checkedInventoryProblem`,
`readCheckedInventory`, `read`), `features/checkpoint/030-irm0002.ts`, `_context.ts`, `demo.ts` (`loadProgramOnly`,
`resumeOf`, `loadSix`), `intake.ts`, `ai.ts`, `tools/staging-reset.ts`, both checks.
Method: `tests/check_se5b_image_tree.sh` as is, and a probe of it (my own copy of the script in the scratchpad, pointed at
a probe check that keeps the check's setup and replaces its section 2 and later). Both run against `git archive HEAD` taken
at 03:25, before HEAD moved. A unit probe ran in a throwaway `git archive` tree. Scratch DBs were dropped by the checks'
own `finally`. No file in the checkout was edited.
Note: during this run another session pushed fa6df70386 (03:34) on this branch. It says it refuses "from nothing with no
form reader" (finding M1). That commit was not broken here.

## Majors

**M1 Major: from an empty workspace with no reader, step e writes part of the program and then fails. The 030 pre-check
does not cover this, and the PR body's "it was step e's only Python call" is true only for the carry-on path.**
Done: `SE5B_FROM_NOTHING=1 PROBE_MODE=nothing bash probe_tree.sh` (image tree, no `.tools`).
Expected: refused in words before any write (the ruling's "stop with a worded line and write nothing"), or no Python needed.
Actual: `loadSix` sends every Visitor visa file through the intake. Each intake starts `tools/read_form_identity.py`
(intake.ts:323), which fails with ENOENT. `oneSafely` (intake.ts:108-113) turns that into "could not be added just now".
The run then fails after writing:
```
PROBE start: {"counts":"0/0/0/0/7", ...}
PROBE from-nothing run 1: ERR Visitor visa has 0 releases, none released now, not 2 (... row 3 waiting: IRM 0002 was not
  attached to the Visitor visa: This file could not be added just now; ...)
PROBE after run 1: {"counts":"0/1/0/3/49","vv":"releases= forms=0 atts=[dc10d9878cc3-guide-5256.html:ATTACHED] ..."}
PROBE after run 2: {"counts":"0/1/0/3/60", ...}        (each rerun fails the same way and adds 11 audit lines)
```
The log lists 10 `read_form_identity.py` spawns: imm5257e, imm5257_1e, imm5409e, imm5475e, imm5476e, imm5484e,
imm5645e, imm5707e, guide-5256.html, irm0002e. The check's own `SE5B_FROM_NOTHING=1` on the image tree also fails:
11 passed, 1 failed, exit 1 (line 9's proposal lookup finds no item).
Also shown by this run: even on the carry-on path, the stored reading works only because the workspace library already
holds irm0002e's checksum. Then the intake answers "in_library" and starts no identity reader (0 ENOENT in the plain image
run). Where the library lacks it, 030's own intake fails before the stored reading is reached. fa6df's comment ("Carrying on
from a draft reads no form but IRM 0002") assumes this. Nothing shows staging's library holds irm0002e. See m4.

**M2 Major: when a carry-on run (no reader) finds IRM 0002 at READ_FAILED, it neither refuses nor uses the stored reading.
It starts the reader again through the AI draft step, writes more, and fails with misleading words.**
Done: `PROBE_MODE=six` (six and streams loaded, then no `.tools`). First, one run with a reader that is installed but fails
(a stand-in `python` that exits 3). Then the next run with no reader, as on staging.
Expected: no fallback after the failed reading (held: correct). The no-reader resume should then stop in words before any
write ("IRM 0002's reading failed earlier; a person reads it"), with no Python started.
Actual:
```
PROBE failing reader run: ERR Reading failed: Command failed: .../.venv/bin/python -I .../tools/read_form.py ir...
PROBE after failing reader run: ... irm0002e.pdf:READ_FAILED] readJobs=LOCAL#FAILED
PROBE next run, no reader: ERR Visitor visa has 0 releases, ... row 10 waiting: ... IRM 0002: No form fields mapped yet:
  ... Map its form fields (Draft setup), or remove the form.; ...
PROBE after next run: {"vv":"releases= forms=8 atts=[... 8 x IN_LIBRARY ..., irm0002e.pdf:READ_FAILED]
  readJobs=LOCAL#FAILED,LOCAL#FAILED", "openable":false}
```
Cause: 030 takes either reading only when `r.attachmentStatus === "RECOGNISED"` (030-irm0002.ts:23). A READ_FAILED
attachment skips both. The REPLAY draft step's `runDraftStep` then calls `this.read` for RECOGNISED or READ_FAILED
(sources.ts:424-427). That is the reader, a second spawn on a no-Python tree (the second `LOCAL#FAILED`). The
`loadProgramOnly` pre-check (demo.ts:646-651) checks only the checksums, so the run goes ahead (forms 7 to 8, re-intake,
audit lines) and every rerun fails the same way. A person's "Read" on staging leaves the same READ_FAILED state (probe 5
below, and the check's own R.(d)). So does any failed read in an earlier run. Step e can then never finish on staging.

## minors

- **m1 minor: a committed reading that is not valid JSON stops with a bare parser message, not in words.**
  `checkedInventoryProblem` calls `JSON.parse` with no guard (sources.ts:132). Probe: `ERR Unterminated string in JSON at
  position 300 (line 12 column 16)`, `unchanged: true`. Nothing was written (held), but the line does not name the file
  or say "nothing was changed".
- **m2 minor: only the presence of `fields` and `groups` is checked, never their content.** `fields = {}`,
  `fields = []` and an edited field with the summary kept all return `null` (accepted). The SHA-256 ties the summary to
  the PDF, not the fields to the summary. This is guarded only by proof (b) wherever a reader runs. Nothing shows CI runs
  (b) with Python.
- **m3 minor: a reader that is "installed" as a dangling link counts as no reader, so a broken venv silently takes the
  stored reading.** `readerInstalled = () => existsSync(PY)` (sources.ts:126) follows the link. Probe: `PY dangling
  symlink: readerInstalled = false`, and `PY present but always fails: readerInstalled = true` (that case held).
- **m4 minor (open question): the stored-reading path assumes irm0002e is already in staging's library** (see M1). If
  it is not, 030's intake needs `read_form_identity.py`, and row 3 says "could not be added just now". Nothing shows
  that staging's library holds it. The check's setup puts it there by `resetToSix` with Python.
- **m5 minor (not a regression, for the record): a person's read on staging changes a good attachment to READ_FAILED.**
  `POST /api/attachments/:id/read` gives `422 Reading failed: spawn ... ENOENT` and the attachment's status reads "The
  form could not be read ... Try again". The person's route is unchanged as the ruling asks, but this feeds M2.

## What held (with proof)

- Image tree at df0219702e, `bash tests/check_se5b_image_tree.sh`: **32 passed, 0 failed, exit 0**. This includes R.(a)
  (job `STORED#COMPLETED`, audit line "no reader ran here"), R.(c) and R.(d), and refusals first, idempotence, no
  simulated person, program content only, the streams unchanged and the six's other drafts left waiting.
- Equal summaries: the real reader's JSON summary for irm0002e equals the summary `readCheckedInventory` builds,
  key by key (`stored==reader summary: True`). `inventory_file` is the same (`prototype/p1/inventory/irm0002e.inventory.json`).
- Path tricks in `summary.file`: `../`, an absolute path and another form's name each give "names another file". Another
  folder with the same name gives "is missing". The PDF changed (one byte appended) gives "another version". The PDF
  missing and the inventory missing are each said in words. An upper-case or missing sha is refused.
- A forged attachment SHA-256 (test setup): `readCheckedInventory` refuses ("not for this attachment ... Nothing was
  written") and the drafting-job and audit counts and the status are unchanged (`144/1182/RECOGNISED` before and after).
  As the reviewer: "does not hold the author duty", nothing written.
- A reader that is installed and fails: `Reading failed`, job `LOCAL#FAILED`, no `STORED` job, no fallback. The stand-in
  was called once, with `read_form.py irm0002e.pdf`.
- No leak: `storedReading` is set only at demo.ts:656 on a fresh per-call `ctx`. `readCheckedInventory` has no caller but
  030 and no route. `Sources.read` is unchanged in the diff (additions only above it). `loadConfigured` builds its own ctx.
- A partial write before the pre-check: the pre-check (demo.ts:649-651) comes before `loadSix` and every step. The bad
  JSON and checksum cases left counts unchanged. A "release two" resume skips 030 and the pre-check, and the image run's
  line 9 resume passed.

---

Breaker: Approve fa6f4adbaa544dac8300922d4902183611112760

## Round 2: the fixes only (df0219702e..fa6f4adbaa)

Scope: `Demo.storedReadingProblem` and its call in `loadProgramOnly` (demo.ts), the dry run's use of it (staging-reset.ts),
and `checkedInventoryProblem`'s JSON and emptiness guards (sources.ts). Method: `git archive fa6f4adbaa…`, run through
the image-tree script (no `.tools` during step e). The check is fa6f4's own copy of `check_se5b_staging_visitor_visa.ts`,
plus a probe version of it (section 2 and later replaced). Stand-ins: a `python` that exits 3 (a reader that is installed
and fails), and a `python` that logs each call and then runs the real reader. Scratch DBs were dropped by the checks'
`finally`; none are left.

Results:
- fa6f4's check on the image tree: **34 passed, 0 failed, exit 0**. With `SE5B_FROM_NOTHING=1`: **5 passed, 0 failed,
  exit 0** ("from nothing with no form reader: refused in words before any write; the dry run says a real run refuses it").
- **M1 held.** From nothing with no reader, step e is refused before any write, and the dry run says so (above). The valid
  carry-on path from the six's draft still ends with releases 1 and 2 and `openable` true. Proof (a) still holds: job
  `STORED`, "no reader ran here".
- **M2 held, on the real sequence (not only a status set by SQL).** Probe B: one run with a reader that is installed and
  fails (`Reading failed`, irm0002e `READ_FAILED`, job `LOCAL#FAILED`, one call to the stand-in), then the next run with no
  reader: `ERR The Visitor visa program step stops: no form reader is installed here ... and the reading of irm0002e.pdf
  failed before, and the step would start the reader again for it. ... Nothing was changed.`, with `nothingWritten: true`
  and `noNewReadJob: true`. The dry run gives the same line. The reader is not started again, there is no fallback to the
  stored reading, and nothing is written.
- **Library without irm0002e: held** (fa6f4's own line: refused in words, counts unchanged).
- **m1 and m2: held.** Not valid JSON now gives "cannot be read (not valid JSON)". Empty `{}` or `[]` fields or groups now
  give "no reading is committed". Both are worded lines, returned before any write.

**r2-m1 minor: over-refusal. A READ_FAILED file of the Visitor visa other than irm0002e blocks step e, although step e
never reads that file.** `storedReadingProblem` refuses on any READ_FAILED attachment of the combination (demo.ts, the
`failed` lookup). Only step 030 launches an AI draft, and only on irm0002e's attachment. So only irm0002e's READ_FAILED
starts the reader again (through `runDraftStep`).
Proof, probe C:
- (i) With imm5257_1e.pdf set to READ_FAILED (as a person's Read on staging leaves it) and no reader, the run is refused:
  `... the reading of imm5257_1e.pdf failed before, and the step would start the reader again for it ... Nothing was
  changed.`
- (ii) The same state with the logging stand-in present, so the real reader is "installed". Step e ends `OK ... released
  (releases 1 and 2, carried on from the draft ...)`, `openable: true`. The stand-in logged exactly one call:
  `1 -I .../tools/read_form.py irm0002e.pdf`. Nothing read imm5257_1e. The run's own re-intake left it `IN_LIBRARY`.

So the line's reason ("would start the reader again for it") is not true for that file. Its remedy ("A person loads it
where a reader is installed first") has no place to happen on staging, where the image has no reader. A single person's
Read on any Visitor visa form on staging therefore blocks step e for good. Nothing is written and the refusal is worded,
so this is minor. Narrowing the check to irm0002e's attachment would match what the step actually reads.

Not reader-related and out of scope for these fixes, noted only: IRM 0002 retired in the library, or held only as an older
edition, still lets 030 leave it unattached and the run fail late. This is the same with or without a reader.

---

Breaker: Changes e5b1d7af40b9ad5e3df8879eba5de0b3c7adc066

## Round 3: the diff fa6f4adbaa..e5b1d7af40 only (Lead 21's ruling 7860501709)

Method: `git archive e5b1d7af40…` through that head's image-tree script. Its own S lines ran on that copy of the check.
Probe versions of the check (a block before the S lines) ran in the same tree. Stand-in readers: the real reader with a
log; a reader that fails every `read_form.py` call; one that fails only `read_form.py imm5475e`. One run patched
`Demo.ai.launch` to throw once (test only). Each probe used its own scratch DB, dropped by the check's `finally`. HEAD moved
to dd51b5afad during the run; that commit was not broken here.

**r3-M1 Major: a take-in that stops after its files are attached but before the field-map replay leaves a draft that
step e can never finish, with or without a reader. The no-reader run is not refused and writes in 22 tables.**
`lackingSources` asks only whether each listed file is attached (demo.ts `lackingSources`). It does not ask whether
`loadSix`'s take-in finished: the read, the finder replay and the field-map replay. Once every file is attached,
`lacking` is empty. `loadProgramOnly` then carries on from `carry.six` and never runs `loadSix` (and its field-map replay)
again. `storedReadingProblem` returns null.
Proof (probe Y3, `SIX_NO_READER=1`): `ai.launch` throws once, as any stop between `takeIn` and the replay would (a task
stopped, an error in `fillSample`, `linkSampleGuides` or the finder replay):
```
F3 run 1, reader:      ERR stopped on purpose before the field-map replay (test)
F3 after run 1:        8 listed files attached (7 READ, imm5484e ATTACHED), vvForms 7, vvProposals 0
                       dry: "... (a real run carries on from it to releases 1 and 2, ...)"
F3 run 2, NO reader:   ERR Visitor visa has 0 releases ... row 10: Fix 7 problems before submitting: IMM 5257: No form
                       fields mapped yet ...
                       changed: ai_batch 6->7, audit_event 277->469, canonical_field 37->49, combination_form 7->8,
                       document_type 0->8, drafting_job 80->101, library_change 37->93, logical_section 0->35,
                       proposal_item 37->129, ... (22 tables)
F3 run 3, reader:      ERR ... same "No form fields mapped yet" (vvProposals 98)
F3 run 4, reader:      ERR ... same (vvProposals 115); startable false
```
The reader's log shows nothing for the VV forms after run 1. Runs 3 and 4 only read irm0002e, so no field-map replay
ever ran again. The ruling's "with none installed it refuses before any write" does not hold here. "A run that stops
halfway is finished by the next run" (Lead 21's ask 1) does not hold for this halfway point. The dry run promises releases
1 and 2 in a state where every run fails. The check's S lines never stop a take-in partway, so they miss this.

**r3-m1 minor: an unattachable lacking file stops step e only after the replays.** Probe Z: the six were loaded with a
reader, imm5645e was removed from the draft and IMM 5645 retired. With a reader the run gives: `ERR The Visitor visa
program step stops: its draft lacked 1 ... and 1 could not be attached (imm5645e.pdf; imm5645e.pdf: Already in the
library ... IMM 5645 is retired in the library ...). No program step ran.` That is in words, and no program step ran
(no release, no irm0002e job). Still, `ai_batch` +1, `drafting_job` +6, `intake_item` +1 and `audit_event` +3 were written:
the finder replay ran after the failed take-in. Each rerun adds one intake record and one audit line. The ruling says "it
stops there", and the file name appears twice in the message. (dd51b5afad says it fixes this. That commit was not broken
here.)

What held:
- **S lines:** `SIX_NO_READER=1` on the image tree: **8 passed, 0 failed, exit 0**.
- **Draft lacking all its files:**
  - No reader: refused before any write, and the dry run gives one line (S (a)).
  - With a reader: the dry run says "takes in the 8 listed files its draft lacks (…)". The run releases 1 and 2.
- **Outside the Visitor visa:** every non-VV attachment's id, status and detail are identical. Counts per combination for
  the other ten combinations are unchanged (the five streams and the six's other five). The library grows by the
  Visitor visa's forms (`gov_form_def` 3 to 12), which is expected.
- **Draft lacking only some files:** probe Z with imm5645e removed.
  - No reader: refused, nothing changed except the session check row, one dry-run line naming imm5645e.
  - With a reader (library restored): only that file is taken in, then releases 1 and 2, startable.
- **Draft someone else's state blocks:** a retired draft with a reader present is refused by `resumeOf` before any take-in.
  Only the session-check row changed, and the dry run gives one line: "retired (a real run refuses it…)".
- **Reader fails mid take-in (probe Y):** it failed on the first form read, leaving imm5257e READ_FAILED and 7 files lacking.
  - No reader: refused, with one dry-run line.
  - With a good reader: the 7 are taken in, the READ_FAILED form is read again by the replay, releases 1 and 2.
  - Run 3: "already here with 2 releases; nothing changed".
- **Reader fails on the last form (probe Y2):** imm5484e (listed after imm5475e) stays lacking. It is refused with no
  reader, and with a reader it recovers to releases 1 and 2.
- **Failed-reading refusal:** narrowed to irm0002e.pdf (`officialFile: "irm0002e.pdf"`), as advised in r2-m1.
- **The demo's own six load:** with no `draft`, `setUp` creates the combination and takes in every official source as
  before, with unchanged run keys. Probe Z's setup (`resetToSix` with a reader) gave the usual VV draft: 9 attachments,
  7 form lines, 7 forms DRAFTED.

Breaker: Changes 5a5e411a736c06bcce19cb8056171c9752951f1c

r5 (5a5e411a73..688f234830, image tree):
- r4-M1 held. From nothing with a reader, stopped after the take-in: the next no-reader run is refused with nothing
  changed, and the dry run gives one line. The next reader run sets the draft up again, releases 1 and 2, startable; the
  run after that changes nothing.
- A stop before the take-in held too: the marker is left unfinished and the Visitor visa is not here. No reader: refused
  "not here yet". Reader: loads to releases 1 and 2.
- The release-two carry ignores a planted unfinished marker and finishes with no reader. The from-nothing R line passed
  5/5.
- minor: after a stop in the load from nothing, the refusal says the draft "was being set up again" (it was being loaded
  from nothing).

Breaker: Approve 688f234830ee4a7d9262fa7aa4558d2db1e5d8ca
