# Review: claude/runtime-secrets-stream (PF-8s part 3, R1.15), round 1

2 Important, 2 Nit, 1 Pre-existing

* Reviewed commit: `8baa3dd86e3a51f7f22ee9af6b06200181a693e6`. The diff read was `git diff 0fa939dee8..8baa3dd86e`; 0fa939dee8 is the commit already approved on #5117. The branch head `ff4f93c94f` adds only the records file `product/qa/reviews/claude-runtime-secrets-stream.pr-body.md`, so it does not change what this review covers.
* Risky PR (REVIEW.md §5, the list of risky change types)? No. The PR changes no money, permissions, schema, migration or CI. It is deploy tooling that proves no secret leaked, so a check that passes when it should fail counts as Important here.
* Tests: `cd deploy/cdk && node --test test/*.test.ts` ran 231 tests, 231 passed (Node 22.23.5).
* Journey test (`.claude/skills/journey-test/SKILL.md`): does not apply. This PR changes no screen and has no user journey, so it gets no journey score.
* Judgement rules (REVIEW.md §9): rule 12 is met (every file in the diff belongs to the row). Rule 80 is met (the PR signs up for nothing and adds no paid plan or key). No breach found.

## What the brief asked for, checked

| Brief item | Result |
|---|---|
| (1) Scanner carry-over across chunk, event and page boundaries, for the raw text and the text with line breaks removed | Correct. The scanner keeps the last (longest needle − 1) bytes of both streams, and the text with line breaks removed is built from the already-stripped stream. I ran a fuzz: 4 needle forms × 40 random chunkings of 1–9 bytes, with `\n` and `\r\n` inserted, gave 0 misses in 160. A CR at the end of one page and an LF at the start of the next were also found. Stage lines show only names and counts. Error messages name only digests, an HTTP status and output keys. No value can leak through them. |
| (2) Gunzip streaming: backpressure, errors, `finished`, digest mismatch | Backpressure is correct: the `data` listener keeps the stream flowing, so `drain` fires. **Errors are not handled** (finding 1). **A gzip layer can be missed silently** (finding 2). A digest mismatch on a plain layer still ends in exit 2. No test covers a digest mismatch (part of finding 1). |
| (3) `logs filter-log-events --no-paginate` with `--next-token` / `nextToken`; 32 MB buffer | Correct. With `--no-paginate` the CLI returns the API's own `nextToken`. One page holds at most 10,000 events or 1 MB of messages, about 2–3 MB of JSON fields around them, and at most about 6 MB once JSON escaping is applied. The other calls are small: `get-log-events` (the CLI does not page it, one call of 1 MB at most), `list-stack-resources` (about 130 rows), `get-secret-value` (64 KB at most), and the IAM, ECS and ECR calls. 32 MB is enough. |
| (4) Memory test: meaningful, not flaky? | Meaningful for the bug that happened: holding every layer would put about 150 MB above the 16 MB limit. It forces garbage collection before each sample and has a wide margin, so it is not flaky. It is narrower than its name suggests (Nit 3). |
| (5) S4 and S5 rules, before and after | Unchanged in meaning. S5 still joins each stream's events in the order they arrive, now across pages as well. Two different streams are still never joined (a test covers this). The cap check and the FAIL wording are the same. S4 still checks Env and history against the secret values. The layer hits now come from the stream scan. A byte search finds exactly what the old string search found, because the text is valid UTF-8. |
| Done-when items | All present and passing: the 20-layer fake with its memory limit checked by the fake; the real key shapes (`AppAppSubnetsCDE9A69C`) and the bare form; 0, 2 and empty matches each exit 2 before any layer or log is read; values split across chunks and pages are found; one stage line per reading. |

## Findings

