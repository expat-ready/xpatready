# Review round 4: PR #6158 (CS-W4 part party), diff af093f357d..6ead16417c

Scope: tests/check_aud1a_insert_only.ts only (DW3 "the reset adds only its own platform.bypass lines").

## Checks
1. Strictness. The added lines are grouped as `action/use/firmId` (check_aud1a_insert_only.ts:212). The new code splits them into those with a firm (`firmed`) and those without (`firmLess`). `firmed` keeps the old rule unchanged: there must be exactly `sampleFirms` keys, each matching `^platform\.bypass\/platform\.demo\.reset\/<uuid>$`, each with count 2. `firmLess` must have length 1, its key must be exactly `platform.bypass/platform.demo.reset/`, and its count must be "1". Any other firm-less line adds a second key or raises the count to 2, and the check fails. A firm-less line of any other action (`reset//`, for example) is a different key, so it fails too. Nothing slips through.
2. noFirmStep SQL (line 217). It reads `workspace_id = P_WS`, `action = 'platform.bypass'`, `firmId` empty, and ids not in `platIds`. These are the same workspace and the same pre-existing-ids filter that `platAdded` uses, and the same firm-empty test (`coalesce(detail->>'firmId','')`) that makes the key end in "/". So it reads exactly the one line that `firmLess` counted. Its result must equal `demo.reset.no-firm-people`.
3. Nothing weakened. The earlier conjuncts are all still there (`sampleFirms > 0`, the per-firm count, the regex, count 2). The DW3 checks before and after it (platform lines kept by id, the new demo workspace has only `reset:FIRM_STAFF`) are untouched. The failure output now shows both `platAdded` and `noFirmStep`.
4. Is the line in P_WS? Yes. `touchPlatform` (api/src/platform/firm-scope.ts:361-385) writes it, not as our staff (the actor is `user-A`, firm staff), through `platformAuditWorkspaceId(tx)`. That function (api/src/platform/audit/audit-event.ts:29) looks up the workspace keyed `platform-audit`, and the test upserts P_WS with that key (test:192). The detail is `{use, method, correlationId, step, key}` and has no firmId, so the key ends in "/". CI's own failure output on af093f357d shows `platform.bypass/platform.demo.reset/=1` in exactly that grouping. Re-run here: `COPY_PREFIX=rvw4 run-suites.sh --only check_aud1a_insert_only.ts` at 6ead16417c gives PASS, 42 passed, 0 failed, 54 s.
5. Other tests. I grepped 'platform.demo.reset' in tests/ and found:
   - check_pf12b_bypass_audit.ts:291. It expects `"platform.demo.reset": 6`, but it reaches the reset through `asBypass(...)`/`seedSampleFirms`/demo-reset.ts directly, never `DemoService.wipe()`. Its only `POST /api/demo/reset` (line 148) is a route probe, so it does not count the new line.
   - check_aud3c_platform_line.ts:158 counts only its own `touchPlatform(..., "aud3c.outside")` delta.
   - check_bypass_uses.ts lists the use names only.
   - Suites that call `/demo/reset` and read platform.bypass or platform-audit: check_csw3_firm_scope.ts counts lines per use with `firmId = <firm>`, so a firm-less line is excluded. check_aud1c_chain.ts CH8 checks that chains are intact and keys are kept, not exact counts, and the new line goes on the 'platform' chain through the adapter. None of them counts the reset's firm-less line exactly.

## Findings
- Nit, check_aud1a_insert_only.ts:217-220: noFirmStep checks the step but not `detail->>'key'`, which touchPlatform sets to the demo workspace id. Adding `detail->>'key' = '${demoWs}'` (the old demo workspace, wiped) would also pin the line to this reset's workspace. This is optional: with the exact count of 1 and the scoping by pre-existing id, no other line can match.
- Pre-existing: none new.

No Important findings.

Verdict: Approve 6ead16417c2fe7a2d22b00baccb69a7166e0c95d

## Builder's note
The optional Nit (also bind the line to the demo workspace key) is left as it is, so the approved head does not move again.
