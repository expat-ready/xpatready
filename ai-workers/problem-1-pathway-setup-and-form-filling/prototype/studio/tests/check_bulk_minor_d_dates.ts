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

// ---------------------------------------------------------------- QA-1365: Team › Last sign-in in words, firm's zone
{
  const staff = await import("../web/src/modules/platform/staff/contract.ts") as Record<string, unknown>;
  const whenWords = staff.whenWords as ((iso: string | null, zone: string) => string) | undefined;
  ok("QA-1365 pass: a sign-in at 11:54 UTC on 16 Dec reads \"16 Dec 2026, 06:54\" in Toronto; none reads \"Never\"",
    whenWords?.("2026-12-16T11:54:40Z", "America/Toronto") === "16 Dec 2026, 06:54" && whenWords?.(null, "UTC") === "Never" && (staff.zoneWords as (z: string) => string)?.("Etc/UTC") === "UTC", whenWords?.("2026-12-16T11:54:40Z", "America/Toronto"));
  const page = src("web/src/modules/platform/staff/team-page.tsx"), route = src("api/src/platform/staff-read/routes.ts");
  ok("QA-1365 fail: Team and its invitation panel never write a date with toLocaleString(); the staff list answers the firm's zone and the page names it",
    !/toLocaleString\(/.test(page) && !/toLocaleString\(/.test(src("web/src/modules/platform/staff/person-panel.tsx")) && /data-team-zone/.test(page) && /zone=\{zone\}/.test(page) && /zoneFor\(s\.firmId, null\)/.test(route) && /zone: z\.string\(\)/.test(src("web/src/modules/platform/staff/contract.ts")));
}

// ---------------------------------------------------------------- QA-873: a banner cancelled before its start, in History
{
  const banner = await import("../web/src/modules/system/banner-contract.ts") as Record<string, unknown>;
  const never = banner.cancelledBeforeStart as ((b: { startAt: string; endedAt: string | null }) => boolean) | undefined;
  ok("QA-873 pass: a scheduled banner ended before its start reads as cancelled before it started",
    never?.({ startAt: "2026-12-09T10:16:00Z", endedAt: "2026-12-05T16:16:00Z" }) === true);
  ok("QA-873 fail: a banner ended after it started, or that ran to its end, is not called cancelled",
    never?.({ startAt: "2026-12-05T10:00:00Z", endedAt: "2026-12-05T16:16:00Z" }) === false && never?.({ startAt: "2026-12-05T10:00:00Z", endedAt: null }) === false
    && never?.({ startAt: "2026-12-05T10:00:00Z", endedAt: "2026-12-05T10:00:00Z" }) === false);
  const page = src("web/src/modules/system/banner-page.tsx");
  ok("QA-873: History writes \"Cancelled before it started\" and \"Was to start\" for such a row, not its collapsed window",
    /Cancelled before it started: firms never saw it\./.test(page) && /Was to start \{momentWords\(b\.startAt\)\}/.test(page) && /cancelledBeforeStart\(b\)/.test(page));
}

// ---------------------------------------------------------------- QA-1310 (Home's caption part): one zone caption on Home
{
  const home = await import("../web/src/modules/platform/home/contract.ts") as Record<string, unknown>;
  const tasks = await import("../web/src/modules/platform/tasks/contract.ts") as Record<string, unknown>;
  const h = home.zoneName as (z: string) => string, t = tasks.zoneName as (z: string) => string;
  ok("QA-1310 pass: Home's Needs you and Today cards name the zone as its Tasks card does (\"Toronto time\")", h("America/Toronto") === "Toronto time", h("America/Toronto"));
  ok("QA-1310 fail: never \"America/Toronto\" beside \"Toronto time\" on one page, for any zone", ["America/Toronto", "Asia/Kolkata", "America/St_Johns", "UTC"].every((z) => h(z) === t(z)), ["America/St_Johns", "UTC"].map(h));
}

// ---------------------------------------------------------------- QA-1251: an open-cases import counts cases, not people
{
  const imp = await import("../web/src/modules/platform/import/contract.ts") as Record<string, unknown>;
  const words = imp.importWords as (b: { target: string; totals: Record<string, number> }) => string;
  const note = imp.mergeNoteOf as ((b: { target: string }) => string | null) | undefined;
  const t = (CREATE: number, MERGE = 0) => ({ CREATE, MERGE, SKIP: 0, ERROR: 0 });
  ok("QA-1251 pass: an open-cases Preview reads \"Import 1 case\" and \"Import 0 cases\"", words({ target: "case", totals: t(1) }) === "Import 1 case" && words({ target: "case", totals: t(0) }) === "Import 0 cases", words({ target: "case", totals: t(1) }));
  ok("QA-1251 pass: the People target still reads \"Import 1 person\" / \"Import 3 people\" with its merge note", words({ target: "person", totals: t(1) }) === "Import 1 person" && words({ target: "person", totals: t(2, 1) }) === "Import 3 people" && /Merge fills only empty fields/.test(note?.({ target: "person" }) ?? ""));
  ok("QA-1251 fail: an open-cases Preview shows no people merge note (a case row never merges)", note !== undefined && note({ target: "case" }) === null && /mergeNoteOf\(b\)/.test(src("web/src/modules/platform/import/import-flow.tsx")));
}

// ---------------------------------------------------------------- QA-841 and QA-1280: two checks that depend on the clock or zone files
{
  const tk4 = src("tests/check_tk4_task_hosts.ts");
  ok("QA-841: TK7 takes 22023 (no \"localtime\" in the server's zone files) as a refusal of the localtime row, and only that row",
    /k === "localtime" && x === "22023"/.test(tk4) && !/every\(\(x\) => x === "23514"\), loose\)/.test(tk4));
  const nt1 = src("tests/check_csnt1_timeline.ts"), lastPlanted = Math.max(...[...nt1.matchAll(/at: tA\((-?[\d_]+)\)/g)].map((m) => Number(m[1].replace(/_/g, ""))));
  const next = /nextDay = new Date\(Date\.parse\(`\$\{(\w+)\}T00:00:00Z`\)/.exec(nt1)?.[1], from = new RegExp(`${next} = tA\\((-?[\\d_]+)\\)`).exec(nt1);
  ok("QA-1280: DW14's \"later\" day starts after the latest planted line (+60 s), so a run at 23:59 UTC still finds none",
    next !== "day" && !!from && Number(from[1].replace(/_/g, "")) >= lastPlanted, { next, from: from?.[1], lastPlanted });
}

process.exit(summary() ? 1 : 0);
