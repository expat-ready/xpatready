// Bulk Minor lane D (founder's ask, 16 Dec): dates, times and counts shown to people. One section per qa row; each line
// fails on main 236fd5dd13 and passes with its fix. Pure and source-reading: no server, no browser, no model call.
//   tsx --tsconfig studio/web/tsconfig.json studio/tests/check_bulk_minor_d_dates.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { recorder } from "./runtime/api.ts";

const STUDIO = join(import.meta.dirname, "..");
const src = (p: string) => readFileSync(join(STUDIO, p), "utf8");
const { ok, summary } = recorder();

// ---------------------------------------------------------------- QA-922: Settings › Terms, "Accepted" in words, firm's zone
{
  const terms = await import("../web/src/modules/platform/terms/contract.ts") as Record<string, unknown>;
  const momentWords = terms.momentWords as ((iso: string, zone: string) => string) | undefined;
  const zoneWords = terms.zoneWords as ((zone: string) => string) | undefined;
  ok("QA-922 pass: an acceptance at 01:34 UTC on 9 Dec reads \"8 Dec 2026, 20:34\" in Toronto (the firm's evening, not the next day)",
    momentWords?.("2026-12-09T01:34:57Z", "America/Toronto") === "8 Dec 2026, 20:34", momentWords?.("2026-12-09T01:34:57Z", "America/Toronto"));
  ok("QA-922 pass: September is \"Sep\" and the zone is named once (\"Toronto time\", \"UTC\")",
    momentWords?.("2026-09-09T12:00:00Z", "UTC") === "9 Sep 2026, 12:00" && zoneWords?.("America/Toronto") === "Toronto time" && zoneWords?.("UTC") === "UTC");
  const page = src("web/src/modules/platform/terms/acceptances-page.tsx"), route = src("api/src/platform/terms/routes.ts");
  ok("QA-922 fail: the page never writes acceptedAt with a bare toLocaleString(), and the route answers the firm's zone",
    !/acceptedAt\)\.toLocale/.test(page) && /momentWords\(a\.acceptedAt, zone\)/.test(page) && /zoneFor\(s\.firmId, null\)/.test(route) && /zone: z\.string\(\)/.test(src("web/src/modules/platform/terms/contract.ts")));
}

process.exit(summary() ? 1 : 0);
