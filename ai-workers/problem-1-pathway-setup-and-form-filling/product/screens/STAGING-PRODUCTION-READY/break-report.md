# Break report: STAGING-PRODUCTION-READY staging people jobs (R1.1, Release 1 capability 1)

Branch `claude/upbeat-curie-me95jo`, diff `origin/main...HEAD`. Nothing fixed, nothing committed.
Rig: the test's fake `aws` (plus a hook that applies a jq edit just before the Nth full read, or between the job's read
and its put), the fake `date`, a no-op `sleep` and the test's fake doors (plus per-person GET me overrides), all copied to
the scratchpad. `bash tools/staging-wall-user.sh` was run with those first on PATH, `WALL_DRY_RUN=0`, and
`GITHUB_ACTIONS=true` for the masking cases. No AWS, no server, no model. Paths below are relative to `prototype/studio/`.

## Findings: tools/staging-wall-user.sh

**B1 (blocker): a staged Owner entry overwrites any top-level key, so "leaver" and "wall" are replaced without a fresh sign-in.**
Repro: secret = `{smoke user, leaver, wall, people: {owner: {<good +owner creds>, leaver: {email:"nobody@firm.test",…}, wall: "gone"}}}`,
real run. Observed: exit 0 and a final PASS. "leaver" is now the person who never signed in, and "wall" is the string "gone".
Variant: `people.owner.people = {}` silently deletes the staged +caseofficer and +firm2 entries (passwords the hand walk
made). The run still exits 0 with a WARN "not staged yet". Cause: line 225 `($o | del(.people[$s])) + ($o.people[$s])`
merges the whole entry. The guard at line 157 checks only the top-level email, password and key. Lines 226 and 228 also copy
extra keys of `people.caseofficer` and `people.firm2` into "leaver" and "wall" (seen: `note`, `password2`).
Expected: only `{email, password, totpKey}` of the checked entry is written. Any other key is refused or dropped.

**B2 (blocker): the write applies the program to a fresh read, not to the entry that was checked.** `write_secret`
(lines 154-158) rereads the secret and takes `.people[$s]` from that read. The `check` used `$TMP/s.json`, read before the
sign-in, which takes several seconds and at least one 30-second step.
- Hand edit before the write: `.people.caseofficer` is replaced with new credentials that never sign in. Observed: exit
  0, a PASS, and "leaver" holds the unchecked password.
- Hand edit `del(.people.caseofficer)`: observed `"leaver": null`, exit 0, and the PASS line "\"leaver\" is now Jordan Reyes".
  A rerun exits 0 too (no alias in the field and nothing staged gives a WARN), so the walk's field stays empty.
- Hand edit `del(.people.owner)`: the top level is unchanged (the old smoke user), yet the job prints "PASS … top level is now
  Elena Marchetti" and exits 0.
- A write lands between the job's read and its put (`FAKE_RACE_PUT=2`): `put_checked` puts the other write back (exit 2,
  as designed). The retry then runs the same program on that value. The results are the same as above: `leaver: null`, or
  the unchecked person, with exit 0.
Expected: pass the checked entry in (`--argjson`) and write only if `.people[$s]` still equals it, else a FAIL. Never
write `{($f): null}`.

**S1 (should fix): a top-level email with a newline passes the "one plain address" check and prints in the log.**
Line 179 pipes each part through `grep -qE '^…$'`, and grep accepts the input if any one line matches. Repro: email
`"someone@firm.test\nfounder.private@home.test"` with `GITHUB_ACTIONS=true`. Observed: `mask` (line 48) prints
`::add-mask::someone@firm.test`, then `founder.private@home.test` in clear on its own line, four times (lines 178 and 182).
The run exits 1 only later. A leading line leaks the same way (`"Private Name <x>\nsomeone@firm.test"`).
Expected: refuse a value with any control character before anything is echoed. Use `[[ =~ ]]` or `grep -qxzE`.

**S2 (should fix): a GET me without firmId shifts the fields, and the "second firm" check passes.** Line 114 writes
`" <staffId> <0|1>"`. `read -r firm sid mgr` (line 193) strips the leading space, so `firm` becomes the staff id. Repro: the
firm2 person's GET me answers `firmId: null`. Observed: exit 0, and "wall" is promoted as "on another firm". Related nits:
- firmId `"<owner firm> extra"` makes `firm` the Owner's firm, so a Case officer passes.
- firmId `0` passes as a second firm.
- For the Owner, a missing firmId gives the misleading "does not hold agent/staff:manage".
Expected: a firmId and a staffId that are non-empty, single-token strings, checked in jq, not by word splitting.

