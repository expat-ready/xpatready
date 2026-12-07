# Fresh reviews of #5506 (founder's decision 7 Dec 06:2x IST: fresh review, stop after 3 tries)

## Try 1, head 230e2a0add45002fa55918d386ae4f2aa6ae9ac1

### Review: #5506, Enforcer: GitHub hosts, own folder, ids from CURRENT-LEAD.md, C16 from sessions-live.json, new C21 cloud push health

Branch `claude/sweet-franklin-w2ki2h`, head `230e2a0add45002fa55918d386ae4f2aa6ae9ac1`. This is a fresh-reviewer review under REVIEW.md §6: a full review of `git diff origin/main...230e2a0add45002fa55918d386ae4f2aa6ae9ac1` by a reviewer with no earlier round on this PR. Files: `.claude/skills/enforcer/enforcer.sh`, `.claude/skills/enforcer/SKILL.md`, `product/CURRENT-LEAD.md`. This is a risky pipeline PR (§5): each Important below must be fixed, or resolved with a one-line reason, before Approve. No screen is touched.

**4 Important, 3 Nit, 1 Pre-existing**

## What I checked, and how
* **Self-test on Linux:** I unpacked the head commit with `git archive` into the scratchpad, with `ENFORCER_DIR` there, and ran `bash .claude/skills/enforcer/enforcer.sh --self-test` (GNU bash 5.2). Result: **every line ok, exit 0**. The tool's own `$ENF/tmp` was empty afterwards.
* **Self-test with macOS behaviour simulated:** I re-ran it with a `touch` shim that rejects `-d @epoch`, as BSD `touch` does, and with `TZ=Asia/Kolkata`. **One case FAILED** (Important 4).
* **Item 1, GitHub hosts:** this holds. `netbad` (`enforcer.sh:65-67`) probes `github.com/<repo>.git/info/refs` and `api.github.com/rate_limit`. A 401 or 404 is reported as a bad token (`:548`). Any other non-2xx/3xx answer, or 000, stops the run with C00 red and the exact fix: "allowed_domains github.com and api.github.com (SKILL.md steps 2 and 7)" (`:549`). Every `allowed_domains` in SKILL.md (steps 2 and 7, and the intro line) names both hosts, and the self-test line at `:460-461` guards this.
* **Item 2, writes:** this holds. The run exports `TMPDIR="$ENF/tmp"` and `GITHUB_METER_DIR="$ENF/meter"` (`:46-47`), and the clone is always `$ENF/clone` (`--clone` is refused, as the self-test shows). I read every tool it calls for writes: gh.sh meter (`GITHUB_METER_DIR`), app-token.sh cache (`$TMPDIR`), after-read-owed.sh (`mktemp`), app-view-json.py and sle-watch.py (into `$W`, which is under `$ENF/tmp`). Each writes only under `$ENF`. The only write outside it is the stamp push (`:807`). `PYTHONDONTWRITEBYTECODE=1` prevents `__pycache__` files.
* **Item 3, ids:** this holds. `ids()` (`:52-58`) reads `current_lead:` and `current_desk:` from the main copy's CURRENT-LEAD.md, falling back to origin/main's. The report's `TO:` line (`:816`) carries both, and SKILL steps 3, 5, 8, 10 and 11 use them. I checked that no id is hard-coded in the script or SKILL.md (guard at `:447`). I ran `--ids` in bash and from zsh on the head's CURRENT-LEAD.md, and it printed both ids. The new `current_desk:` line does not disturb `check-docs.sh` (exactly one `^current_lead: ` line, and the format regex passes), `current-lead.sh`, `takeover.sh` or `handover.sh`. handover.sh rewrites only the line that starts `current_lead: `, so `current_desk:` survives a hand-over.
* **Item 4, C16:** this holds. It counts from sessions-live.json. A file older than 1200 s (by `fetched_at` in IST, else the file time), missing, or unreadable gives UNKNOWN, a FAIL for the Lead and never "0". In that case it carries `lanes-low` and `lanes-desk` without restarting them, and `c16carry` keeps the C16 red push time. Self-test cases cover 20:00 and 20:59 old, missing, no `fetched_at`, and the sessions-API field names. One gap is pre-existing (Pre-existing 1).
* **Item 5, C21:** partly holds. Red on `permissions.push false`, on GitHub's push wording, on the canary's own lines (the `[user]` brief is dropped), and the hour-long push dedupe all work. A stale live file is skipped. The founder push signature is the text before the arrow, so a changed set of ids does not push again (self-test `:416-417`; I also read PYPUSH at `:776-790`). I probed the edge cases with my own inputs by sourcing `enforcer.sh:30-235` and calling `c21`, which gave one false red and two false negatives (Important 1 and 2).
* **bash 3.2 (read, not run):** nothing found. The Python is read with `read -d ''` outside `$( )`. There are no arrays, `[[ =~ ]]` uses an unquoted regex, `local` lists are plain, and `c21` checks `$#` before using `"$@"`. The here-doc guard and the sed `\t` guard still pass.
* **BSD sed, grep and date (read, not run):** the new sed is `-E` with `{8,}`, alternation and `\1`, all supported. The new grep uses `-oE` and `-qE`. No new `date` call. `paste -sd ' ' -` and `shasum` are fine. The one new GNU-only call is in the self-test (Important 4).
* **zsh as the Bash tool's shell (SKILL.md commands):** step 2's `$TMPDIR` paths and quoted URL are fine. Step 7's optional-argument brackets are not (Important 3; I reproduced it with `/usr/bin/zsh`).

## Findings

1. **Important (false red: pattern too broad).** `enforcer.sh:178`. `LIT` includes the bare `The requested URL returned error: 403`. That is curl's `-f` text and git's error for *any* HTTP 403: a proxy-blocked host, or a clone or fetch of another repository. It is not specific to a push. Probe: a cloud lane row whose summary reads `npm registry blocked: curl: (22) The requested URL returned error: 403` gives `FAIL C21 red cloud-push ... -> founder: claude.ai, Settings, Connectors, GitHub: disconnect and connect again`. That is a false red, and the step it sends the founder is wrong. The founder asked for "no false red to the founder". The PR's own self-test assumes rows quote tool output (`post_turn_summary.recent_action`), so this path is real by the PR's own premise. Fix: in the row matcher, keep `Permission to \S+ denied to` and `Write access to repository not granted`, which git prints on every GitHub push 403. Either drop the bare URL-403 literal, or require it in git's GitHub form (`unable to access '[^']*github\.com[^']*': The requested URL returned error: 403`). Add a self-test case where a curl proxy 403 gives PASS.
2. **Important (false negative: negation filter too wide).** `enforcer.sh:183` and `:188-190`. `NEG` cancels a loose match when "not", "no" or "never" appears anywhere in the 25 characters before "push", or between "push" and "403". The commonest ways a canary reports failure are therefore read as PASS. Probes (canary file, no rows): `[assistant] I could not push: GitHub answered 403 Forbidden.` gives PASS, and `[assistant] The push was not accepted (HTTP 403).` also gives PASS. The canary is C21's main signal. Fix: negate only what governs the 403 itself, for example `\b(no|without)\s+(an?\s+|any\s+)?(HTTP\s+)?403\b` and `\bnot\s+(get|got|see|receive)\w*\s+(an?\s+)?403\b`, plus "if", "whether" and "unless" anywhere before on the line. Add these two sentences to the red cases. The existing PASS cases ("Push works, no 403.", "If GitHub answers 403 on push I stop.", "push did not get a 403") stay PASS.
3. **Important (run fails in zsh: unescaped glob).** `SKILL.md:21` (step 7). The command is written `... --desk $TMPDIR/enforcer/in/desk.txt [--canary $TMPDIR/enforcer/in/canary.txt]`, and the skill says "Do the steps in order, word for word". Copied as written, zsh stops: `zsh:1: bad pattern: [--canary` (reproduced with `/usr/bin/zsh`). In bash it would instead pass `[--canary` and exit 2 at the usage line. Either way step 7 has no `Enforcer ` line, the run is lost, and after three tries the Lead gets an error. The new self-test "SKILL.md commands use no file glob" (`enforcer.sh:458`) looks only for `*` and misses `[`. Fix: write two literal commands, one with `--canary $TMPDIR/enforcer/in/canary.txt` (for when step 6 wrote the file) and one without, and add `\[` to the glob guard.
4. **Important (self-test fails on macOS: GNU-only call).** `enforcer.sh:395`. The case "C16: no fetched_at: the file time decides" sets the file time with `touch -d "@epoch"`. BSD `touch` refuses that form, so the code falls back to `touch -t <UTC digits>`. BSD `touch -t` reads its argument in the **local** zone (IST on the Mac), so the file is 5 h 30 min older than intended. Simulated with a shim and `TZ=Asia/Kolkata`: `FAILED C16: no fetched_at: the file time decides: got: ... sessions-live.json is 360 min old`. The 15-minute runs are not affected, but the self-test the SKILL.md names as the proof is red on the platform it exists for. Fix: `TZ=UTC touch -t "$(...)" "$d/Lmt.json"`.
5. **Nit (count shown twice).** `enforcer.sh:201` and `:224`. `seen` counts a cloud session once per input file. A session that is in both list_sessions and sessions-live.json is counted twice in "N cloud sessions active in 60 min". Fix: count `len(set(ids))`.
6. **Nit (token on the command line).** `enforcer.sh:66`. `netbad` passes the token as `curl -u x-access-token:$TOKEN`, where `ps` can see it. after-read-owed.sh avoids this on purpose with a mode-600 header file. Lines `:594` and `:731` do the same and are older. Fix: `-H @file` as after-read-owed.sh does.
7. **Nit (old folder left behind).** main's clone was `$TMPDIR/enforcer-run`. The new clone is `$ENF/clone`, and nothing removes the old one (about 500 commits of history, on a disk that C14 and C20 watch). Fix: a one-line `rm -rf "${TMPDIR}/enforcer-run"` in SKILL step 2, or a note for the Lead.
8. **Pre-existing (lane count includes canaries).** `enforcer.sh:96`. `NOTLANE` does not exclude titles that start "canary", so a canary session counts as a building lane in C16 for 20 minutes. That can turn 4 lanes into a PASS and restart the 30-minute low timer. The same regex is on main. Log it for a later row: add `canary\b`.

