import { defineBypassUse } from "../../firm-scope.ts";

/** PF-F3 part 1 (R1.66): the minute's sweep lists which firms have files waiting for a scan (plat_file in SCANNING, the
 *  firm ids only), writes each such firm's platform.bypass line, then queues each file's scan as that firm's own job. */
export const SCAN_SWEEP_USE = defineBypassUse("job:platform.files.scan_sweep", { why: "the scan sweep lists the firms with files waiting for a virus scan (firm ids only), then queues each file's scan as its own firm (PF-F3, SA-8-36)", routes: [], outside: true, audit: "per-firm" });
