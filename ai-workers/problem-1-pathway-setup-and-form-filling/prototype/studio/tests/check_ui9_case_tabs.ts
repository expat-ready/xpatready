// UI-9 (UI-SHELL-POLISH concept §11.3, P-1060; §13 G5, G12, G16): the case page's tabs, their addresses, IR-6's old in-page
// addresses and the "On this tab" scroll-spy, on plain data (web/src/runtime/case-tabs-rules.ts), plus a source read that
// the new components draw the tabs as links with addresses and the sections as a vertical list, never as tabs. No server,
// no database, no model call (US$0). The browser walk is check_ui9_case_tabs_browser.ts.
//   tsx --tsconfig api/tsconfig.json tests/check_ui9_case_tabs.ts
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { backOf, whereFromAddress } from "../web/src/components/where.ts";
import { CASE_TABS, CASE_TAB_SLUGS, TAB_SECTIONS, anchorOf, badgeWords, caseTabPath, currentSection, nextTabOf, oldAddress, scrollMemory, tabForAnchor, tabFromSegment } from "../web/src/runtime/case-tabs-rules.ts";

const RUNTIME = join(dirname(fileURLToPath(import.meta.url)), "..", "web/src/runtime");
let pass = 0, failed = 0;
const ok = (name: string, cond: boolean, detail?: unknown) => { if (cond) pass++; else failed++; console.log(`${cond ? "PASS" : "FAIL"}  ${name}${cond || detail === undefined ? "" : ` — ${JSON.stringify(detail)}`}`); };
const read = (f: string) => readFileSync(join(RUNTIME, f), "utf8");

// The tab set (§11.3, G16): 7 tabs, Overview first, no Steps.
ok("UI-9 G16: seven tabs in §11.3's order, Overview first, Steps joined Overview", JSON.stringify(CASE_TABS.map((t) => t.label)) === JSON.stringify(["Overview", "People", "Documents", "Forms", "Review", "Submission and fees", "Notes"]));
ok("UI-9 G16 fail side: no Steps tab", !CASE_TABS.some((t) => /steps/i.test(t.label)));

// Addresses.
ok("UI-9: Overview is the case's own address", caseTabPath("c1", "overview") === "/cases/c1");
ok("UI-9: Documents is /cases/:id/documents", caseTabPath("c1", "documents") === "/cases/c1/documents");
ok("UI-9: Review is /cases/:id/findings (never the review-run page /cases/:id/review)", caseTabPath("c1", "review") === "/cases/c1/findings" && !CASE_TAB_SLUGS.includes("review" as never));
ok("UI-9: a hash is kept after the tab's address", caseTabPath("c1", "forms", "forms-h") === "/cases/c1/forms#forms-h" && caseTabPath("c1", "forms", "#forms-h") === "/cases/c1/forms#forms-h");
ok("UI-9: an id with a slash is encoded in the address", caseTabPath("a/b", "notes") === "/cases/a%2Fb/notes");
ok("UI-9: segments to tabs (none and overview → Overview)", tabFromSegment(undefined) === "overview" && tabFromSegment("overview") === "overview" && tabFromSegment("submission") === "submission" && tabFromSegment("findings") === "review");
ok("UI-9 fail side: an unknown segment (and the review-run page's own) is no tab", tabFromSegment("nope") === null && tabFromSegment("review") === null && tabFromSegment("questionnaire") === null);
ok("UI-9: every slug is unique and none is an existing case page (questionnaire, eligibility, review, representative-review, sheet)",
  new Set(CASE_TAB_SLUGS).size === CASE_TAB_SLUGS.length && !CASE_TAB_SLUGS.some((s) => ["questionnaire", "eligibility", "review", "representative-review", "sheet", "clients"].includes(s)));

// Next: <tab> (§11.3, G12).
ok("UI-9 G12: Documents ends with Next: Forms; Forms with Next: Review; Review with Next: Submission and fees", nextTabOf("documents")?.label === "Forms" && nextTabOf("forms")?.label === "Review" && nextTabOf("review")?.label === "Submission and fees");
ok("UI-9 G12 fail side: Overview (the header's primary is the next step) and Notes have no Next", nextTabOf("overview") === null && nextTabOf("notes") === null);

// IR-6's old addresses land on the right tab.
ok("UI-9: #documents on the case's address opens the Documents tab at its top", oldAddress("c1", "overview", "#documents") === "/cases/c1/documents");
ok("UI-9: every IR-6 section address goes to its tab", ["people", "documents", "forms", "review", "submission", "notes"].every((k) => oldAddress("c1", "overview", `#${k}`) === caseTabPath("c1", tabForAnchor(k)!)));
ok("UI-9: #review goes to the Review tab (/findings)", oldAddress("c1", "overview", "#review") === "/cases/c1/findings");
ok("UI-9: #steps stays on Overview (Steps joined it)", oldAddress("c1", "overview", "#steps") === null && tabForAnchor("steps") === "overview");
ok("UI-9: a place inside a section keeps its hash (#forms-h, #readiness-h, #agent-view, #gov-steps-h)",
  oldAddress("c1", "overview", "#forms-h") === "/cases/c1/forms#forms-h" && oldAddress("c1", "overview", "#readiness-h") === "/cases/c1/forms#readiness-h" && oldAddress("c1", "overview", "#agent-view") === "/cases/c1/people#agent-view" && oldAddress("c1", "notes", "#gov-steps-h") === "/cases/c1#gov-steps-h");