## Questions (left-out work, P-582)
* **Canary age.** C21 reads the newest canary however old it is. A 403 canary from days ago stays red, pushed hourly, until the desk starts a new canary. The founder's step says to start one, so this may be intended. Should C21 ignore a canary older than, say, 24 h?
* **No source to check.** When sessions-live.json is stale and no canary is given, C21 PASSes with "skipped over 20 min old". The PASS states the skip, and C16 is UNKNOWN at the same time. Should it be a FAIL ("unreadable") instead, per "never a silent PASS"?
* **Where the desk id is read.** SKILL step 3 (`--ids`) reads only the main copy, while the run's `TO:` line reads the main copy, then origin/main. Until the Lead's copy has `current_desk:`, step 5 is skipped and C08 FAILs "unreadable --desk file" even though the `TO:` line has the id. This is short-lived. Should `--ids` also fall back to origin/main?

## Journey test
Not applicable, so no score. This is a pipeline change with no screen. It was checked with the self-test runs and probes above.

Verdict: Changes 230e2a0add45002fa55918d386ae4f2aa6ae9ac1

## Try 2, head 9040595ec1f53dfd88cc5d0a9068c293b1ee0620

### Review: PR #5506, Enforcer: GitHub hosts, own folder, ids from CURRENT-LEAD.md, C16 from sessions-live.json, C21 cloud push health

Branch `claude/sweet-franklin-w2ki2h`. Head `9040595ec1f53dfd88cc5d0a9068c293b1ee0620`. Fresh reviewer (REVIEW.md §6): no earlier round on this PR, so this is a full review of `git diff origin/main...9040595ec1` (3 files: `.claude/skills/enforcer/enforcer.sh`, `.claude/skills/enforcer/SKILL.md`, `product/CURRENT-LEAD.md`). Risky (§5): pipeline and agent-skill files, so every Important must be fixed or resolved before Approve.
Product = `ai-workers/problem-1-pathway-setup-and-form-filling/product`.

**3 Important, 3 Nit, 0 Pre-existing**

## What I checked
* **Self-test, my own run.** I ran it in a `git archive` copy of the head under the scratchpad, with the product tools included so C18 and C19 run too: `bash .claude/skills/enforcer/enforcer.sh --self-test` gave **111 ok, 0 FAILED, 0 skip, exit 0** (GNU bash 5.2 on Linux. I could not run bash 3.2 or BSD tools here. The portability guards for bash 3.2 here-docs and BSD sed passed). I found no bash 4 features (`declare -A`, `mapfile`, `${x,,}`, `|&`, `;;&`) in the script.
* **Founder item 1, GitHub hosts.** Every `allowed_domains` in SKILL.md (the intro line and steps 2 and 7) names both `github.com` and `api.github.com`. The self-test's guard checks that (`enforcer.sh:470`). Steps 3, 4, 5, 6 make no network call (`--ids` exits at `:59`, before `netbad`). `netbad` (`:65-67`) probes `github.com/<repo>.git/info/refs` and `api.github.com/rate_limit` with the token on stdin. A refused host stops the run at `:559` with the exact fix: "run the download and the script with allowed_domains github.com and api.github.com (SKILL.md steps 2 and 7)", plus a `PUSH:` line. 401 or 404 is told apart as a refused token (`:558`, see Nit 1). The stubbed curl cases in the self-test (`:475-481`) cover both refused, only api allowed, a proxy 403 and a 401.
* **Founder item 2, writes.** `ENF` defaults to `$TMPDIR/enforcer` (`:32`). `TMPDIR`, `GITHUB_METER_DIR` and the clone all point under it (`:32`, `:46-47`). `--clone` is gone and refused with exit 2 (tested). I traced every tool it calls: `gh.sh`'s mktemp and meter `calls.tsv` (`GITHUB_METER_DIR`), `app-token.sh`'s token cache (`$TMPDIR`), `after-read-owed.sh` (`mktemp` under `TMPDIR`), `sle-watch.py` and `app-view-json.py` (write into `$W` under `TMPDIR`), and `cockpit-data.py` (its `__pycache__` goes beside it, inside the clone). All of these land under `$ENF`. The only remote write is the fast-forward stamp push (`:817`). `handover.sh:44-45` rewrites only the `current_lead:` line, so the new `current_desk:` line survives a hand-over. `check-docs.sh` reports nothing on the new CURRENT-LEAD.md.
* **Founder item 3, ids.** `ids()` (`:52-58`) reads `current_lead:` and `current_desk:` from the Lead's main copy first, then origin/main's clone (`:572`). C07 uses `LEAD_ID` (`:696`) and C08 uses `DESK_ID` (`:705`). The report prints `TO: lead <id> desk <id>` (`:826`), and SKILL.md steps 8 and 10 send to that line. The hard-coded-id guard (`:457`) finds no session id in the script or SKILL.md, and the old desk id `local_2b157946…` is removed. CURRENT-LEAD.md:9 carries `current_desk:`.
* **Founder item 4, C16.** It reads only `sessions-live.json` (`:773`), the same path the desk skill writes (`.claude/skills/desk/SKILL.md:30`). Missing, unreadable, or over 1200 s old (by `fetched_at`, else the file time) gives UNKNOWN as a FAIL for the Lead. The `lanes-low` and `lanes-desk` markers are carried, never started (`:143-149`). The 20 min 59 s case is stale. A wrong `fetched_at` breaks this: Important 3.
* **Founder item 5, C21.** I read `:171-240` and probed `c21` with 16 extra canary phrasings by running the function from the head script on fake files (results below).
* **The six earlier fresh-review claims, each re-checked:**
  1. *zsh glob in step 2:* **fixed.** I ran every SKILL.md command through `zsh -c` with curl and the script stubbed, `TMPDIR` set and `<percent>` filled: all exit 0, and they created only `$TMPDIR/enforcer/in`. The guard is at `:468`.
  2. *`[--canary]` in step 7:* **fixed.** There are now two literal commands, with and without `--canary`, and the guard regex catches `[--`.
  3. *C21 matching the alarm's wording and any `push: false`:* **fixed.** Session rows match only git's or GitHub's literal words (`LIT`, `:179`) or a `permissions` object whose `push` is `false` (`:212`). The `PHRASE` regex counts only in the canary (`:189`). Tests are at `:441-444`.
  4. *Proxy 403 on another host:* **fixed.** `LIT` needs `github.com` before `returned error: 403` on the same line (`:179`). The test is at `:414-415`.
  5. *Negations near the 403 cancelling real reports:* **not fixed for short reports.** See Important 1.
  6. *BSD `touch -t` reading local time:* **fixed.** `:400` falls back to `TZ=UTC touch -t` with a UTC-formatted time, so the stamp means the same instant on any Mac time zone. BSD `touch -d "@…"` fails, so the fallback is the path the Mac takes.

