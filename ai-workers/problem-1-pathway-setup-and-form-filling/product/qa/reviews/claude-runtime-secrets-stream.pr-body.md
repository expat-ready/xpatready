<!-- The draft PR's title and body for branch claude/runtime-secrets-stream (PF-8s part 3, R1.15), kept here for the PR opener App (Lead 26, 5 Dec 12:5x IST: lanes do not open their own PR). -->

Title: runtime: R1.15 — PF-8s part 3: secrets-live-check streams layers and log pages (CloudShell out-of-memory fix)

**What and why.** Item R1.15 (secrets in the managed store, the live proof), row PF-8s part 3. On 5 Dec the founder ran `node bin/secrets-live-check.ts --stage staging` in AWS CloudShell (3.8 GB, 2 vCPU): it got past every AWS reading and both one-off tasks, then the kernel killed it (exit 137) after about 11 minutes with no output. The code held every image layer whole (`layers.push({ digest, bytes })`), up to 200 MB of log events as strings, the aws CLI's JSON up to 1 GB (`maxBuffer`), then scanned it all at once. This PR makes the check stream: only verdicts are kept. It includes #5117 (the CDK hashed output-name lookup, approved, not merged yet) as its first commit, so it can merge after #5117 or instead of it.

**What changes** (`prototype/studio/deploy/cdk/`)
* `lib/secrets-proof.ts`: new `Scanner` (searches a stream of bytes for every needle, as is and with line breaks removed, carrying a copied tail of the longest needle less one byte, so a value split across chunks, events or pages is found); `scanLayer(digest, chunks, needles)` (hashes, gunzips when gzip's magic leads, scans; returns `{ digest, size, hits, sha256 }`); `LogScan` (per-stream scanners fed one page at a time; keeps counts and only the stream names that hold a value) and `logVerdict` for recorded pages. `Readings.image.layers` is now `LayerVerdict[]` and `Readings.logs` is `LogVerdict`. Rules S1-S8, their PASS/FAIL texts and the evidence format are unchanged; S4 and S5 read the verdicts.
* `bin/secrets-live-check.ts`: each layer is fetched (`Deps.fetch` now returns chunks: the response body, never `arrayBuffer()`), hashed, scanned, compared with its digest, then only its verdict kept; the config blob is held only up to 16 MB. Log pages are read one API page a call (`--no-paginate` with the API's own `--next-token`: at most 1 MB of events) and scanned as they arrive. `maxBuffer` 1 GB → 32 MB (`MAX_BUFFER`). The stack outputs are resolved right after `describe-stacks` (fail fast, #5117 review nit 3; `outputValue` exported). One `secrets-live-check: …` line per reading on stderr (names, counts, seconds and RSS only), so a kill names the stage.
* `test/secrets-proof.test.ts`: the world builds layer and log verdicts through the real streaming code (7-byte chunks); new tests below.
* `deploy/RUNBOOK-secrets.md` §7: the CloudShell route (sparse checkout of `deploy/cdk`, `api/src/platform/secret-box/`, `api/src/platform/config/`; Node ≥ 22.18; what exit 137 means).

**Plan** (as built): lib scanner + verdict types → bin streaming, page reads, maxBuffer, stage lines, fail-fast outputs → tests (memory bound, split values, output branches) → mutations → runbook → reviewer.

Duplicate check: searched BACKLOG*.md, open PRs (search `secrets-live-check`: only #5117, included here), main's `deploy/cdk` and qa/BUGS.md; none.

Docs read: awscli@1.46.3 customizations/paginate.py `check_should_enable_pagination` (PyPI wheel source: a service pagination token such as `--next-token` turns auto-pagination off; the same module in CLI v2); Node 22 fetch Response.body async iteration and zlib createGunzip (Node 22 API docs, no new library).

**Done when**
* `test/secrets-proof.test.ts` passes (`npm test` in `deploy/cdk`): 20/0 here, 233/0 for the package.
* "a run over a fake of 20 large layers keeps peak memory bounded": test "20 large layers are read one at a time and peak memory stays bounded": 20 layers of 16 MB (320 MB unzipped; half sent gzipped) through `liveCheck`; the fake counts downloads open at once (peak 1, 21 opened: config + 20) and samples array buffers after a forced GC at each open and every 8th chunk: under 48 MB held (6 of 6 runs; all held measures 160 MB); the same run with a value split across two 1 MB chunks of layer 20 (gzip) exits 1 naming that layer and the setting only.
* "A fake stack with the real key shapes (AppAppSubnetsCDE9A69C) passes end to end": test "the real key shapes (AppAppSubnetsCDE9A69C) and the bare form pass; 0, 2 or an empty match stops at once": exit 0 with the run-task subnets taken from the hashed output; 0, 2, empty and near-miss keys exit 2 naming the output and the count, before any secretsmanager, ecs, ecr or logs call. The bare form is kept (a CfnOutput with an override id) and tested.
* Log pages: test "log pages are read one API page a call": two pages read by `--next-token`; a value split across two pages exits 1 naming the stream.
* Stage lines: test "one stderr line per reading": nine stage lines, none holding a value.
* Damaged downloads (review round 1): tests "scanLayer: gzip is known from its first two bytes however the download is chunked" (1-byte first chunk; a broken gzip reported, hashed to the end) and "a layer damaged in transit exits 2 naming its digest; a layer whose bytes match but do not unzip exits 2 saying so".

Stop after 3 tries on the same test, then ask the tech lead.

Mutation: `scanLayer` keeps every chunk (the old whole-layer hold) -> secrets-proof.test.ts fails "20 large layers … peak memory stays bounded" ("held 160 MB while reading 20 layers of 16 MB"; 0/1, exit 1)
Mutation: gzip decided before two bytes have arrived (round 1's Important 2) -> secrets-proof.test.ts fails "scanLayer: gzip is known from its first two bytes" ("chunks 1"; exit 1)
Mutation: the Scanner's carried tail dropped -> secrets-proof.test.ts fails "S4 fail", "S5 fail", "20 large layers" and "log pages" (14/4, exit 1)

**Reviews**
* Round 1 (Opus, diff 0fa939dee8..8baa3dd86e, `qa/reviews/claude-runtime-secrets-stream.review.md`): Changes, 2 Important, 2 Nit, 1 Pre-existing. Fixed in 7cf0c9b578: 1 the gunzip stream's error listened from creation, the digest compared first, then "could not be unzipped", both exit 2 (tests above); 2 gzip decided once two bytes have arrived (1-byte first chunk test, mutation above); nit 3 the memory test samples per chunk, half its layers gzip; nit 4 "the Mac only" names CloudShell. Pre-existing 5 (zstd layers scanned compressed): not this row; a later row should refuse with exit 2 any layer type the check cannot decompress.
* Round 2 (Opus, diff 8baa3dd86e..7cf0c9b578): **Approve 7cf0c9b5787d8ab3d4a7d5f69ce3dbda5c33052f**, 0 new findings; its own fuzz (300 chunkings, half damaged) found every value and every broken layer, 0 hangs. Noted: the 48 MB bound catches memory held across layers (the CloudShell failure: 160 MB) but not one whole layer held (32 MB); measured noise up to 24 MB rules out a tighter bound. Later commits on this branch are records only.

**Checks:** `npm test` in deploy/cdk 233/0 · `run-suites.sh --changed origin/main..HEAD` exit 0 · `graph.mjs --check` exit 0 · `count-any.mjs` 413 = base · the CloudShell sparse route simulated (only the three folders copied): the suite 18/0 and the bin loads. Live AI off. No app code, no permission change: no breaker (brief).

**Not done here:** the live rerun in CloudShell is the founder's step after merge; the Lead arranges it.

**On the demo:** nothing changes (deploy tooling only).
