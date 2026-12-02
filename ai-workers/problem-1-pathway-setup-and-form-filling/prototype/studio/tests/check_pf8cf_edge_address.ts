// PF-8cf part 2 (R1.1; founder A556, A565): the app behind CloudFront. (1) With PLATFORM_EDGE=cloudfront the sign-in
// address is the second-to-last X-Forwarded-For hop (CloudFront appends the person, the load balancer appends the edge);
// without it the last hop, as before; a forged earlier hop is never read. (2) PF-24's loader takes PLATFORM_EDGE as none
// or cloudfront only (unset: none). (3) The web app's files: a real /assets/ file is immutable for a year, a missing one
// a 404 that nobody caches (never the page), the page itself no-cache. Each line has a passing and a failing case.
// (1) and (2) are pure; (3) reads a running copy of the studio. No model call (US$0).
//   zsh studio/tools/isolated.sh pf8cf 4561 start && tsx studio/tests/check_pf8cf_edge_address.ts 4561
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { ConfigRefused, loadPlatformConfig } from "../api/src/platform/config/settings.ts";
import { signInAddressOf } from "../api/src/platform/identity/session/routes.ts";
import { limitKeyOf } from "../api/src/platform/identity/session/sign-in.ts";

const PORT = Number(process.argv[2] ?? 4561), BASE = `http://127.0.0.1:${PORT}`;
const STUDIO = join(import.meta.dirname, "..");
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail)}` : ""}`); };
const rq = (xff: string | undefined, ip = "10.0.1.5") => ({ headers: xff === undefined ? {} : { "x-forwarded-for": xff }, ip, socket: { remoteAddress: ip } });

// ---- (1) the sign-in address
const viewer = "203.0.113.9", edgeHop = "198.51.100.7";
ok("PF-8cf edge: X-Forwarded-For 'viewer, edge' gives the viewer", signInAddressOf(rq(`${viewer}, ${edgeHop}`), "cloudfront") === viewer);
ok("PF-8cf edge: a forged earlier hop ('6.6.6.6, viewer, edge') still gives the viewer", signInAddressOf(rq(`6.6.6.6, ${viewer}, ${edgeHop}`), "cloudfront") === viewer);
ok("PF-8cf edge fail: without the setting the edge (last hop) would be taken, so every sign-in through one edge would share it", signInAddressOf(rq(`${viewer}, ${edgeHop}`), "none") === edgeHop);
ok("PF-8cf none: the last hop is kept, as before this row", signInAddressOf(rq(`6.6.6.6, ${viewer}`), "none") === viewer);
ok("PF-8cf none fail: a forged first hop is not taken", signInAddressOf(rq(`6.6.6.6, ${viewer}`), "none") !== "6.6.6.6");
ok("PF-8cf edge: a single hop (no CloudFront hop) falls back to the socket's address, never the forged value", signInAddressOf(rq("6.6.6.6"), "cloudfront") === "10.0.1.5");
ok("PF-8cf edge: the header as a list of values reads the same", signInAddressOf({ headers: { "x-forwarded-for": [`6.6.6.6, ${viewer}`, edgeHop] }, ip: "10.0.1.5" }, "cloudfront") === viewer);
ok("PF-8cf: no header at all gives the socket's address", signInAddressOf(rq(undefined), "cloudfront") === "10.0.1.5" && signInAddressOf(rq(undefined), "none") === "10.0.1.5");

// ---- (1b) break M1: the per-address limits count an IPv6 /64 as one address (CloudFront brings IPv6 to the app)
ok("PF-8cf limit key: two addresses in one IPv6 /64 share one counter", limitKeyOf("2001:db8::1") === limitKeyOf("2001:db8::2") && limitKeyOf("2001:db8::1") === "2001:db8:0:0::/64");
ok("PF-8cf limit key: a long form and its short form share one counter", limitKeyOf("2001:0db8:0000:0000:abcd:0:0:1") === limitKeyOf("2001:db8::ffff"));
ok("PF-8cf limit key fail: different /64s stay apart", limitKeyOf("2001:db8:0:1::1") !== limitKeyOf("2001:db8:0:2::1"));
ok("PF-8cf limit key: IPv4 and IPv4-mapped addresses count as given", limitKeyOf("203.0.113.9") === "203.0.113.9" && limitKeyOf("::ffff:203.0.113.9") === "::ffff:203.0.113.9" && limitKeyOf("unknown") === "unknown");

