Title: records: SEC-2 — ZAP baseline of staging filed and triaged (0 High, 2 Medium → SEC-2a, SEC-2b)

**What and why.** SEC-2 (DD-1, CR-741; P-999 security pack, due Mon 14 Dec). This is the follow-up records PR after the workflow PR #6460 merged (03fab6735). The first scan ran by hand on main: run 48917211551, 12 Dec 02:07 UTC, both jobs green. No deploy was open, and no "deploy during scan" warning fired.
* **Result:** 37 URLs. FAIL 0, WARN 11, PASS 57. By risk: High 0, Medium 2, Low 5, Info 4.
* **New:** `design/data-room-2026-12/zap-baseline-2026-12-12.md`, which holds the run, the result table and a triage for every alert.
* **Data-room README:** a new item 15.
* **BACKLOG rows SEC-2a and SEC-2b:** one per Medium. Missing CSP is rule 10038; missing anti-clickjacking is rule 10020. Both are fixed by the open row DD-1a (helmet: CSP with per-route `frame-ancestors`, HSTS, nosniff, no X-Powered-By). Each new row is the staging re-scan that proves the fix. No duplicate code row.

**Plan.** Records only: four .md files under `product/`, this body file included.

**Checks and results:**
* **Alert list:** read from the scan job's log (job 150447140206), because this lane's network cannot reach GitHub's artifact store.
* **Risks:** read from each rule's source in zaproxy/zap-extensions at 035a75e2 (`setRisk` per rule). Two rules depend on the page: 10020 is Medium when no CSP `frame-ancestors` is present (with one, there is no alert at the default threshold), and 10038 is Medium when the header is missing.
* **Full reports:** in the run's artifact `zap-baseline-48917211551-1`. The run page's job summary prints the risks from the JSON report.

**Before and after:** nothing visible.

**On the demo:** nothing.

**Cost:** US$0.

**Risk:** low. Records only.

**How to revert:** revert this PR.

**Questions** (each with my recommendation):
* Question for the tech lead: should SEC-2a and SEC-2b be folded into DD-1a's Done when instead of standing as rows? Recommendation: keep them as rows. The workflow row asked for one row per High/Medium, and they are re-scan proofs on staging, which DD-1a's local header check does not cover.
* An authenticated or active ZAP scan is not in scope. It would be a new row and gate note, if wanted.

**Done when:** SEC-2's Done when holds: the ZAP report is attached to the run and summarised in `design/data-room-2026-12/`, and every High is fixed or has a row. There are no Highs, and each Medium has a row.

Duplicate check: `grep -n -i -E "helmet|CSP|frame-ancestors|clickjack" BACKLOG.md` finds DD-1 and DD-1a (the code fix, open). No row re-scans staging, so SEC-2a and SEC-2b are new.
