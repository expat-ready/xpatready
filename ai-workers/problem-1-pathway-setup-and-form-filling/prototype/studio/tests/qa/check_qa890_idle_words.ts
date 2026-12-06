// QA-890 (UX · Minor; qa capability R1.116, 6 Dec; PF-116 part 1's schema, PF-115's registry): an idle time not below the
// absolute time is refused with "The idle minutes are fewer than the absolute minutes." That reads as a fact, not as what
// to do, and it sits under the idle field while the person may have meant to change the absolute one. Expected: the words
// say the rule as an instruction ("must be fewer than", "Make … fewer than …"). Fails today; passes once the server's
// words (platform-settings/service.ts AUTO_LOGOUT refine) and the form's copy (auto-logout-contract.ts draftProblems) say so.
// Run from prototype/:
//   zsh studio/tools/isolated.sh qa890 4477 start --ttl 15 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qa890 4477 stop' EXIT && tsx studio/tests/qa/check_qa890_idle_words.ts 4477 xr_studio_qa890
import { client, recorder } from "../runtime/api.ts";
import { draftProblems } from "../../web/src/modules/system/auto-logout-contract.ts";

const [PORT, DB] = [Number(process.argv[2] ?? 4477), process.argv[3] ?? "xr_studio_qa890"];
if (PORT === 4400 || DB === "xr_studio_demo") { console.log("refused: never the demo"); process.exit(2); }
const { ok, summary } = recorder();
const { sql } = client(PORT, DB);
const api = async (t: string | null, path: string, method = "GET", body?: unknown) => {
  const r = await fetch(`http://localhost:${PORT}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) };
};
const OWNER = "owner.qa890@expatready.example.com", AUTO = "staff.auto_logout";
await api(null, "/session");
sql(`with s as (insert into plat_system_staff (id, email, display_name) values (gen_random_uuid(), '${OWNER}', 'Owner (Sample)') returning id) insert into plat_system_role_grant (id, staff_id, role_code) select gen_random_uuid(), id, 'platform-owner' from s returning staff_id`);
const t = (await api(null, "/system/session/local", "POST", { email: OWNER, secondStep: true })).body?.token as string;
const v = Number(sql(`select max(version) from plat_setting_version where key = '${AUTO}'`));
const r = await api(t, `/system/platform-settings/${AUTO}`, "PUT", { value: { idleMinutes: 120, absoluteMinutes: 60, mode: "ENFORCED" }, expectedVersion: v, reason: "qa: QA-890" });
const server = r.body?.fields?.["value.idleMinutes"] ?? "";
const form = draftProblems({ idle: "120", absolute: "60", mode: "ENFORCED", reason: "x" } as Parameters<typeof draftProblems>[0])?.idle ?? "";
const instruction = (w: string) => /must be (fewer|less|shorter)|make .* (fewer|less|shorter)|should be (fewer|less)/i.test(w);
ok("QA-890 setup: idle 120 with absolute 60 is refused (422 naming value.idleMinutes), nothing written", r.status === 422 && !!server, r.status);
ok("QA-890: the server's words say what to do (idle must be fewer than absolute), not a statement of fact", instruction(server), server);
ok("QA-890: the form's own words say the same", instruction(form), form);
process.exit(summary());