// ---- (2) the loader
const local = { PLATFORM_ENVIRONMENT: "local" } as NodeJS.ProcessEnv;
ok("PF-8cf loader: unset is none", loadPlatformConfig(local).edge === "none");
ok("PF-8cf loader: cloudfront is read", loadPlatformConfig({ ...local, PLATFORM_EDGE: "cloudfront" }).edge === "cloudfront");
ok("PF-8cf loader: none is read", loadPlatformConfig({ ...local, PLATFORM_EDGE: "none" }).edge === "none");
// PF-24's loader trims every value and reads an empty one as unset (settings.ts line 151); PLATFORM_EDGE keeps that rule
ok("PF-8cf loader: an empty value is unset, so none (the loader's rule for every setting)", loadPlatformConfig({ ...local, PLATFORM_EDGE: "" }).edge === "none");
ok("PF-8cf loader: a value with spaces around it is trimmed (the loader's rule for every setting)", loadPlatformConfig({ ...local, PLATFORM_EDGE: " cloudfront " }).edge === "cloudfront");
for (const bad of ["CloudFront", "cdn", "cloud front", "true", "none,cloudfront"]) {
  let refused: unknown = null;
  try { loadPlatformConfig({ ...local, PLATFORM_EDGE: bad }); } catch (e) { refused = e; }
  ok(`PF-8cf loader fail: PLATFORM_EDGE=${JSON.stringify(bad)} is refused in words, naming the setting`, refused instanceof ConfigRefused && refused.invalid.some((x) => x.name === "PLATFORM_EDGE" && /none or cloudfront/.test(x.expects)), String(refused));
}

// ---- (3) the web app's files on a running copy
const asset = readdirSync(join(STUDIO, "web", "dist", "assets")).find((f) => f.endsWith(".js"));
const get = async (path: string) => { const r = await fetch(`${BASE}${path}`); return { status: r.status, cache: r.headers.get("cache-control") ?? "", type: r.headers.get("content-type") ?? "", body: await r.text() }; };
const real = await get(`/assets/${asset}`);
ok("PF-8cf assets: a real /assets/ file answers 200, public, max-age=31536000, immutable", real.status === 200 && real.cache === "public, max-age=31536000, immutable", real);
const missing = await get("/assets/missing-0000.js");
ok("PF-8cf assets: a missing /assets/ file answers 404 no-store", missing.status === 404 && missing.cache === "no-store", { status: missing.status, cache: missing.cache });
ok("PF-8cf assets fail: the missing file is not the page (no web app root in it)", !missing.body.includes('<div id="root">'), missing.body.slice(0, 80));
const page = await get("/");
ok("PF-8cf page: / answers the page with no-cache", page.status === 200 && page.body.includes('<div id="root">') && page.cache === "no-cache", { status: page.status, cache: page.cache });
const deep = await get("/firms/settings");
ok("PF-8cf page: a deep link answers the page with no-cache, never immutable", deep.status === 200 && deep.body.includes('<div id="root">') && deep.cache === "no-cache", { status: deep.status, cache: deep.cache });
const sign = await get("/sign/abc");
const signRef = (await fetch(`${BASE}/sign/abc`)).headers.get("referrer-policy");
ok("PF-8cf page: /sign/<token> keeps its no-referrer page and is no-cache (break m3: the header is read)", sign.status === 200 && sign.cache === "no-cache" && signRef === "no-referrer", { status: sign.status, cache: sign.cache, signRef });
const indexFile = await get("/index.html");
ok("PF-8cf page: /index.html itself is no-cache too (break m2), never immutable", indexFile.status === 200 && indexFile.cache === "no-cache", { status: indexFile.status, cache: indexFile.cache });
const api = await get("/api/health/live");
ok("PF-8cf: /api answers keep their own headers (not given the page's no-cache or the assets' immutable)", api.status === 200 && !api.cache.includes("immutable"), { status: api.status, cache: api.cache });

console.log(`\ncheck_pf8cf_edge_address: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
