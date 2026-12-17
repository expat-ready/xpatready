Title: lab: DISK-ALARM, the Enforcer pushes the founder once per disk dip, naming the biggest folders and the oldest tmp_pack

## What and why
Pipeline row **DISK-ALARM**, the second of three rows from the founder's top fix 3 (typed to Desk 27 at 23:55 IST on 12 Dec: "manual overtake and exceptions ... go ahead and fix all of those on my behalf"). Row 1 is ENF-SHALLOW-CLONE (#6690). This PR changes `.claude/`, so **the founder merges it**.

Before this PR, C14 went red under 10 GB and used the generic red rule: push again after 60 min or when the line changes. The line held the GB count, so each GB lost was a new push. It also gave no hint of what was filling the disk, and it read `df -g`, which Linux does not have.

C14 is now its own function, `c14`, in `.claude/skills/enforcer/enforcer.sh`:
* **Free space on /** comes from `df -Pk /`, which works on macOS and Linux.
* **Under 10 GB:** red and one push **once per dip**. The dip rides in the stamp as `disk-dip 10 <first epoch>`. Later runs in the same dip are a FAIL for the Lead with no push.
* **Under 3 GB:** red and one push once more in the same dip (`disk-dip 3 <epoch>`), plus a `DESK:` line, so the Founder desk is told. The current Lead gets the whole report every run (SKILL.md step 8), and that line says "Lead and desk".
* **Ending a dip:** 10 GB or more ends it and drops the marker. Climbing from 2 to 5 GB stays in the same dip, with no push.
* **What the push names:** the 3 biggest folders under the home folder that `du -skx` can read, and the oldest `tmp_pack_*` over 5 min old in the main copy's `.git` and the clone's (path, MiB, age). `du` runs only on a push run.
* **The generic red rule** no longer sees C14 (its own push text goes on the `PUSH:` line). The tmp_pack-over-1-GiB FAIL is kept. C20 reads the same free GB.
* **Self-test guard (the incident in #6690's first comment):** a shell error inside `--self-test` (bash aborts the whole `if` block on an arithmetic error) used to fall through to the live run. My first try of this row's tests did exactly that at 00:26 IST and pushed one stray stamp. Now the line after the self-test block stops with `FAILED  self-test aborted before its end ...` and exit 2. Checked with a copy that has `$(( 1 + ))` planted in the self-test: exit 2, no live run.
* SKILL.md's C14 row and its self-test line are updated.

## Done when (from the row), with evidence
Cloud scratch folder only, never the Mac's main copy. Live AI off, US$0.
* **A stubbed df at 9 GB and at 2 GB shows one push each, no second push in the same dip, and the folder lines.** In `bash enforcer.sh --self-test`, a stub `df` on PATH and fake folders in HOME cover 18 C14 lines, all `ok`:
  * 20 GB: PASS, no dip.
  * 9 GB, a new dip: red; the push names `~/big 2 MB, ~/.cache 1 MB, ~/mid 0 MB` and the old `tmp_pack_old` (not the new one); the marker is `disk-dip 10 <E>`; the desk is not told.
  * 9 GB again: FAIL, no red, no push.
  * 2 GB after that: red and one push; the desk is told.
  * 2 GB again: no push, no desk message.
  * 5 GB in the same dip: no push. 12 GB: the dip ends. 9 GB later: a new push.
  * Straight to 2 GB: push plus desk.
  * No df answer: FAIL "unreadable".
* **It fails if the push is missing:** the self-test asserts that `DISKPUSH` is set on each push run and empty otherwise, and that the line putting it on `PUSH:` is in the script.
* **Live, with `--no-stamp`:** a run on origin/main 9355b9143c with a stub `df` printed:
  * at 9 GB: `PUSH: 🔴 💾 C14 9 GB free on / (under 10); biggest under ~: ~/.rustup 623 MB, ~/.local 218 MB, ~/.bun 102 MB; oldest tmp_pack over 5 min: none → Lead: free space now (disk.sh), prune tmp_pack_* over 5 min old · …`
  * at 2 GB: the same with `(under 3)` and `Lead and desk`, plus `DESK: 💾 disk under 3 GB: 2 GB free on / (under 3); biggest under ~: … : tell the founder and the Lead · …`
* Self-test exit 0, every line `ok`.

## Review
* Round 1 (`09c0a85`): **Changes**, with 1 Important and 3 Nits. All fixed in the next commit:
  * Important, the home-folder `du` had no time limit, so on the Mac a slow walk or a privacy prompt could hang the whole run: it now runs in the background, at most 60 s, and is then killed with its children. Folders already measured still print. `~/Library` is measured only by `Caches` and `Developer`. Self-test: a `du` that hangs is cut after a 2 s limit, the push still goes out, and the run is not held.
  * Nit 1: a bad `df` read keeps the dip.
  * Nit 2: the dip ends only at 12 GB, so free space moving across 10 GB no longer pushes each time.
  * Nit 3: the push text is cut to 400 characters, the tmp_pack path shows as `~/…`, and the header comment names C14.
  * C14 has 24 self-test lines, all `ok`.

* Round 2 (`94b360c`): **Approve**, with 4 optional nits kept as follow-ups (listed on the PR).
* After Lead 17's comment on #6690 (the stray stamp), the next commit adds one self-test line, **"the self-test can never push"**:
  * a copy of the script whose self-test dies at its first line runs with `git`, `gh` and `curl` on PATH logging every call;
  * it must stop with exit 2 and call none of them;
  * checked both ways: with the guard, `ok`; with the guard line removed, `FAILED … got '1|1|0|1'` (the live path ran and called `gh`).
  * Round 3 reviews that diff.

## Risk
* `du -skx` over the home folder runs only on a push run (at most twice per dip), for at most 60 s. Folders it cannot read, or does not reach in time, are left out.
* "Free on /" replaces "free on the main copy's volume". On macOS both report the same APFS container's free space.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSZskpEyP2tjJa5nLV
