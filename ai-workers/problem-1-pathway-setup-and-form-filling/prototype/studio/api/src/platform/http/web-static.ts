// PF-8cf part 2 (R1.1): the built web app's files and their cache headers, from main.ts's static block. Behind CloudFront
// (part 1) the /assets/* behaviour follows these headers (minimum TTL 0), so:
//  * a real file under /assets/ (Vite's hashed names: a new build gives new names) answers
//    `Cache-Control: public, max-age=31536000, immutable`;
//  * a missing /assets/ file answers 404 `no-store`, never index.html: during a rolling deploy an old page asks a new task
//    for its old asset name, and a cached index.html under that name would break the page for a year;
//  * index.html (every other non-/api path, and /index.html itself) answers `no-cache`, so a new build is seen at once.
// PL-5: /.well-known/ is the API's (security.txt), never index.html.
// C6.16 and FO-6cs: /link and /sign/<token> send no referrer (their tokens never leave the page).
// Test: tests/check_pf8cf_edge_address.ts.
import type { NestExpressApplication } from "@nestjs/platform-express";
import { basename, join, sep } from "node:path";

export const ASSET_CACHE = "public, max-age=31536000, immutable";
export const PAGE_CACHE = "no-cache";
export const MISSING_ASSET_CACHE = "no-store";

type Res = { status(code: number): Res; setHeader(name: string, value: string): unknown; type(t: string): Res; send(body: string): unknown; sendFile(path: string, opts: object): unknown };
type Req = { path: string };

/** Serves `web` (the built web app) on `app`: its files, then a 404 for a missing asset, then index.html for any other
 *  path outside /api. */
export function serveWeb(app: Pick<NestExpressApplication, "useStaticAssets" | "getHttpAdapter">, web: string) {
  const assets = join(web, "assets") + sep, index = join(web, "index.html");
  // dotfiles "allow": lane copies live under .claude/worktrees/, and a hidden folder in the path made every page a 404.
  app.useStaticAssets(web, {
    index: false, dotfiles: "allow",
    setHeaders: (res: { setHeader(n: string, v: string): unknown }, file: string) => {
      if (file.startsWith(assets)) res.setHeader("Cache-Control", ASSET_CACHE);
      else if (basename(file) === "index.html") res.setHeader("Cache-Control", PAGE_CACHE);
    },
  });
  const express = app.getHttpAdapter().getInstance();
  express.get(/^\/assets\//, (_req: Req, res: Res) => { res.setHeader("Cache-Control", MISSING_ASSET_CACHE); res.status(404).type("text/plain").send("Not found"); });
  express.get(/^\/(?!api\/|\.well-known\/).*/, (req: Req, res: Res) => {
    if (req.path === "/link" || /^\/+sign\//i.test((() => { try { return decodeURIComponent(req.path); } catch { return req.path; } })())) res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Cache-Control", PAGE_CACHE);
    res.sendFile(index, { dotfiles: "allow" });
  });
}
