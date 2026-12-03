// PF-8cf part 2 (R1.1): the app behind CloudFront, plus PF-8d (/api/health/ready names the environment). Each "Done when"
// line of the row is one pass and one fail below, named as the row names it:
//  (a) the sign-in doors' address with PLATFORM_EDGE=cloudfront is the second-to-last X-Forwarded-For hop, a forged hop
//      on the left is never read; without the setting the last hop is kept;
//  (c) PLATFORM_EDGE is none or cloudfront, default none; any other value is refused by the loader in words;
//  (b) the built web app's cache headers: a real /assets/ file immutable, a missing one 404 no-store (never the page),
//      / and /index.html no-cache;
//  PF-8d: Readiness names the environment (local here), and "not set" (which the smoke refuses) without a configuration.
// No server of its own beyond a bare Nest app on a free port with a temporary web folder; no database; no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf8cf_edge_address.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ConfigRefused, loadPlatformConfig } from "../api/src/platform/config/settings.ts";
import { signInAddressOf } from "../api/src/platform/identity/session/routes.ts";
import { Readiness } from "../api/src/platform/observability/health.ts";
import { ASSET_CACHE, MISSING_ASSET_CACHE, PAGE_CACHE, serveWeb } from "../api/src/platform/http/web-static.ts";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };
const refusal = (f: () => unknown): ConfigRefused | null => { try { f(); return null; } catch (e) { return e instanceof ConfigRefused ? e : null; } };
const xff = (v: string) => ({ headers: { "x-forwarded-for": v }, ip: "10.0.0.9" });

// (a) the client address
ok("PF-8cf (a) pass: with PLATFORM_EDGE=cloudfront, X-Forwarded-For 203.0.113.9, 198.51.100.7 gives the viewer 203.0.113.9 (CloudFront's hop), not the edge", signInAddressOf(xff("203.0.113.9, 198.51.100.7"), "cloudfront") === "203.0.113.9", signInAddressOf(xff("203.0.113.9, 198.51.100.7"), "cloudfront"));
ok("PF-8cf (a) fail: a forged hop on the left (6.6.6.6, 203.0.113.9, 198.51.100.7) is never read: still 203.0.113.9", signInAddressOf(xff("6.6.6.6, 203.0.113.9, 198.51.100.7"), "cloudfront") === "203.0.113.9" && signInAddressOf({ headers: { "x-forwarded-for": ["6.6.6.6", "203.0.113.9, 198.51.100.7"] } }, "cloudfront") === "203.0.113.9");
ok("PF-8cf (a) pass: without the setting (none) the last hop is kept, as before this row", signInAddressOf(xff("203.0.113.9, 198.51.100.7"), "none") === "198.51.100.7" && signInAddressOf(xff("6.6.6.6, 198.51.100.7")) === "198.51.100.7", signInAddressOf(xff("203.0.113.9, 198.51.100.7"), "none"));
ok("PF-8cf (a) fail-guard: with cloudfront and a single hop the last one is kept (the stricter edge-wide reading), and no header gives the socket's", signInAddressOf(xff("198.51.100.7"), "cloudfront") === "198.51.100.7" && signInAddressOf({ ip: "10.0.0.9" }, "cloudfront") === "10.0.0.9");

// (c) the setting
const local = (extra: Record<string, string>) => loadPlatformConfig({ PLATFORM_ENVIRONMENT: "local", ...extra });
ok("PF-8cf (c) pass: PLATFORM_EDGE unset gives none; none and cloudfront are read as set", local({}).edge === "none" && local({ PLATFORM_EDGE: "none" }).edge === "none" && local({ PLATFORM_EDGE: "cloudfront" }).edge === "cloudfront");
for (const bad of ["CloudFront", "akamai", "true"]) {
  const r = refusal(() => local({ PLATFORM_EDGE: bad }));
  ok(`PF-8cf (c) fail: PLATFORM_EDGE=${bad} is refused by the loader in words, naming the setting and its two values, never repeating the value`, r && /PLATFORM_EDGE is set but not valid: expected none or cloudfront/.test(r.message) && !r.message.includes(bad), r?.message);
}

// PF-8d: ready names the environment
const fakeDb = { $queryRawUnsafe: async () => 1 } as never;
delete process.env.PLATFORM_ENVIRONMENT;
const unset = await new Readiness(fakeDb).ready();
ok("PF-8d fail: a server with no loadable configuration names its environment \"not set\" (the deploy smoke refuses anything but test or production)", unset.environment === "not set", unset);
process.env.PLATFORM_ENVIRONMENT = "local";
process.env.PLATFORM_EDGE = "cloudfront";   // read once by this process's loader below, as the server reads it at start
const named = await new Readiness(fakeDb).ready();
ok("PF-8cf (a) pass (review r1 I1): the doors' own call, with no edge argument, reads PLATFORM_EDGE=cloudfront from this server's loaded configuration: the forged header still gives 203.0.113.9", signInAddressOf(xff("6.6.6.6, 203.0.113.9, 198.51.100.7")) === "203.0.113.9", signInAddressOf(xff("6.6.6.6, 203.0.113.9, 198.51.100.7")));
ok("PF-8d pass: GET /api/health/ready's answer names the environment (local here), beside status ok", named.environment === "local" && named.status === "ok", named);

// (b) cache headers on the built web app
const web = mkdtempSync(join(tmpdir(), "pf8cf-web-"));
mkdirSync(join(web, "assets"));
writeFileSync(join(web, "index.html"), "<!doctype html><title>page</title>");
writeFileSync(join(web, "assets", "app-abc123.js"), "console.log(1)");
class Empty {}
Module({})(Empty);
const app = await NestFactory.create<NestExpressApplication>(Empty, { logger: false });
serveWeb(app, web);
await app.listen(0, "127.0.0.1");
const base = await app.getUrl();
try {
  const get = async (p: string, method = "GET") => { const r = await fetch(base.replace("[::1]", "127.0.0.1") + p, { method }); return { status: r.status, cache: r.headers.get("cache-control"), body: await r.text(), referrer: r.headers.get("referrer-policy") }; };
  const asset = await get("/assets/app-abc123.js");
  ok("PF-8cf (b) pass: a real /assets/ file answers public, max-age=31536000, immutable", asset.status === 200 && asset.cache === ASSET_CACHE && asset.body === "console.log(1)", asset);
  const missing = await get("/assets/missing.js"), head = await get("/assets/missing.js", "HEAD");
  ok("PF-8cf (b) fail: /assets/missing.js answers 404 no-store, never the page (GET and HEAD)", missing.status === 404 && missing.cache === MISSING_ASSET_CACHE && !missing.body.includes("<title>") && head.status === 404 && head.cache === MISSING_ASSET_CACHE, { missing, head });
  const root = await get("/"), deep = await get("/cases/1"), direct = await get("/index.html");
  ok("PF-8cf (b) pass: / and a page path answer index.html with no-cache; /index.html too", [root, deep, direct].every((r) => r.status === 200 && r.cache === PAGE_CACHE && r.body.includes("<title>page</title>")), { root, deep, direct });
  ok("PF-8cf (b) fail-guard: the page is never immutable, and /sign/<token> keeps no-referrer (FO-6cs)", root.cache !== ASSET_CACHE && (await get("/sign/abc")).referrer === "no-referrer" && root.referrer === null);
} finally { await app.close(); rmSync(web, { recursive: true, force: true }); }

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
