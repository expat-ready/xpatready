// QA-282 (bulk Minor lane G; C4.6 the file address · STANDARDS: errors in words): a form's file address
// (`/api/artifacts/:id/file`) opened in a browser while signed out showed the 401 Problem Details as raw JSON. Expected: a
// page in words with a Sign in link; the app's own calls keep the problem answer. Each line a pass and a fail, on an
// isolated copy (never :4400), by HTTP with a browser's Accept header and with the app's. No model call, US$0. From prototype/:
//   zsh studio/tools/isolated.sh mg401 4442 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_minor_g_browser_401.ts 4442
const PORT = Number(process.argv[2] ?? 0);
if (!PORT) { console.log("usage: tsx studio/tests/check_minor_g_browser_401.ts <port of an isolated copy>"); process.exit(2); }
const BASE = `http://127.0.0.1:${PORT}`;
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };
const BROWSER = "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8";
const get = async (path: string, accept: string, method = "GET") => {
  const r = await fetch(`${BASE}${path}`, { method, headers: { accept } });
  return { status: r.status, type: r.headers.get("content-type") ?? "", text: await r.text() };
};
const FILE = "/api/artifacts/00000000-0000-4000-8000-000000000282/file";

const page = await get(FILE, BROWSER);
ok("QA-282 fail: the file address opened in a browser while signed out → 401 as a page in words (\"Sign in to open this\") with a Sign in link, never raw JSON",
  page.status === 401 && page.type.startsWith("text/html") && /<h1>Sign in to open this<\/h1>/.test(page.text) && /<a href="\/sign-in">Sign in<\/a>/.test(page.text) && !/"status"\s*:\s*401/.test(page.text), page);
const app = await get(FILE, "*/*"), json = await get(FILE, "application/json");
ok("QA-282 pass: the app's own calls (any type, or JSON) still get the 401 problem answer", [app, json].every((r) => r.status === 401 && r.type.startsWith("application/problem+json") && JSON.parse(r.text).status === 401), [app, json]);
ok("QA-282 pass (review Nit 2): the page says the answer's own words, escaped", /<p>[^<]*[A-Za-z][^<]*<\/p>/.test(page.text) && !/<script/i.test(page.text));
const client = await get("/api/portal/me", BROWSER);
ok("QA-282 fail (break B2): a client's portal address opened signed out gets the page with no staff Sign in link (a client has no staff account)",
  client.status === 401 && (client.type.startsWith("text/html") && !/href="\/sign-in"/.test(client.text) && /Open it again from the link or page you were given\./.test(client.text)), { status: client.status, type: client.type, text: client.text.slice(0, 300) });
const notFound = await get("/api/no-such-route-qa282", BROWSER);
ok("QA-282 pass: only a 401 becomes the page; another refusal keeps its own answer (an unknown API address: not the sign-in page)", notFound.status !== 401 && !/Sign in to open this/.test(notFound.text), { status: notFound.status, type: notFound.type });

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