ok("UI-9: the Agent view's own places (#tab-…, #s-…, #none-apply-…) go to People", ["tab-p1", "s-p1-travel", "none-apply-p1-x"].every((h) => tabForAnchor(h) === "people") && oldAddress("c1", "overview", "#tab-p%201") === "/cases/c1/people#tab-p%201");
ok("UI-9 (breaker M1): an answer line (#a-<subject>-<fact>, eligibility's link) goes to People and keeps its place", tabForAnchor("a-p1-marital_status") === "people" && oldAddress("c1", "documents", "#a-p1-marital_status") === "/cases/c1/people#a-p1-marital_status");
ok("UI-9 (breaker m3): #findings, the Review tab's own name, opens the Review tab at its top", oldAddress("c1", "overview", "#findings") === "/cases/c1/findings");
ok("UI-9 (breaker m4): a tab's name in any letter case is that tab", tabFromSegment("Documents") === "documents" && tabFromSegment("DOCUMENTS") === "documents" && tabFromSegment("Overview") === "overview" && tabFromSegment("Review") === null);
ok("UI-9: already on the tab, nothing moves", oldAddress("c1", "documents", "#documents") === null && oldAddress("c1", "forms", "#forms-h") === null);
ok("UI-9 fail side: an unknown or empty hash stays", oldAddress("c1", "overview", "#something-else") === null && oldAddress("c1", "overview", "") === null);
ok("UI-9 (IR-6 break I1): a malformed hash (#%E0%A4%A) is ignored, never thrown", anchorOf("#%E0%A4%A") === "" && oldAddress("c1", "overview", "#%E0%A4%A") === null);
ok("UI-9: inherited names are not addresses (#constructor, #toString)", tabForAnchor("constructor") === null && tabForAnchor("toString") === null);

// Sections and the scroll-spy.
ok("UI-9: every tab has a sections entry (Overview's empty: no list, K5), each id unique on the page", Object.keys(TAB_SECTIONS).length === 7 && new Set(Object.values(TAB_SECTIONS).flat().map((s) => s.id)).size === Object.values(TAB_SECTIONS).flat().length);
ok("UI-9: every listed section's id is an address that lands on its own tab", Object.entries(TAB_SECTIONS).every(([k, list]) => list.every((s) => tabForAnchor(s.id) === k)));
const tops = [{ id: "a", top: -400 }, { id: "b", top: 90 }, { id: "c", top: 600 }];
ok("UI-9 scroll-spy: the last section whose top passed the line is current", currentSection(tops, 120, false) === "b");
ok("UI-9 scroll-spy: before any passed, the first is current", currentSection([{ id: "a", top: 300 }, { id: "b", top: 900 }], 120, false) === "a");
ok("UI-9 scroll-spy: at the page's end the last is current", currentSection(tops, 120, true) === "c");
ok("UI-9 scroll-spy fail side: no sections, none current", currentSection([], 120, false) === null);

// Scroll kept per case and tab.
const mem = scrollMemory(); mem.save("c1", "documents", 812.4); mem.save("c2", "documents", 30);
ok("UI-9: a tab's scroll is kept per case and tab", mem.read("c1", "documents") === 812 && mem.read("c2", "documents") === 30 && mem.read("c1", "forms") === null);
ok("UI-9: the badge says what needs you; 0 or unknown says nothing", badgeWords(3, "missing") === "3 missing" && badgeWords(0, "missing") === null && badgeWords(null, "missing") === null);

// The components (source read).
const tabs = read("case-tabs.tsx"), sections = read("case-tab-sections.tsx");
ok("UI-9: the tab row is links with their own addresses (Link to caseTabPath), the current one aria-current=page", /<Link\b[^>]*to=\{caseTabPath\(/.test(tabs) && /aria-current=\{[^}]*"page"/.test(tabs));
ok("UI-9 P-1060: the tab row never follows the page scroll (no window scroll listener in case-tabs.tsx; the fade reads only the row's own scroll)", !/window\.addEventListener\(\s*"scroll"/.test(tabs) && !/IntersectionObserver/.test(tabs));
ok("UI-9 G5: the tab row scrolls on its own and fades at the edge that has more", /overflow-x-auto/.test(tabs) && /data-case-tabs-fade/.test(tabs));
ok("UI-9 §11.3: the sections are a vertical list named \"On this tab\", marked aria-current=location, never role=tab", /aria-label="On this tab"/.test(sections) && /"location"/.test(sections) && !/role="tab/.test(sections) && /flex-col/.test(sections));
ok("UI-9 G12: Next is one secondary button", /variant="secondary"/.test(tabs) && /Next: /.test(tabs));

// Bake check (static sweep check_bk3_frame on 456f1869): the frame's trail names each tab's address by its tab, never
// "No such page", with Back to the case; where.ts (no imports) keeps its own copy of the names, held to CASE_TABS here.
const trails = CASE_TABS.map((t) => { const w = whereFromAddress("cases", `/cases/x1/${t.slug || t.key}`); return { slug: t.slug || t.key, label: t.label, here: w.crumbs[w.crumbs.length - 1]?.label, back: backOf(w)?.to }; });
ok("UI-9: the frame's trail names every tab's address by the tab's own label, Back to the case (/cases/x1)", trails.every((x) => x.here === x.label && x.back === "/cases/x1"), trails);

console.log(`\n${pass} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
