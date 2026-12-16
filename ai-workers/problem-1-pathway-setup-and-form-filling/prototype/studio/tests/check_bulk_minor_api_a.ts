// Bulk Minor lane A (api), 16 Dec (the founder's ask: bulk PRs so the open-bug count moves). One section per qa/BUGS.md
// row this PR fixes; each section fails on origin/main 4cb1d34531 and passes with its fix. The pure sections run first
// (stand-in database and files, no server); the API sections run on an isolated copy. Sample rows only, live AI off, US$0.
// The sign-in rows (QA-832, QA-840) are in tests/check_pf4bs_sign_in.ts, beside the door's own checks.
// Run from prototype/:
//   zsh studio/tools/isolated.sh bma 4481 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && tsx --tsconfig studio/api/tsconfig.json studio/tests/check_bulk_minor_api_a.ts 4481 xr_studio_bma
import "reflect-metadata";
import { client, recorder } from "./runtime/api.ts";
import { Retainers } from "../api/src/front-office/retainers/service.ts";

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4481), process.argv[3] ?? "xr_studio_bma"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const { ok, summary } = recorder();
const { call, sql } = client(PORT, DBNAME);
void call; void sql;

// ------------------------------------------------------------------------------------------------ QA-541 (pure)
// The retainer's merge value client.phone: a number still marked "Fix number" (phone_readable false) is left out.
{
  const fakeDb = {
    platformFirm: { findUniqueOrThrow: async () => ({ operatingName: "Sample Firm" }) },
    platformStaff: { findFirst: async () => null },
  };
  const r = Object.assign(Object.create(Retainers.prototype), { db: fakeDb, clock: { now: () => new Date("2026-12-16T10:00:00Z").getTime() } }) as Retainers;
  const merge = (phone: string | null, phoneReadable: boolean) => (r as unknown as { mergeValues: (...a: unknown[]) => Promise<Record<string, unknown>> }).mergeValues(
    "00000000-0000-4000-8000-000000000001", { id: "p1", type: "INDIVIDUAL", subjectPerson: { id: "s1", givenNames: "Client", familyName: "A", email: "a@example.com", phone, phoneReadable }, subjectCompany: null },
    null, "rep", 1, []);
  const bad = await merge("12", false), good = await merge("+1 416 555 0100", true);
  ok("QA-541 fail: an unreadable phone (\"Fix number\") is not merged into the agreement (client.phone null)", bad["client.phone"] === null, bad["client.phone"]);
  ok("QA-541 pass: a readable phone is merged as kept", good["client.phone"] === "+1 416 555 0100", good["client.phone"]);
}

const failed = summary();
console.log(`${failed ? "FAIL" : "PASS"}  bulk Minor lane A: ${failed} failed`);
process.exit(failed ? 1 : 0);
