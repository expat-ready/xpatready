// qa close-by-evidence sweep B2 (R1.80, 14 Dec): one run re-checks several old Minors (QA-100 to QA-499) that have no
// check of their own, each line named by its finding. A PASS line means the finding no longer happens on this commit;
// a FAIL line is today's repro. Pure lines need no server; API lines need an isolated copy with the configured
// checkpoint (loaded here, after a reset, when the copy holds no Visitor visa). US$0, live AI off. Never the demo.
//   zsh studio/tools/isolated.sh qa_b2p 4473 start --ttl 60 AI_LIVE=off && trap 'zsh studio/tools/isolated.sh qa_b2p 4473 stop' EXIT && npx tsx studio/tests/qa/check_sweep_b2_probes.ts 4473 xr_studio_qa_b2p
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { client, recorder } from "../runtime/api.ts";
import { FORMAT_CHECKS } from "../../engine/field-format.ts";
import { countryName } from "../../engine/runtime/team.ts";

const PORT = Number(process.argv[2]), DB = process.argv[3] ?? "";
const { ok, summary } = recorder();
const AUTHOR = "user-A", OFFICER = "user-O", REP = "user-R", SOLO = "user-S", CLIENT = "user-P";

// ------------------------------------------------------------------ pure (no server)
// QA-290: the Sample firm record passes the product's own e-mail rule, and its office country reaches a case in the
// form's words ("Canada", B107's countryName), never "canada".
{
  const firms = JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "samples", "firms.json"), "utf8"));
  const list: any[] = Array.isArray(firms) ? firms : firms.firms ?? Object.values(firms); // eslint-disable-line @typescript-eslint/no-explicit-any -- sample file read loosely
  const emails: string[] = [], countries: string[] = [];
  const walk = (x: unknown) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) { if (k === "email" && typeof v === "string") emails.push(v); else if (k === "country" && typeof v === "string") countries.push(v); else walk(v); } };
  walk(list);
  const bad = emails.filter((e) => FORMAT_CHECKS.email.test(e) !== null);
  ok(`QA-290 (1): every Sample firm e-mail passes the product's e-mail rule (${emails.length} read; refused: ${bad.join(", ") || "none"})`, emails.length >= 3 && bad.length === 0, { emails });
  const shown = [...new Set(countries.map((c) => countryName(c)))];
  ok(`QA-290 (2): the office country reaches a case as the form prints it (${countries.join(", ")} → ${shown.join(", ")})`, countries.length > 0 && shown.every((c) => c === "Canada"), { countries, shown });
}

if (!PORT || PORT === 4400 || !/^xr_studio_(?!demo)[a-z0-9_]+$/.test(DB)) { console.log("pure lines only (no copy given: <port, never 4400> <xr_studio_name>)"); process.exit(summary() ? 1 : 0); }
const { call, sql } = client(PORT, DB);
let loaded: { status: number; body: any } | null = null; // eslint-disable-line @typescript-eslint/no-explicit-any -- read loosely
if (sql(`select count(*) from combination where combination_key='vv.single'`) === "0") {
  if (sql(`select count(*) from combination`) !== "0") await call("POST", "/demo/reset", { confirm: "RESET" }, AUTHOR);
  loaded = await call("POST", "/demo/load", { sample: "configured" }, AUTHOR);
  if (loaded.status >= 300) { ok("setup: the configured checkpoint loads", false, loaded); process.exit(summary() ? 1 : 0); }
}
const vv = sql(`select id from combination where combination_key='vv.single'`);
const sha = (await call("GET", "/session", undefined, AUTHOR)).body?.commit ?? "";

// QA-188: a client is refused /releases (tech lead's ruling on #720); case staff keep it; case staff read no
// configuration line in /activity.
{
  const asClient = await call("GET", "/releases", undefined, CLIENT);
  ok(`QA-188 (a): Client A is refused GET /releases (answers ${asClient.status})`, asClient.status === 403, { status: asClient.status, n: Array.isArray(asClient.body) ? asClient.body.length : undefined });
  const asOfficer = await call("GET", "/releases", undefined, OFFICER);
  ok(`QA-188 control: the case officer still reads GET /releases (answers ${asOfficer.status})`, asOfficer.status === 200);
  const feed = await call("GET", "/activity", undefined, OFFICER);
  const lines: any[] = Array.isArray(feed.body) ? feed.body : []; // eslint-disable-line @typescript-eslint/no-explicit-any -- feed read loosely
  const config = lines.filter((e) => !/^[0-9a-f]{8}/.test(String(e.caseId ?? "")) && /configur|library|release|checkpoint|field|form/i.test(`${e.entity} ${e.summary ?? e.action ?? ""}`));
  ok(`QA-188 (b): the case officer's /activity holds no configuration line (${config.length} of ${lines.length}; first: "${String(config[0]?.summary ?? config[0]?.action ?? config[0]?.entity ?? "").slice(0, 90)}")`, feed.status === 200 && config.length === 0, { status: feed.status, entities: [...new Set(config.map((e) => e.entity))].slice(0, 8) });
  // QA-273: the same door: another firm's staff (the solo firm) read the configuration lines, notes included.
  const solo = await call("GET", "/activity", undefined, SOLO);
  const soloLines: any[] = Array.isArray(solo.body) ? solo.body : []; // eslint-disable-line @typescript-eslint/no-explicit-any -- feed read loosely
  const lib = soloLines.filter((e) => /library/i.test(String(e.entity)));
  ok(`QA-273: the solo firm's representative reads no library line in /activity (${lib.length} of ${soloLines.length}; entities ${[...new Set(lib.map((e) => e.entity))].join(", ") || "none"})`, solo.status === 200 && lib.length === 0, { status: solo.status });
}

