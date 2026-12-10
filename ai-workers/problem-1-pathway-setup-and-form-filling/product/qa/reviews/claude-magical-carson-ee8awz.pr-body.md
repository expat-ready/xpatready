Item: none (records). Shaping session **S2** of compressed plan v2 (P-991; plan #6238, on main). Scope: Must · Investor demo & team-code comparison (17) + Production deploy & outside accounts (19).

**Batch 1 of 3**: 8 demo rows (W1 visible: the demo), shaped into BACKLOG.md as a new Ready table, "Shaped by S2 … batch 1", just before "## Next". They sit ahead of the old IR and PL tables, so `task-spec.py` and `focus-check.py` read the shaped row first.

| Row | CR | Area | Size | Sits under | What is left |
|---|---|---|---|---|---|
| IR-2 | CR-812 | runtime | S | R1.80 Demo cut ✓ | one check proves IR-2a/b/c/d together after PL-2's reset (waits on IR-2b) |
| IR-4 | CR-814 | screens | S | R1.80 Demo cut ✓ | merged #5618; two round-2 Minors (R2-m1, R2-m2) still on main at `firm-ready.ts:55` and `firm-ready.tsx:39` |
| IR-7 | CR-817 | screens + runtime | M | R1.80 Demo cut ✓ | part A merged #5736; part B (`/link` brand, `GET /api/link/brand`) as concept r2; both waits (#5534, IR-1) are over |
| IR-2c | CR-823 | runtime (proof) | S/0 | R1.80 Demo cut ✓ | merged #5608; closes through IR-2's check |
| IR-2d | CR-824 | runtime (proof) | S/0 | R1.80 Demo cut ✓ | merged #5638; closes through IR-2's check |
| IR-13 | CR-827 | screens | S | **not on the list** | merged #5628; footer into `Frame` as `contentinfo` (Lead 46's follow-up, never made a row), F3 and F8 |
| PL-6 | CR-830 | evidence | S | R1.80 Demo cut ✓ | fallback capture and live-demo how-to; the voiced video is DEMO-RECORD (founder step) |
| PL-14 | CR-831 | screens + runtime | M | **not on the list** | the strip is built from the release read that IR-14 adds (waits on IR-14) |

**Checks run on this head** (scratch, not the main copy):
* `tools/check-docs.sh` exit 0 ("docs OK").
* `task-spec.py` exits 0 for IR-2, IR-7 and PL-14.
* `focus-check.py`: `/next runtime Row IR-2` passes; `/next screens Row IR-13` is refused, as expected.
* `records-keep-facts.py` exit 0.
* `records-only.sh` says yes.

## Questions for the tech lead
1. **IR-13 and PL-14 are not on the focus list.** The post-110 plan puts them after the demo (W2). Recommendation: add both under an R1.80 line once the demo cut is safe (Sat 12 Dec 20:00 IST). Until then, they stay Ready but unstarted.
2. **IR-2c and IR-2d are merged (#5608, #5638).** The register says "Not shaped" only because no proof row existed. Recommendation: no lane takes them alone. They close through IR-2's check, and the register marks them Built → Prove.
3. **PL-6 against DEMO-RECORD.** The founder records the voiced video (CR-839), so PL-6 keeps only the fallback capture and the how-to page. The interactive leave-behind is a hosted tool, so it needs the STANDARDS §1 gate. Recommendation: make it a separate row after the demo, not Must.
4. **PL-14 "capabilities proven" number.** qa's statuses are pinned in a test (IR-8), not read. Recommendation: leave that number out until IR8-PIN-CHECK lands (batch 2); release-derived numbers only.

## Founder steps in my scope (not shaped; for the Lead)
* DEMO-RECORD (CR-839)
* TRK-8D-73 (CR-718)
* PROD-1 to PROD-10 (CR-722 to CR-731)
* A602 (CR-733)
* P-959 (CR-735)

## Next batches (same branch, after this one merges)
* **Batch 2:** IR8-PIN-CHECK and TRUST-N1 (one need, two ids), A395, DEMO-DATE, DEMO-SCRIPT, DEMO-REHEARSAL, CMP-DATA, CMP-REPORT.
* **Batch 3:** D6-54, DD-3, DD-5, PF-4pcog, D6-nit, PROD-0.

Not labelled: the current Lead reads and labels each batch.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqinQNRQAFEmbqxySZ
