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