1. **Important. Gunzip stream errors are not handled, so a crash is reported as "a rule fails".** Bug class: unhandled stream error. `lib/secrets-proof.ts:99-103`. `gz` only gets an `error` listener while the code is inside `once(gz, "drain")` (line 101) or after `finished(gz)` (line 103). If the gzip data turns out to be bad partway through the download and `write()` had returned true, zlib emits `error` with no listener, which is an uncaught exception.
   * I reproduced it: a 750 KB gzip with bytes 20–60 overwritten, fed in 4 KB chunks, gives `Z_DATA_ERROR invalid literal/lengths set`. The process dies with **exit 1**, the code that means "a rule fails". It writes no evidence file and shows no "did not match its digest" line. With an `uncaughtException` handler in place, `scanLayer` instead never settles.
   * This is the case the digest check exists for: a download corrupted in transit, from the proxy or S3, should end as exit 2 naming the layer. Today it ends as an unexplained exit 1.
   * When the damage only shows at the gzip checksum (`finished` rejects), the message is the generic "a reading failed (Error)", not the layer's digest.
   * Fix:
     * Attach `gz.on("error", …)` when the stream is created, keep the error, and check it before each `write`.
     * Always finish hashing and compare the digest first. On a gunzip error, throw `ReadingFailed("ecr layer <digest> did not match its digest")` when the hash differs, or `ReadingFailed("ecr layer <digest> could not be unzipped")` when it matches. One way is to wrap the gunzip in `pipeline()` with an error sink.
     * Add the test the brief asked for: a fake layer whose bytes are corrupted gzip (digest mismatch) ends in exit 2 with "did not match its digest", and no uncaught error.

2. **Important. A gzip layer whose first chunk is 1 byte long is scanned still compressed, so it passes S4 without being checked.** Bug class: chunk-boundary assumption, a silent false pass. `lib/secrets-proof.ts:99`. The code decides whether a layer is gzip from `chunk[0]` and `chunk[1]` of the **first chunk only**. A web stream can deliver a first chunk of 1 byte, for example when the HTTP headers and the first body byte arrive in the same TLS record. Then `chunk[1]` is `undefined`, the layer is treated as plain bytes, and the compressed data is searched.
   * I reproduced it: the same gzip layer holding a value gives hits `[]` when split into chunks of `[1, 4096]` bytes, and `["S"]` when split into `[4096]`.
   * Before this PR the whole buffer was checked, so this PR introduced the bug.
   * Fix: decide gzip from the manifest's layer `mediaType` (`…tar.gzip` / `…tar+gzip`), or hold back bytes until two have arrived before deciding.
   * Add a test that a gzip layer delivered as `[1, …]`-byte chunks is still found. The `verdict` helper in the test file only uses 7-byte chunks, so a test of this case is missing.

3. **Nit. The memory test only samples between downloads, and its layers are not gzip.** Bug class: narrow test. `test/secrets-proof.test.ts:272,275`. Samples are taken in `onOpen`, after the previous layer has finished. So a change that held one whole 8 MB layer, or the gunzip output, until that layer ended would still stay under 16 MB. Fix: also sample once per chunk inside the fake's generator, and make some of the 20 layers gzip. That way the gunzip path's memory is checked too.

4. **Nit. The runbook contradicts itself on where the check runs.** Bug class: stale wording. `deploy/RUNBOOK-secrets.md:79` still says "On the Mac only". The new CloudShell paragraph (line 81) says to run it there, and the header comment in `bin/secrets-live-check.ts` says "on the founder's Mac". Fix: change both to "on the Mac or in AWS CloudShell, under the founder's own AWS session".

5. **Pre-existing. Zstandard-compressed layers (OCI `tar+zstd`) are scanned still compressed.** Bug class: format not decoded. `lib/secrets-proof.ts:99` recognises only the gzip magic bytes, as `gunzipSync` did before this PR. A zstd layer would pass S4 without being checked. For a later row: refuse, with exit 2, any layer media type the check cannot decompress.

## Questions (left-out work, P-582)
* The diff does not cover reading the log scan's memory against many streams. Each stream keeps two short tails, which is small, so this needs no row unless the Lead wants one.

**Verdict: Block** until findings 1 and 2 are fixed, each with a failing test first. In REVIEW.md §4 terms this is Changes: the open Important findings have clear fixes.

Reviewer: Changes 8baa3dd86e3a51f7f22ee9af6b06200181a693e6