**S3 (should fix): exit 0 and a false final PASS while the walks' fields hold no working person.** Repro: secret
`{+owner creds, people: [1], wall: 7}`. Observed: WARN for caseofficer and firm2, then "PASS people: the secret's people are Film 1's
people as the hand walk made them; the next staging deploy and staging walk use them", exit 0 (line 236). "wall" is 7. The
same final line follows B1 and B2. The WARN exit 0 is by design (test case 3), but the final line is untrue whenever a WARN came
first or a field was not checked.

## Nits
- N1 (line 114): `keys` as a string is searched as a substring, so `"agent/staff:manage-NOT"` counts as the Owner's key
  (`index` answers 0, which jq treats as true). Observed: exit 0.
- N2 (line 118): displayName `"Jordan Reyes\n"` passes, because `$( )` drops trailing newlines.
- N3 (line 178): a one-character local part (`s@firm.test`) registers `::add-mask::s`, which blanks every "s" in the run's log.
- N4 (line 209): jq's stderr is not silenced. A non-object "leaver" or "wall" prints
  `jq: error (at /tmp/tmp.X/s.json:1): Cannot index string with string "email"` into the log. No value is printed.
- N5: a `people` entry for an unknown suffix (`admin`, with a password) stays in the secret forever, with no WARN.
- N6: the workflow in the diff is main's (`kind: wall|leaver`), and the script refuses both with exit 2. The job cannot be
  dispatched until the founder applies `screens/STAGING-PRODUCTION-READY/staging-wall-user.yml.proposed`. This is known
  from the PR, and noted here only so the order is not missed.

## Findings: tools/staging-content-staff.ts `argsOf`
- N7: a suffix that is not allowed is echoed in the refusal (`a+privatetag@…` gives "Refused: +privatetag is not …"). The
  +tag part of an address appears in a log line. The local part and the domain never appear.
- N8: a second `--staff` is ignored without a word (`indexOf` takes the first): only +author is linked, exit-path normal.
  A stray positional such as `junk` or `a+reviewer@…=bad` is also ignored without a word.

## What held
- staging-wall-user.sh, settings and base address:
  - The usage refusals give exit 2 before any call.
  - Uppercase and a +tag on the top-level email are lowercased and the tag dropped. The run succeeded with nothing leaked.
  - Refused with exit 1 and nothing written: several @, a quote, a space, non-ASCII, empty, and `a@b.EXAMPLE.com`.
- staging-wall-user.sh, the secret's shape:
  - A `people` that is a string or an array is treated as not staged, and the Owner stops with exit 1.
  - A non-string password on the staged Owner is "not-an-entry", exit 1, nothing written.
  - `people.caseofficer` on the +owner alias is refused: exit 1, "leaver" unchanged, other people promoted.
  - A missing or non-object "leaver" or "wall" is replaced cleanly when staged.
- staging-wall-user.sh, the doors:
  - GET me answering HTML, empty or `[]` gives a FAIL, exit 1, nothing written.
  - `keys` as an object or a number, firmId "" on the Case officer, and a trailing space in the name each give a FAIL.
- staging-wall-user.sh, writes and output:
  - A refused put gives exit 1; `put_checked` puts back a write that landed in between (the retry after it is B2).
  - No password, key, code or token appeared in any of the roughly 40 runs. Addresses appeared only on `::add-mask::`
    lines, apart from S1.
- argsOf:
  - Uppercase lowercased, spaces around trimmed; refused: a space inside, `++`, a second tag, a newline, a missing +.
  - `mail.Example.COM` is refused, while `notexample.com` and `example.com.evil.test` are correctly allowed.
  - Refused: the same suffix twice, mixed bases (a base differing only in case is correctly the same), one sub given twice
    (with case folded), an empty sub on a real run, a trailing comma, `-dry-run`, and no `--in-task`.
  - The refusals never name the address itself, only its suffix (N7).

Verdict: not ready. B1 and B2 let a field the walks read be replaced, or set to null, without a fresh sign-in while the
job reports PASS and exits 0. Pin the write to the checked `{email, password, totpKey}` before this is merged.
