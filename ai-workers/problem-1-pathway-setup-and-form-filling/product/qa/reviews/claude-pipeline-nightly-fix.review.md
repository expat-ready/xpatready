# Review: nightly plan step names an R1 row's journey (P-303, Opus, independent context)

Branch `claude/pipeline-nightly-fix`, code commit `8f949e70b2ee39a4b668cdb9b2b9a57d840ea2d2` (base origin/main `0946a936e`). Round 1, full review of `git diff origin/main..8f949e70 -- .github/workflows/nightly.yml`. Later commits on the branch add only records (this file, the PR body).

**0 Important, 2 Nit, 2 Pre-existing**

## What I checked
* Old and new run scripts extracted with python3 yaml, run under `bash -e` with temporary `GITHUB_OUTPUT`/`GITHUB_STEP_SUMMARY`: empty, `" "`, `C11.10 C5.4`, `C5.4,C11.10;C5.4` give the same `caps=` line, summary and exit 0 in both.
* `C11.10,R1.4` exits 1 with a `::error` and a summary line naming `j_4`; `R1.5` names `j_5`; `foo`, `R1.0` exit 1 with the old message.
* `[[ … ]] && continue` does not stop the script under `-e`; `BASH_REMATCH[1]` is read right after its match; `[ "$bad" = 0 ] || exit 1` correct.
* No injection: `CAPS` arrives only via `env:`; `R1.5$(id)` is not run.
* PR body claims: walks.yml `journeys` accepts `j_5` (walk-plan.mjs splits on whitespace); `j_4.ts`, `j_5.ts` exist; `gate-b.mjs:498` keys packs `C<n.n>`; the dry-check table matches.

## Findings
* **Nit** nightly.yml:76 — the R1.n → j_n hint does not check the journey exists (`R1.999` suggests `j_999`, which walks.yml refuses). Cosmetic.
* **Nit** nightly.yml:78 — `$c` goes into a `::error` command unescaped; `%0A` shows as a newline inside the annotation. Cannot start a new command (xargs splits on whitespace; only writers dispatch). The old echo had the same exposure.
* **Pre-existing** nightly.yml:70 — `xargs … 2>/dev/null` hides quote errors: an unmatched quote leaves `caps` empty, so a named re-test silently becomes the full set (exit 0).
* **Pre-existing** nightly.yml:73 — unquoted `for c in $caps` expands `*`; it still fails, with ~13 error lines.

Verdict: Approve