// QA-155: a checklist line the officer can see in "waiting" is requested, or refused in words that are true; never
// "No such checklist line." for a line on the officer's own list.
{
  const opened = await call("POST", "/runtime/cases", { combinationId: vv, reference: `B2P-${Date.now()}`, clientActor: CLIENT, principal: { displayName: "Client A" } }, REP);
  ok("setup: a Visitor visa case opens", opened.status < 300, opened.body);
  const list = await call("GET", `/runtime/cases/${opened.body?.id}/checklist`, undefined, OFFICER);
  const waiting: any[] = (list.body?.people ?? []).flatMap((p: any) => p.waiting ?? []); // eslint-disable-line @typescript-eslint/no-explicit-any -- read loosely
  const w = waiting.find((l) => l.id);
  if (!w) ok(`QA-155: the officer's list shows ${waiting.length} waiting line(s), none with an id to act on (status ${list.status})`, waiting.length === 0 || waiting.every((l) => !l.id), { n: waiting.length });
  else {
    const due = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
    const r = await call("POST", `/runtime/checklist-lines/${w.id}/request`, { due_on: due }, OFFICER);
    const words = String(r.body?.detail ?? r.body?.message ?? "");
    ok(`QA-155: requesting the waiting line "${w.name ?? w.label ?? w.id}" answers ${r.status} "${words.slice(0, 120)}", never "No such checklist line."`, !(r.status === 404 && /No such checklist line/.test(words)), { status: r.status, words });
  }
}

// QA-222: the checkpoint's row 10 lists each combination's problems in whole words: never a message cut in the
// middle of a word or a form number ("Map each one … on To review › F ·", "IMM 0008: ·", "· IM ·").
if (loaded) {
  const b = loaded.body ?? {}; const rows: any[] = Array.isArray(b.checkpoint) ? b.checkpoint : b.rows ?? b.checkpoint?.rows ?? []; // eslint-disable-line @typescript-eslint/no-explicit-any -- read loosely
  const ten = rows.find((r) => String(r.row) === "10");
  const why = String(ten?.why ?? "");
  const cut = why.split(" · ").filter((seg) => /(^|\s)(?:[A-Z]{1,2}|IMM \d{0,3}|IMM \d{4}:)$/.test(seg.trim()) || /›\s*[A-Z]?$/.test(seg.trim()));
  ok(`QA-222: row 10 names its problems in whole words (${why.length} characters; cut pieces: ${cut.map((c) => `"${c.slice(-30)}"`).join(", ") || "none"})`, !!ten && cut.length === 0, { shows: ten?.shows, why: why.slice(0, 600) });
} else console.log("QA-222: not read (the copy already held the checkpoint; run on a fresh copy)");

// QA-205: one file, one edition label: IMM 5475's file (and IRM 0002's, the row's second case) is labelled the same
// wherever an edition label is stored, and every edition file of the library carries one label.
{
  const tables = sql(`select table_name from information_schema.columns where column_name='edition_label' and table_schema='public'`).split("\n").filter(Boolean);
  for (const form of ["IMM 5475", "IRM 0002"]) {
    const labels = new Set<string>();
    for (const t of tables) for (const l of sql(`select distinct edition_label from "${t}" where edition_label ilike '${form}%'`).split("\n").filter(Boolean)) labels.add(l);
    ok(`QA-205: ${form} carries one edition label across ${tables.length} tables (reads ${[...labels].join(" | ") || "none"})`, labels.size === 1, [...labels]);
  }
  const multi = sql(`select official_file || ': ' || string_agg(distinct edition_label, ' | ') from form_edition where official_file is not null group by official_file having count(distinct edition_label) > 1`).split("\n").filter(Boolean);
  ok(`QA-205: no library file carries two edition labels (${multi.join("; ") || "none"})`, multi.length === 0, multi);
}

// QA-216 (last: it replaces the checkpoint with the six): after Reset to the six, no combination's finder line reads as a
// failed step inviting a paid run ("No saved AI answer for these exact pages yet") while its forms are attached.
{
  const six = await call("POST", "/demo/reset-to-six", { confirm: "RESET" }, AUTHOR);
  ok("setup: Reset to the six", six.status < 300, { status: six.status });
  const combos = sql(`select id || '|' || label from combination where retired_at is null order by label`).split("\n").filter(Boolean).map((l) => l.split("|"));
  const bad: string[] = [];
  for (const [id, label] of combos) {
    const latest = await call("GET", `/combinations/${id}/forms/find/latest`, undefined, AUTHOR);
    const attached = (latest.body?.forms ?? []).length;
    if (/No saved AI answer for these exact pages yet/.test(JSON.stringify(latest.body ?? {})) && attached > 0) bad.push(`${label} (${attached} forms; run ${latest.body?.run?.status})`);
  }
  ok(`QA-216: after Reset to the six no finder line is a failed step inviting a live run while forms are attached (${combos.length} combinations; failed: ${bad.join("; ") || "none"})`, combos.length > 0 && bad.length === 0, { bad });
}

console.log(`(run on the copy's commit ${sha || "unknown"})`);
process.exit(summary() ? 1 : 0);