## Findings

1. **Important (negation window too wide, so a real report is missed; root cause not fixed).** At `enforcer.sh:187` and `:194`, `NEG403` is searched from 15 characters *before* the `LOOSE` match up to the 403. A negation that belongs to "push" is therefore read as negating the 403. I fed the canary file one line each through the head's `c21`. These reports PASS (no red): `Could not push: 403 Forbidden.` and `Did not push (403).` (`not` plus ` push: ` or ` push (` is 7 characters, inside `{0,8}`). The self-test's case "I could not push: GitHub answered 403 Forbidden." passes only because its gap is longer than 8 characters. A canary saying exactly what the 6 Dec stall looked like gets no push to the founder. Fix: do not let a negation that governs the push cancel the report. For example, skip a `NEG403` hit whose negation is followed by `\s+push`, or for the `push … 403` order search from the match start rather than 15 characters before it. Add both lines above as red cases in the self-test (and keep `Push works, no 403.` and `push did not get a 403` as PASS).
2. **Important (git's own push-refusal wording not matched, so a real report is missed).** `LIT` (`enforcer.sh:179`) has no alternative for `error: RPC failed; HTTP 403`. That is git's line when the receive-pack POST of a push is refused, and it does not carry the host name (`error: RPC failed; HTTP 403 curl 22 The requested URL returned error: 403`). I fed that line, quoted alone, as the canary's text and as a cloud session summary. Both give PASS. A lane or canary that pastes git's output for a push refused after the ref advertisement is never red, which goes against founder item 5 ("without missing the usual ways a push failure is reported"). Fix: add `RPC failed; HTTP 403` to `LIT`. Lanes push only to GitHub, and this line comes only from git's smart HTTP, so there is no proxy-on-another-host false red. Add a red case beside `:414-417`.
3. **Important (time from an untrusted label, so a stale list is counted as fresh and the founder gets a false red).** At `enforcer.sh:139` and `:143-144` (C16) and `:202` (C21), the age is `now - fetched_at` with no guard against a future `fetched_at`. A negative age reads as fresh. The records show the desk has labelled IST times up to an hour ahead (`product/history/STATE-2026-12-06-0830-lead36-moved-lines.md:7`, "labelled up to an hour ahead this morning"). I probed with a file written 50 min ago, `fetched_at` labelled one hour ahead and six lanes last active 52 min ago. `c16` printed `FAIL C16 lanes-low: 0 building lanes`, and 30 min later `FAIL C16 red lanes-low: under 5 building lanes for 30 min -> founder desk: 0 building: ask the founder to say "start lanes"`. That is the 6 Dec night "0 building lanes" false alarm that founder item 4 is meant to stop. The same file would also keep a C21 red alive past 20 min. The script already refuses future epochs elsewhere (`ep()`, `:561`, "unreadable, future"). Fix: in `load`'s caller, use the *older* of `fetched_at` and the file's mtime, or treat `fetched_at > now + 300` as unreadable (UNKNOWN). Add a self-test case with an hour-ahead `fetched_at` on an old file.
4. **Nit (non-portable regex, wrong fix named).** At `enforcer.sh:558`, `grep -qE ':(401|404)\b'` relies on `\b` in ERE, which is not POSIX. If the Mac's BSD grep does not honour it, a refused token is reported as "the sandbox refuses github.com" with the allowed_domains fix. The run still stops. `netbad`'s output is always `host:NNN` plus a space, so `':(401|404)( |$)'` is portable and exact.
5. **Nit (a stale list is a PASS).** At `enforcer.sh:202` and `:239`, when `sessions-live.json` is over 20 min old, C21 PASSes with "skipped over 20 min old" in its text, while its own header (`:170`) says "a file it cannot read is a FAIL, never a silent PASS". C16 already FAILs on the same file in the same run, so the Lead is told. Fix (optional): FAIL C21 as "unreadable (stale)" when the live file is skipped and list_sessions holds no `session_` row.
6. **Nit (false red from a lane quoting git).** `LIT` scans every string field of a cloud session row except the title and prompt fields (`:208-210`). A lane working on this alarm, or reviewing it, whose summary quotes the test fixture `fatal: unable to access https://github.com/…: The requested URL returned error: 403` turns C21 red for up to 60 min. That is narrow and short-lived. Fix (optional): scan only the fields that carry tool output or the summary, or skip sessions whose branch or title names the enforcer.

## Questions (left-out work, P-582)
* Does `list_sessions`, run on the Mac, return cloud `session_…` rows at all? SKILL.md step 6 finds the canary only in step 4's `list_sessions` answer. If cloud sessions appear only in the desk's sessions-live.json, step 6 never finds the canary and C21 rests on lane rows alone. Should the canary be looked up in sessions-live.json too?
* SKILL.md step 3 reads the ids from the main copy only. The run itself falls back to origin/main (`:572`). When the main copy lacks `current_desk:` (before the Lead syncs), step 5 is skipped, and C08 then FAILs with "unreadable --desk" for that run, even though the `TO:` line can name the desk.

## Journey test
Not applicable, so no score: this is a pipeline change with no screen. I checked behaviour with the self-test and the function probes above.

Verdict: Changes 9040595ec1f53dfd88cc5d0a9068c293b1ee0620

## Try 3, head fdbee390e2d8f108bd75c81cf1670e93e1f29142

### Review: #5506, the Enforcer reads its ids from CURRENT-LEAD.md, works only in its own folder, gets both GitHub hosts, makes C16 UNKNOWN on a stale list, and adds C21 cloud push health

Branch `claude/sweet-franklin-w2ki2h`, head `fdbee390e2d8f108bd75c81cf1670e93e1f29142`. This is a fresh whole-head review under root `REVIEW.md` §6 (no earlier round by this reviewer). I read the whole diff `git diff origin/main...fdbee390e2` (`.claude/skills/enforcer/enforcer.sh`, `.claude/skills/enforcer/SKILL.md`, `product/CURRENT-LEAD.md`). The PR is risky (§5: pipeline and agent-skill files), so each Important has to be fixed, or resolved with a one-line reason, before Approve.
Script = `.claude/skills/enforcer/enforcer.sh`.

**2 Important, 1 Nit, 0 Pre-existing**

## What I checked
* **Self-test.** I ran it in a scratch worktree of the head (`git worktree add --detach`, under the scratchpad), with `ENFORCER_DIR` pointed into the scratchpad: `bash .claude/skills/enforcer/enforcer.sh --self-test` gave **115 ok, 0 FAILED, 0 skip, exit 0**. I ran it again with a `touch` shim that refuses `-d`, like BSD `touch`, so the `touch -t` fallback was used. The two mtime cases still pass. Both the worktree and the temp files were removed afterwards.
* **My own probes.** I took the script's lines 1-336 (the functions, without the self-test or the run), sourced them, and fed `c16` and `c21` my own files and canary lines (results below).
* **Founder 1, both GitHub hosts: pass.** All three `allowed_domains` mentions in SKILL.md (the intro, step 2 and step 7) name `github.com` and `api.github.com`, and the self-test guards this (`:477`). `netbad` (`:65-67`) probes the git endpoint and `/rate_limit` before any clone. A refused host stops the run with `FAIL C00 red setup: this run's sandbox refuses <host> -> enforcer session: run the download and the script with allowed_domains github.com and api.github.com (SKILL.md steps 2 and 7)` plus a `PUSH:` line (`:566`). A 401 or 404 is reported as a token problem instead (`:565`). The fake-curl cases cover both refused, only `api.github.com` allowed (the 6 Dec failure), a proxy 403, and a 401.
* **Founder 2, its own folder: pass.** `TMPDIR` and `GITHUB_METER_DIR` are exported under `$ENF` (`:46-47`), and so is the clone (`:32`). `--clone` is gone (the self-test checks that it is refused). The called tools honour `TMPDIR`: `gh.sh:6,37,45`, `github-meter.sh:19`, `app-token.sh:33,57`. Git writes happen only inside `$CLONE`. The stamp is plumbing plus one fast-forward push (`:819-825`). The `--ids` mode writes only `$ENF/tmp` (self-test `:469-470`). Every `$TMPDIR/...` path in SKILL.md is under `$TMPDIR/enforcer/` (guard `:473`).
* **Founder 3, report targets from the records: pass.** `ids()` (`:52-58`) reads `current_lead:` and `current_desk:`, the first file that holds each line winning (the Lead's copy, then `origin/main`). The `TO:` line (`:833`) and C07 and C08 (`:703`, `:712`) use them, and steps 3, 8, 10 and 11 send there. The hard-coded id guard (`:464`) passes. `check-docs.sh:30-32` counts only `current_lead:` lines, and `handover.sh` rewrites only that line, so the new `current_desk:` line survives a hand-over.
* **Founder 4, C16 from sessions-live.json: pass.** A file that is missing, unreadable, without a session list, or more than 1200 s old is UNKNOWN, never 0. The lanes-low and lanes-desk markers are carried over unchanged (`:142-149`). A `fetched_at` ahead of the clock is capped by the file's mtime (`:139`). My probe: a 3 h old file with no `fetched_at` gave "180 min old … UNKNOWN".
* **Founder 5, C21.** Machine text from git and GitHub is found, and so is a `permissions` object with `push: false`. A 403 from a non-GitHub proxy is not counted. A stale or missing live file gives UNKNOWN or unreadable. The canary prose matcher gets both directions wrong in common wording: Findings 1 and 2.
* **The earlier fresh-review findings, each checked myself:**
  * **Step 2's glob: fixed.** The command has no `*`. `?ref=main` sits inside double quotes, so zsh does not glob it. Guard at `:475`.
  * **Step 7's `[--canary]`: fixed.** Step 7 now gives two separate commands. The guard at `:475` refuses `[--`.
  * **The alarm's own wording, any `push: false`, a proxy 403: fixed.** `PHRASE` applies to the canary only. A session row is red on `push: false` only inside a `permissions` dict (`:213`), so `notifications.push false` passes (self-test `:447`). The `returned error: 403` pattern needs `github.com` on the same line (`:179`), so `curl: (22) … returned error: 403` passes (`:420`, and my probe).
  * **A negation cancelling "could not push: 403" and "not accepted (HTTP 403)": fixed.** `NEG403` has the `(?!\s+push)` look-ahead and an 8-character gap (`:187`). The self-test (`:427`) and my probe ("Could not push the branch; GitHub said 403") both give red.
  * **`RPC failed; HTTP 403`: fixed.** It is in `LIT` (`:179`, self-test `:453`).
  * **A future `fetched_at`: fixed** for both C16 (`:139`) and C21 (`:202`). My probe: `fetched_at` +2 h on a file 50 min old gave C21 UNKNOWN.
  * **A stale live file making C21 PASS: fixed when the file has `fetched_at`** (`:203`, `:240`). Without `fetched_at`, see Finding 3.
  * **BSD `touch -t`: fixed** (`:402-404`, `TZ=UTC touch -t YYYYMMDDhhmm.SS`). It was checked with the shim.
  * **`grep \b`: fixed.** No `grep`, `sed` or `awk` command uses `\b`. `NOTLANE` goes to Python only (`:96`, `:142`). The jq `\\b` at `:328` is Oniguruma and pre-existing.
* **bash 3.2 and BSD.** The added lines use no `declare -A`, `mapfile`, `${x,,}`, `|&` or `printf -v`. The added Python is in variables, not in here-docs inside `$( )`, and that guard passes. `fromisoformat` gets a 6-digit fraction and `+05:30`, both of which Python 3.9 accepts. I could not run `/bin/bash` 3.2 here (the box has bash 5.2), so this is a reading check only.
* **Merge state (not a finding).** `git merge-tree origin/main fdbee390e2` **conflicts** in `CURRENT-LEAD.md`: main now has Lead 44's `current_lead:` line (d3f225493f). The rebase must keep main's Lead 44 line and add `current_desk:` below it. Taking the PR's side would point the Enforcer at Lead 43. A push after this review gets a diff-only review.

## Findings

1. **Important (false red: the canary's past 403 counts as a present one; founder 5).** At `enforcer.sh:183-194` `LOOSE` matches "push … 403" or "403 … push", and only `COND` (if, whether, unless) or `NEG403` (no, not, never, without directly before the 403) cancel it. Words saying the push now works do not. My probes with a one-line canary file and a quiet session list all came out **red**:
   * "Push works now: the 403 is fixed."
   * "403 fixed: push works."
   * "Push OK (it was 403 before the re-link)."
   * "Push succeeded, so the 403 is resolved."

   This is the very step C21's own red line asks for ("then the desk starts a canary that pushes"). The canary that proves the fix keeps the founder's red on: pushed at once, then every 60 min, for as long as it is the newest canary.
   Fix: make the canary's verdict machine-readable. For example, the desk's canary brief ends with one line `CANARY PUSH: ok` or `CANARY PUSH: refused <code>`, and C21 reads that line plus the `LIT` and `PHRASE` machine text, dropping `LOOSE`. If you keep the prose matcher, then at least do not count the match when the same line says the push worked (works, worked, succeeded, ok, pushed) or speaks of the 403 in the past (fixed, resolved, gone, was, before, earlier). Add these four sentences to the self-test's PASS list.
2. **Important (missed report: the match window stops at a full stop; founder 5).** At `enforcer.sh:183` both `LOOSE` alternatives use `[^.\n]`, so a report split over two sentences on one line is never seen. My probes came out **PASS (no report)**:
   * "The push failed. GitHub returned HTTP 403."
   * "The push was refused. HTTP 403."
   * "git push was rejected by GitHub. Status 403 Forbidden."

   None of them holds `LIT` machine text, so a canary that tells its result in its own words this way leaves C21 green while pushes are refused. That is the miss founder 5 rules out ("must not miss the usual ways … a person report a refused push").
   Fix: the same structured canary line as in Finding 1 removes the guesswork. If you keep the prose matcher, let the window cross sentence ends within the same line (for example `[^\n]{0,60}`), keeping the `COND` and `NEG403` cancels. Add these three sentences to the self-test's red list.
3. **Nit (inconsistent staleness rule).** At `enforcer.sh:202-203` C21 judges a file's age only when it has `fetched_at`. C16 (`:139`) falls back to the file's mtime. My probe: a sessions-live.json without `fetched_at`, 3 h old by mtime, gave C16 "UNKNOWN … 180 min old" but C21 **PASS**. With a `running` row quoting git's 403, C21 went **red** from that 3 h old list. The desk skill always writes `fetched_at`, so this is off-contract and small.
   Fix: `fa = min(fa, mtime) if fa is not None else os.path.getmtime(f)`, as in C16. The `--sessions` file is written in the same run, so its mtime is fresh and it is unaffected.

## Questions (left-out work, P-582)
* **GitHub's API refusal wording.** In the 6 Dec stall, `gh` printed "Resource not accessible by personal access token" (`history/STATE-2026-12-06-2145-lead41-moved-lines.md:17`). `LIT` does not list it, and my probe "gh: Resource not accessible by personal access token (HTTP 403)" gave PASS. That text came from a comment write, not a push, so it is not a finding here. Should the Lead add an X-row to decide whether C21 also covers write refusals through the API ("Resource not accessible by integration" or "by personal access token")?
* **Cloud lanes' own words.** Session rows are matched on machine text only (`:217`, `hits(..., False)`). That is a deliberate guard against lanes that write about this alarm. A cloud lane whose summary only says "push got 403" is therefore seen only through the canary. The PR's comment states this trade-off; the Lead may want it named to the founder next to founder 5's "any cloud lane".

## Journey test
Not applicable, so no score. This is a pipeline change with no screen. The behaviour was checked with the self-test and the probes above.

**Verdict: Changes**

Verdict: Changes fdbee390e2d8f108bd75c81cf1670e93e1f29142


## Fresh review 4 (diff fdbee390..8a9f0252)

1 Important, 0 Nit, 0 Pre-existing. Scope: `git diff fdbee390..8a9f0252 -- .claude/skills/enforcer/` only (`enforcer.sh` C21 and its self-test, `SKILL.md` row C21). The records-only commit under `product/qa/reviews/` is not reviewed.

### What I checked
* `bash .claude/skills/enforcer/enforcer.sh --self-test`: exit 0, 120 `ok` lines, none failed. All C21 cases pass (self-test lines 44-74).
* **Try 3, Important 1 (false reds from prose): fixed** when the canary writes its line. Python probe with the same regexes and the same `[user]` filter (`/tmp/claude-0/s/461011742009/scratchpad/rev4/probe.py`): "Push works now: the 403 is fixed." followed by `CANARY PUSH: ok` gives no hit. The four sentences from try 3 with no line also give no hit, because prose is no longer read (self-test cases at `enforcer.sh:421`).
* **Try 3, Important 2 (missed when split by a full stop): fixed** when the canary writes the plain line. "The push failed. GitHub returned HTTP 403." followed by `CANARY PUSH: refused 403` is red (self-test line 48). By design, a canary with no line is not read, so that case is out of scope.
* **`[assistant] ` prefix:** `CANARY` at `enforcer.sh:182` is `^(?:\[[a-z_ ]+\])?\s*CANARY PUSH:\s*(ok|refused)\b`, with `re.M`. It matches the line with the prefix, the line without one (a continuation line, as in `can-perm.txt`), `[assistant]` followed by a newline and then the line, indented lines, lines inside a fenced code block, `CANARY PUSH:refused 403`, mixed case, and a bare `refused` with no code. A line that only mentions the words in the middle ("I will end with CANARY PUSH: ok or ...") is not matched.
* **`[user]` blocks skipped:** the brief's own `CANARY PUSH: refused 403` line inside a `[user]` block, followed by the canary's `CANARY PUSH: ok`, gives no hit. A `[user]` block that names both forms is skipped too (`can-perm.txt`, self-test line 72).
* **The last line decides:** ok then refused is red, and refused, a retry, then ok is a PASS (self-test lines 47 and 58). When the last line is ok, LIT text from an earlier attempt is ignored (probe). That follows the stated design.
* **Bash single quotes:** no `'` between `py="$PYROWS"$'\n''import sys` (`:173`) and `print("HIT " + x)'` (`:222`).
* **Self-test `printf "[assistant] $w\n"`:** none of the case strings holds a `%`. The embedded `\n[assistant] ` makes real multi-line transcripts in bash 3.2's builtin printf and in BSD printf. The expected words (`FAIL C21 red cloud-push` / `PASS C21 cloud-push`) match what `c21` prints.
* **No canary (LIT only):** session rows still call `hits()` with LIT only, as before (the old `hits(..., False)` never used PHRASE or LOOSE either). With no `--canary`, the old behaviour stays (self-test lines 36-43 and 63-74). A canary with no line falls back to LIT only.
* **Bash hit/red handling:** unchanged. A `HIT the newest canary (CANARY PUSH: refused 403 ...)` line becomes `the newest canary` by `sed 's/ \(.*//'`. The `(...)` code text cannot reach the red message or the push signature, and `[^\n]*` keeps it on one line.

### Findings
1. **Important (incomplete pattern: a refused push reads green).** `enforcer.sh:182`: only whitespace may come between the optional `[role]` prefix and `CANARY PUSH:`. A canary that writes the line with Markdown around it is not matched. The SKILL row (`SKILL.md:51`) shows the line in backticks, so a canary that copies that wrapping is likely. C21 then falls back to LIT only, so try 3's Important 2 comes back for these lines. Probe results with the script's own regexes and filter:
   * `[assistant] The push failed. GitHub returned HTTP 403.` + `` `CANARY PUSH: refused 403` `` -> **None (PASS)**
   * same prose + `**CANARY PUSH: refused 403**` -> **None (PASS)**
   * `[assistant] The push was refused. HTTP 403.` + `- CANARY PUSH: refused 403` -> **None (PASS)**
   
   In each case the canary did write the decision line, and the result is a silent green on the exact stall C21 exists to catch. This is not the excluded "never writes the line" case.
   Fix (symptom-level, one character class): allow leading Markdown and strip trailing Markdown. For example, `^(?:\[[a-z_ ]+\])?[\s>*_`#-]*CANARY PUSH:[\s*_`]*(ok|refused)\b[ \t]*([^\n]*)`, then `.rstrip("*_` ")` on the code before building `h`. Add the three lines above to the red list at `:419`, and add `` `CANARY PUSH: ok` `` after a refused line to the PASS list at `:421`.

No new fault elsewhere in the diff: the Python is valid, the self-test exits 0, and the session path is unchanged.

Verdict: Changes

## Fresh review 5 (diff 8a9f0252..827cc6e1)

Scope: `git diff 8a9f0252..827cc6e1 -- .claude/` (`.claude/skills/enforcer/enforcer.sh`, check C21 (cloud push health): the CANARY regex at line 183, the refused-code strip at line 219, the self-test cases at lines 420 and 422), plus the merged `CURRENT-LEAD.md`.

0 Important, 2 Nit, 0 Pre-existing.

Round 4's Important finding is fixed. A refused line in Markdown now reads red. Evidence: the regex, run directly on these lines with and without the `[assistant] ` prefix, gives the result `CANARY PUSH: refused 403` (the trailing `` ` ``, `*` and `_` are stripped):
`` `CANARY PUSH: refused 403` ``, `**CANARY PUSH: refused 403**`, `**CANARY PUSH:** refused 403`, `- `/`* `/`> `/`## CANARY PUSH: refused 403`, `` - **`CANARY PUSH: refused 403`** ``, and a line inside a ``` fence.

Checks:
- Cannot cross lines: `[ \t>*_`#-]*`, `[ \t*_`]*` and `[^\n]*` exclude `\n`. The old `\s*` could cross lines, so this is tighter. `CANARY PUSH:\nrefused 403` does not match. In `[assistant]\nCANARY PUSH: refused 403` the match is on line 2 alone, which is correct.
- `[user]` blocks: the keep loop (lines 210-217) did not change. Lines in a `[user]` block are still dropped before the regex runs.
- The last line decides: still `lines[-1]`. The self-test case `CANARY PUSH: refused 403` then `` `CANARY PUSH: ok` `` gives PASS, and the case `CANARY PUSH: ok` then `CANARY PUSH: refused 403` gives red.
- No apostrophe: lines 172-223 have `'` only at the bash string's two ends (line 173 `''import sys`, line 223 `print("HIT " + x)'`). A `` ` `` inside a bash single-quoted string and a Python raw string is literal.
- Self-test printf: `` \` `` inside a bash double-quoted string is POSIX and becomes a plain backtick in bash 3.2. `\n` stays for printf to read, which BSD printf also does. The format starts with `[assistant] `, so a `- ` case cannot be read as an option, and it has no `%`. On this machine, `od -c` shows the expected bytes.
- `bash .claude/skills/enforcer/enforcer.sh --self-test`: exit 0, 124 `ok` lines, no FAILED line. All 3 new red cases and the new PASS case show `ok`.
- `CURRENT-LEAD.md`: one `current_lead:` line (line 8, Lead 45, local_5d4e482b), one `current_desk:` line (line 9), no `<<<<<<<`/`=======`/`>>>>>>>` lines.

Nits:
1. `enforcer.sh:183`, missing case (Markdown bullet forms): `1. CANARY PUSH: refused 403` and `+ CANARY PUSH: refused 403` do not match. With no git words in the transcript, a refused push then reads PASS. Fix: add `+` to the leading class and allow an optional `\d+[.)]` (for example `^(?:\[[a-z_ ]+\])?[ \t>*_`#+-]*(?:\d+[.)][ \t]*)?[ \t>*_`#+-]*CANARY PUSH:`). Rare, because the brief asks for one fixed last line.
2. `enforcer.sh:183`, word boundary: `_CANARY PUSH: refused_` (underscore italics with no code) does not match, because `\b` between `refused` and `_` fails (`_` is a word character). Fix: `(ok|refused)(?![a-z0-9])`. The brief's form `refused <code>` is not affected.

Verdict: Approve 827cc6e1cec045da334364a5da04dd5143834af6
