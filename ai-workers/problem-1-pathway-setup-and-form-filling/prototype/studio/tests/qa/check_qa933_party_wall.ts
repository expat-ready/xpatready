// QA-933 (R1.3 clause 1, written by the qa lane 8 Dec): `party` is the last case-side table with a `firm_id` column and no forced wall (`case_client_counter`, keyed by `firm_key`, is also unwalled: a named exception on check_pf12_walls' allow file)
// after CS-W4 part 3b (#5865). It fails today and passes when party is walled (check_csw4_walls NEXT, after BACKLOG CS-W3-r1).
// Two firms each get one bare party row (no profile, no case link). As the app role with firm B set:
//   read  firm A's party row -> expected 0 rows (today 1)
//   delete firm A's party row -> expected 0 rows deleted (today 1; rolled back, nothing changes)
//   control: firm B's own party row reads 1.
// Isolated copy only, never :4400. Run from prototype/:
//   zsh studio/tools/isolated.sh qa933 4475 start --ttl 20 AI_LIVE=off && trap 'zsh studio/tools/isolated.sh qa933 4475 stop' EXIT && studio/node_modules/.bin/tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa933_party_wall.ts qa933 4475
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

const NAME = process.argv[2] ?? "qa933", PORT = process.argv[3] ?? "4475";
if (PORT === "4400") { console.error("refused: never the shared demo (:4400)"); process.exit(2); }
const DB = `xr_studio_${NAME}`;
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin", "/usr/local/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const sql = (q: string) => execFileSync(join(BIN, "psql"), ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio", "-d", DB, "-XAtq", "-v", "ON_ERROR_STOP=1", "-c", q], { encoding: "utf8" }).trim();
let fails = 0, passes = 0;
const ok = (label: string, cond: boolean, detail?: unknown) => {
  if (cond) passes++; else fails++;
  console.log(`${cond ? "PASS" : "FAIL"}  ${label}${cond ? "" : `  ${JSON.stringify(detail)}`}`);
};

const [fa, fb] = sql("select id from platform_firm order by created_at limit 2").split("\n");
const ws = sql("select id from workspace order by created_at limit 1");
if (!fa || !fb || !ws) { console.error("set-up: need two firms and a workspace on the copy"); process.exit(2); }
const pa = sql(`insert into party (id, workspace_id, kind, firm_id) values (gen_random_uuid(), '${ws}', 'PERSON', '${fa}') returning id`);
const pb = sql(`insert into party (id, workspace_id, kind, firm_id) values (gen_random_uuid(), '${ws}', 'PERSON', '${fb}') returning id`);
const asB = (q: string) => sql(`begin; set local role xr_app; select set_config('app.firm_id', '${fb}', true) is not null; ${q}; rollback;`).split("\n").filter((l) => l !== "t" && l !== "");

const forced = sql("select relforcerowsecurity from pg_class where relname = 'party'");
console.log(`INFO  party: row-level security forced = ${forced}`);
ok("C1.3: as the app role with firm B set, firm B's own party row reads (control)", asB(`select count(*) from party where id = '${pb}'`)[0] === "1");
const read = asB(`select count(*) from party where id = '${pa}'`)[0];
ok("C1.3: as the app role with firm B set, firm A's party row reads nothing (QA-933)", read === "0", { read });
const del = asB(`with d as (delete from party where id = '${pa}' returning 1) select count(*) from d`)[0];
ok("C1.3: as the app role with firm B set, deleting firm A's party row deletes nothing (QA-933; rolled back)", del === "0", { deleted: del });
ok("set-up: firm A's party row is still there after the rolled-back delete", sql(`select count(*) from party where id = '${pa}'`) === "1");
sql(`delete from party where id in ('${pa}', '${pb}')`);
console.log(`${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
