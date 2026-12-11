# Journey test (reviewer, round 3): AG18-CLOSEDa, the Programs step: PR #6425 at e3ab774a13be1a17c4f991c16c22b5bb5bf07312

Score: **8 / 10**. Round 1 gave 8.5 and round 2 gave 8. Round 3 covers only the diff
(`0d4ae8c6..e3ab774a`), so I walked only the journeys that diff touches. I used the isolated copy `ag18r3` on :4761,
with `IMPORT_CHECK_TARGET=1 PLATFORM_IDENTITY=local`, started and stopped in one command. I never used :4400.

| Journey | Result |
|---|---|
| "Sample matters (check)", no Program column in the file, then Preview (round-2 I2; browser check) | Passes. The steps read File, Columns, Preview, with "3. Preview" current (`aria-current="step"`) and no Programs step. |
| The same target with the Program column mapped, groups confirmed, then Preview (browser check) | Passes. "4. Preview" is current, rows 3 and 4 read "No program or service: not imported as a case", and the count is 2. |
| Import accepted (201), then the service switched off and the program retired before the job writes (API check) | Passes. Rows 1, 2, 3, 4 and 6 are ERROR `program_gone`, and nothing is written for them. Rows 5 and 7 (no program) are written. The reason reads "was retired or switched off after the import started, so this row was not imported". |
| Import of the 6-row file with 4 rows mapped (browser check, job timing from the API log) | The job is done, but it took **1594 ms for 6 rows**, with each `newestReleases()` read taking about 390-440 ms. Scaled to a 5,000-row file, that is about 29 min (review I3). |

| Criterion | Score | Evidence |
|---|---|---|
| task completed | 1 | The browser check passed 26/26 and the API check passed 37/37. |
| next step obvious | 1 | Preview is current in both step layouts. |
| plain words | 1 | The `program_gone` reason is in plain words. |
| feedback and state | 1 | The current step is restored. A gone row reads as an error with its reason. |
| correct data | 1 | Nothing is written for a gone program or service. Clients without a program are still written. |
| error recovery | ½ | Unchanged from round 1: the importer re-maps and re-runs only the error rows by a new import. |
| accessibility and screen sizes | 1 | axe found 0 serious or critical issues at 1440 and 1024 px. The round-1 Nit at 400 px is unchanged and not raised again. |
| speed | ½ | Each program row now pays for the full configuration validation (review I3). |
| visual quality | 1 | No change in this diff. |
| trust and sources | ½ | Unchanged: the "Sample" pack's labels. |

I could not test these: the concurrent switch-off during a row's write, which is unproven (review I4); a real
screen reader; a 5,000-row file on the live copy (I estimated it from the measured per-call cost); and an intended
user's unaided walk (D17/D20 stay with the founder).
