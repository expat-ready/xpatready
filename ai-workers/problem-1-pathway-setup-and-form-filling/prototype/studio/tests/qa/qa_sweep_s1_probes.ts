// Sweep S1 (qa, 15 Dec): API probes for Minor rows QA-131, QA-187, QA-188 on an isolated copy. Live AI off, US$0.
//   zsh studio/tools/isolated.sh qa_p 4471 start && tsx studio/tests/qa/qa_sweep_s1_probes.ts 4471 xr_studio_qa_p
import { request } from "node:http";
import { client, recorder } from "../runtime/api.ts";
const PORT = Number(process.argv[2]), DB = process.argv[3] ?? "";
if (!PORT || PORT === 4400 || !/^xr_studio_(?!demo)[a-z0-9_]+$/.test(DB)) { console.log("usage: <port> <db>"); process.exit(2); }
const { call } = client(PORT, DB); const { ok, summary } = recorder();
const raw = (method: string, path: string, body: string, actor: string) => new Promise<{ status: number; body: unknown }>((res, rej) => {
  const r = request({ host: "127.0.0.1", port: PORT, path: `/api${path}`, method, headers: { "content-type": "application/json", "x-actor": actor, "content-length": Buffer.byteLength(body) }, agent: false }, (x) => { let t = ""; x.on("data", (c) => (t += c)); x.on("end", () => { let j: unknown = t; try { j = JSON.parse(t); } catch { /* plain words */ } res({ status: x.statusCode ?? 0, body: j }); }); });
  r.on("error", rej); r.write(body); r.end(); });
const load = await call("POST", "/demo/load", { sample: "configured" }, "user-A");
ok("setup: configured checkpoint loads", load.status < 300, load.status);
// QA-131: non-JSON body to lines bulk preview
const nj = await raw("POST", "/lines/bulk/preview", "not json", "user-A");
ok("QA-131 a non-JSON body is answered in our words, not the validator's ('expected object, received undefined')", nj.status === 400 && !/expected object, received undefined/.test(JSON.stringify(nj.body)), nj);
// QA-187: empty body on POST /combinations as author
const e = await call("POST", "/combinations", {}, "user-A");
ok("QA-187 POST /combinations {} names the field in plain words, not 'Invalid input: expected string, received undefined'", e.status === 400 && !/Invalid input: expected/.test(String(e.body?.detail ?? "")), e);
const f = await call("POST", "/combinations", {}, "user-P");
ok("QA-187 a client sending {} is told it may not, before the payload is judged", f.status === 403 && !/duty/.test(String(f.body?.detail ?? "")), f);
// QA-188: releases as client, activity as officer
const rc = await call("GET", "/releases", undefined, "user-P");
ok("QA-188 a client gets 403 on GET /releases", rc.status === 403, { status: rc.status });
const ao = await call("GET", "/activity", undefined, "user-O");
const cfg = JSON.stringify(ao.body ?? "").match(/loaded the configured checkpoint|approved "/g)?.length ?? 0;
ok("QA-188 case staff's GET /activity shows no configuration events", ao.status === 200 && cfg === 0, { status: ao.status, configEvents: cfg });
process.exit(summary() ? 1 : 0);
