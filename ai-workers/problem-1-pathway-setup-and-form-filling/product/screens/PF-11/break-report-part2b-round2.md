# PF-11 part 2b: break report, round 2 (client money's sections in the firm's full data download)

Branch `claude/zealous-wright-7hb9do`, head dbe51aa0 (round 1 tested b53ec6cf). I tried to break only the two fixes: `client-money/export/sections.ts` (only CLEAN evidence files are listed) and `platform/firm-export/service.ts` `counts()` (the total and each module's total come first). I used scratch databases only (`xr_studio_pf11b_r2_<pid>` on 127.0.0.1:54329, created and dropped by the probe). I never touched :4400 and left live AI off. No tracked file was edited. The probe used the production wiring, with all three exporters registered and `gatedFiles(db, fakeFiles())`. The existing check passes 82/82 at this head.

## Round 1 repros, re-run

### B1 (Blocker in round 1): fixed
- **What I did:** gave firm A five payments with evidence files in these states: SCANNING, SCAN_PENDING, QUARANTINED (EICAR), CLEAN, and an upload key whose bytes are stored but which has no `plat_file` record (in the gate this reads as SCANNING). I built the download three times.
- **Actual:** all three builds were `READY`. The zip holds only the CLEAN file, with the right bytes, plus the platform and front-office sections (60 entries). The README names each payment that was left out, under the right reason: 1 with "no upload record", 2 "still being checked for viruses" (SCANNING and SCAN_PENDING) and 1 "quarantined by the virus check". No `firm_export_build_failed` was logged.

### m2 (Minor in round 1): fixed
- **Actual:** the ready line's `rowCounts` has 50 entries, which is AuditDetail's limit (the most an audit line's details may hold). It starts with `total:22, module:platform:16, module:front-office:0, module:client-money:6`, and the module totals add up to the total and match the stored `row_counts`. The download line (`counts()` over the jsonb copy, whose keys come back in jsonb order) also starts with the total and the three module totals.

## New attempts against the fixes

### n1 (Minor, latent): a file that is CLEAN when listed but refused when read still fails the whole download
- **What I did:** a CLEAN evidence file. I wrapped `port.collect` so that the file's row is set to QUARANTINED after the sections are listed and before `buildPackage` reads the file. I did this with a direct SQL update; the column grant allows it.
- **Expected:** the file is left out and named in the README, as for any other file that cannot be read.
- **Actual:** `FAILED | the download could not be made; ask for a new one`, logged as `FileRemovedUnsafe` (410) from `gate.ts:70` through `package.ts:60`. The next try was READY, because the file is then listed as quarantined.
- **Why only Minor:** the fix filters when the sections are listed. `buildPackage` (`package.ts:59-62`) still treats only `null` as a missing file, so any exception from `p.file` fails the whole download. Today nothing in the app moves a file from CLEAN to QUARANTINED: the scan job updates only rows that are still waiting (`scan-job.ts:191-192`, `scanState in WAITING`), and the trigger keeps rows that way. A future re-scan when virus signatures are updated, or a gate whose database read fails for a moment (it fails closed and throws, `gate.ts` point 4), would bring B1 back for one try. One try that fails can be retried, so this is not a Blocker.

### n2 (Minor): with many files left out, the README sentence is cut in the middle of an id, and the quarantined list is the one that gets cut
- **What I did:** 21 payments with no upload record, 21 with files still being checked and 21 quarantined, then a build.
- **Expected:** each reason's sentence is complete: the count, up to 15 ids, then "…".
- **Actual:** READY. The words are exactly 2000 characters, because they are cut by `words.slice(0, 2000)` (`sections.ts:60`). The first two sentences are complete. The quarantined sentence, which comes last, names 7 of the 15 ids it should, and its last id is cut to `5e8a441d-25a8-450e-91b1-529c3a0`. There is no closing "…" and no ")." The count ("21 … are quarantined") is still there, so nothing claims a file is in the download when it is not. But the README shows a broken id, and the quarantined files, the ones the Owner most needs to know about, are named least.
- **Why:** three lists of 15 ids each, at about 37 characters per id, plus the fixed opening, come to about 2,260 characters. `list()` (`sections.ts:57`) caps the ids per reason but not the total length. In round 1 only one reason existed, so its sentence fitted.

## What held
- **Listing filter:** every state other than CLEAN is left out. SCAN_PENDING counts as "still being checked". A row in another firm, or no row at all, counts as "no upload record". Bytes with no row are never read, so the gate's point 2b cannot fail the download either. The README sentences carry ids only: no file names, keys or amounts.
- **Retries:** a quarantined file never fails a later build (tries 2 and 3 were READY). A file that becomes CLEAN is listed at the next build.
- **counts():** module names are limited to `^[a-z][a-z0-9-]{0,40}$` (`ports/firm-export.ts:27`) and section keys to `^[a-z][a-z0-9-]{0,62}$`. Neither can hold `/` or `:`, so the `module:<m>:<n>` entries cannot be ambiguous and cannot look like an email address. Only code can register modules: a module name cannot come from what a user types. More than 49 modules would drop the later module totals, but the cap of 50 still holds and the write cannot fail. Three modules exist.
- **Audit content:** the ready and download lines still hold counts only: no amount, reference or file name.
- **Leftovers outside these fixes:** round 1's m3 (all rows held in memory before the size cap) was not tested again. On the S3 store, where no scanner is bound, every evidence file stays SCANNING, so the README will list them as "still being checked" for as long as that gap lasts. That is the platform's named gap (`features/platform-files.ts`), not this fix.

Probe: `/tmp/claude-0/s/847178543521/scratchpad/probe/probe2.ts` (scratch, not committed).
