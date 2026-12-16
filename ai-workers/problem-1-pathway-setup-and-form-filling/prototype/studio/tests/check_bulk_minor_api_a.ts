// Bulk Minor lane A (api), 16 Dec (the founder's ask: bulk PRs so the open-bug count moves). One section per qa/BUGS.md
// row this PR fixes; each section fails on origin/main 4cb1d34531 and passes with its fix. The pure sections run first
// (stand-in database and files, no server); the API sections run on an isolated copy. Sample rows only, live AI off, US$0.
// The sign-in rows (QA-832, QA-840) are in tests/check_pf4bs_sign_in.ts, beside the door's own checks.
// Run from prototype/:
//   zsh studio/tools/isolated.sh bma 4481 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && tsx --tsconfig studio/api/tsconfig.json studio/tests/check_bulk_minor_api_a.ts 4481 xr_studio_bma
import "reflect-metadata";
import { client, recorder } from "./runtime/api.ts";
import { Retainers } from "../api/src/front-office/retainers/service.ts";
import { refusals as catalogueRefusals } from "../api/src/platform/messages/platform-templates/catalogue.ts";
import { DraftBody } from "../api/src/platform/messages/platform-templates/service.ts";
import { KINDS } from "../api/src/platform/messages/templates/registry.ts";
import { PublishBody, TemplatesService } from "../api/src/platform/messages/templates/templates.ts";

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

// ------------------------------------------------------------------------------------------------ QA-759 (pure)
// The message limit counts characters a person counts: 9,999 letters and one emoji (two UTF-16 units) is 10,000.
{
  const atLimit = `${"a".repeat(9_999)}\u{1F341}`, over = `${"a".repeat(10_000)}\u{1F341}`;
  const entry = { kind: "AUTOMATIC", fields: {}, mustKeep: [] };
  const sys = (b: string) => catalogueRefusals(entry, "EMAIL", "en", "A subject", b, true).filter((r) => r.field === "body");
  ok("QA-759 pass (system catalogue): 9,999 letters + one emoji publishes (no body refusal)", sys(atLimit).length === 0, sys(atLimit));
  ok("QA-759 fail (system catalogue): 10,000 letters + one emoji is refused on the body, naming 10001 characters", sys(over).length === 1 && /10001 characters; at most 10000/.test(sys(over)[0].reason), sys(over));
  const draft = (b: string) => DraftBody.safeParse({ channel: "EMAIL", language: "en", subject: "s", body: b });
  const dAt = draft(atLimit), dOver = draft(over);
  ok("QA-759 pass (system draft): the draft takes 9,999 letters + one emoji", dAt.success, dAt.success ? "ok" : dAt.error.issues);
  ok("QA-759 fail (system draft): 10,000 letters + one emoji is refused on body", !dOver.success && dOver.error.issues.some((i) => i.path[0] === "body"), dOver.success ? "accepted" : dOver.error.issues.map((i) => i.path));
  const firm = (b: string) => (Object.create(TemplatesService.prototype) as { refusals: (k: unknown, s: string, b: string) => Record<string, string> }).refusals(KINDS[0], "Following up", b);
  const pAt = PublishBody.safeParse({ subject: "s", body: atLimit, baseVersion: 0 });
  ok("QA-759 pass (firm template): 9,999 letters + one emoji passes the publish body and its refusals", pAt.success && !firm(atLimit).body, { parse: pAt.success, refusal: firm(atLimit).body });
  ok("QA-759 fail (firm template): 10,001 letters is still refused on its field, naming the limit", /10001 characters; at most 10000/.test(firm("a".repeat(10_001)).body ?? ""), firm("a".repeat(10_001)).body);
}

const failed = summary();
console.log(`${failed ? "FAIL" : "PASS"}  bulk Minor lane A: ${failed} failed`);
process.exit(failed ? 1 : 0);
