// IR-12 BR-4, BR-1 (concept screens/IR-12 §3, §6): `/` is the front door, so no screen may link to `/` meaning Content.
// A source scan of web/src finds none of the forms `to="/"`, `to: "/"`, `nav("/")`, `navTo("/")`, `home="/"`, `=== "/"`,
// `? "/"` or `?? "/"` outside web/src/modules/front-door/ (the not-found and error pages reach `/` only through its
// homePageHref()), and fails on a planted one of each. Plus BR-1's order as a pure function, a pass and a fail per branch.
// No server (US$0).
//   tsx studio/tests/check_ir12_root_links.ts
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { referenceOf, rootTarget, type RootFacts } from "../web/src/modules/front-door/root.ts";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 2000)}` : ""}`); };
const SRC = new URL("../web/src", import.meta.url).pathname;
const files = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(n) ? [p] : []; });

const FORMS: RegExp[] = [/to="\/"/, /to: ?"\/"/, /\bnav\("\/"\)/, /\bnavTo\("\/"\)/, /home="\/"/, /=== ?"\/"/, /\? "\/"/, /\?\? "\/"/, /leave\("\/"\)/, /<Navigate to="\/"/, /[`"']\/\?/, /[`"']\/#/];   // and `/?…` or `/#…`: Content's list with a query
export const rootLinks = (text: string) => FORMS.filter((r) => r.test(text)).map(String);

const all = files(SRC).filter((p) => !p.includes("/modules/front-door/"));
const found = all.flatMap((p) => rootLinks(readFileSync(p, "utf8")).map((f) => `${p.slice(SRC.length)}: ${f}`));
ok("IR-12 BR-4 pass: no screen of web/src links to `/` meaning Content (outside front-door/)", all.length > 100 && found.length === 0, found);
for (const planted of ['<Link to="/">x</Link>', '{ to: "/", label: "x" }', 'nav("/")', 'navTo("/")', '<Frame home="/">', 'p === "/"', 'a ? "/" : b', 'x ?? "/"', '`/?${pw}f=all`', '"/?prog=a"']) {
  ok(`IR-12 BR-4 fail: a planted ${planted} is found`, rootLinks(planted).length > 0);
}
ok("IR-12 BR-4: `/content` and other addresses are never flagged", rootLinks('<Link to="/content">x</Link> nav("/cases") to: "/home"').length === 0);
const nf = readFileSync(join(SRC, "components/not-found-page.tsx"), "utf8"), ep = readFileSync(join(SRC, "components/error-page.tsx"), "utf8");
ok("IR-12 review N2: the not-found and error pages reach `/` only through homePageHref()", nf.includes("homePageHref()") && ep.includes("homePageHref()"));

// ------------------------------------------------------------------------------------------- BR-1: where `/` goes
const none: RootFacts = { staff: false, mark: false, system: false, chosen: false, known: false, studio: false };
ok("IR-12 BR-1 pass: a fresh browser (nothing held) sees the landing page (Lead 52, Q3)", rootTarget(none) === null);
ok("IR-12 BR-1 pass: a firm staff session goes to /home", rootTarget({ ...none, staff: true }) === "/home");
ok("IR-12 BR-1 M1: only the signed-in mark (token not back yet) goes to /home, never the landing", rootTarget({ ...none, mark: true }) === "/home");
ok("IR-12 BR-1 m5: a firm session wins over a chosen Content person", rootTarget({ ...none, staff: true, chosen: true, known: true, studio: true }) === "/home");
ok("IR-12 BR-1: our console's session goes to /system", rootTarget({ ...none, system: true }) === "/system");
ok("IR-12 BR-1 M2: a chosen person this workspace does not know goes to /sign-in?unknown=1", rootTarget({ ...none, chosen: true }) === "/sign-in?unknown=1");
ok("IR-12 BR-1/BR-5: a chosen Content person goes to /content, keeping the query", rootTarget({ ...none, chosen: true, known: true, studio: true }, "?q=visa") === "/content?q=visa");
ok("IR-12 BR-1: a chosen case person goes to /cases", rootTarget({ ...none, chosen: true, known: true }) === "/cases");
ok("IR-12 BR-1 fail: nobody signed in never goes to a home", [none].every((f) => rootTarget(f) === null) && rootTarget({ ...none, staff: true }) !== null);

// ------------------------------------------------------------------------------------------- BR-7: the error reference
ok("IR-12 BR-7 pass (review Nit 2): the reference keeps an ordinary page's address", referenceOf("/c/abc/forms") === "/c/abc/forms");
ok("IR-12 BR-7 fail side: a signing or pay link's token and any query never reach the reference", referenceOf("/sign/abc.def?x=1") === "/sign/…" && referenceOf("/money/pay/tok123#h") === "/money/pay/…" && referenceOf("/money/pay/tok123/done") === "/money/pay/…/done" && referenceOf("/content?q=secret") === "/content");
ok("IR-12 BR-7 fail side (round 2 I2): the portal activation and web form tokens never reach the reference", referenceOf("/portal/acme/activate/SECRETTOKEN") === "/portal/acme/activate/…" && referenceOf("/front-office/web-form/SECRET") === "/front-office/web-form/…", [referenceOf("/portal/acme/activate/SECRETTOKEN"), referenceOf("/front-office/web-form/SECRET")]);
ok("IR-12 BR-7 fail side: an unknown long token-like segment is masked; a record id (UUID) is kept", referenceOf("/x/abcdefghijklmnopqrstuvwxyz0123") === "/x/…" && referenceOf("/c/1db1c985-91ce-4534-8347-b15c1bd3110c/forms") === "/c/1db1c985-91ce-4534-8347-b15c1bd3110c/forms");
// Every client route with :token in the web's route files is covered by TOKEN_ADDRESSES (a new one fails here).
const tokenRoutes = files(SRC).flatMap((p) => [...readFileSync(p, "utf8").matchAll(/path[=:] ?"([^"]*:token[^"]*)"/g)].map((m) => m[1]));
ok("IR-12 BR-7: every route with :token in its path is masked by referenceOf", tokenRoutes.length >= 4 && tokenRoutes.every((r) => !referenceOf(r.replace(/:token/, "TOK3NVALUE").replace(/:[a-zA-Z]+/g, "x1")).includes("TOK3NVALUE")), tokenRoutes);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
