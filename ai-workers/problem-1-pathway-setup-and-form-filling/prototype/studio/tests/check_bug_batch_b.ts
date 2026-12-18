// BUG-BATCH B (P-1109, P-1102; film path, screens and runtime words; screens lane): the rules of the batch's Minor fixes,
// read without a server. Per row a FIX line on the rule, a "main" line that runs main's own words or expression (copied
// here) against the same test and shows it fails, and WIRED lines that read the screen's source and fail if the screen
// does not use the rule. On main this file fails at once: web/src/pages/bug-batch-b.ts and signTitle are not there.
// No server, no database, no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_bug_batch_b.ts
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as B from "../web/src/pages/bug-batch-b.ts";
import { signTitle, Waiting } from "../web/src/modules/front-office/public-sign/contract.ts";
import { namedReason, type HeldSectionName } from "../api/src/section-names.ts";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const file = (p: string) => readFileSync(fileURLToPath(new URL(`../${p}`, import.meta.url)), "utf8");
const web = (p: string) => file(`web/src/${p}`);
const DEMO_WORDS = /\bdemo\b|\breset\b/i;

// ---- QA-1344: a wrong id under Content is the one Page not found, with the area's way back
{
  ok("QA-1344 FIX: a 404 is not found; another refusal (409, 500, a lost answer) keeps the page's own error", B.isNotFound({ status: 404 }) && !B.isNotFound({ status: 409 }) && !B.isNotFound({ status: 500 }) && !B.isNotFound(null) && !B.isNotFound(new Error("x")));
  ok("QA-1344 FIX: a combination's tab is known (none, each tab, the two old names) and a made-up one is not",
    [undefined, "overview", "forms", "questionnaires", "documents", "review", "configuration", "sources"].every(B.knownTab) && !B.knownTab("zz-unknown") && !B.knownTab("Overview"));
  ok("QA-1344 FIX: each Content area's way back names a real place and no \"demo\" or \"reset\"", Object.values(B.CONTENT_BACK).every((b) => b.to.startsWith("/") && /^Back to /.test(b.label) && !DEMO_WORDS.test(b.label)));
  const mainTab = (t: string | undefined) => (t === "configuration" ? "forms" : t === "sources" ? "forms" : ["overview", "forms", "questionnaires", "documents", "review"].includes(t ?? "") ? t : "overview");
  ok("QA-1344 main: main moves /c/<id>/zz-unknown to Overview without a word (fails the FIX test)", mainTab("zz-unknown") === "overview");
  const pages: [string, RegExp[]][] = [
    ["pages/combination.tsx", [/if \(!knownTab\(given\)\) return <NotFoundBody back=\{CONTENT_BACK\.content\} \/>;/, /if \(isNotFound\(o\.error\)\) return <NotFoundBody back=\{CONTENT_BACK\.content\} \/>;/]],
    ["pages/job.tsx", [/if \(isNotFound\(j\.error\)\) return <NotFoundBody back=\{CONTENT_BACK\.content\} \/>;/]],
    ["pages/ai.tsx", [/if \(isNotFound\(b\.error\)\) return <NotFoundBody back=\{CONTENT_BACK\.ai\} \/>;/]],
    ["pages/library.tsx", [/if \(isNotFound\(f\.error\)\) return <NotFoundBody back=\{CONTENT_BACK\.fields\} \/>;/]],
    ["pages/proposals.tsx", [/if \(isNotFound\(b\.error\)\) return <NotFoundBody back=\{CONTENT_BACK\.review\} \/>;/]],
    ["pages/review-items.tsx", ["c", "m", "r", "q"].map((v) => new RegExp(`if \\(isNotFound\\(${v}\\.error\\)\\) return <NotFoundBody back=\\{CONTENT_BACK\\.review\\} \\/>;`)).concat([/if \(!list\.isError && !h\) return <NotFoundBody back=\{CONTENT_BACK\.review\} \/>;/])],
  ];
  for (const [p, wires] of pages) ok(`QA-1344 WIRED: ${p} answers its own 404 with the one not-found body`, wires.every((w) => w.test(web(p))), wires.filter((w) => !w.test(web(p))).map(String));
  ok("QA-1344 WIRED: no Content page says the demo was reset, or \"Field not found\" over the API's sentence", !/demo was reset/.test(web("pages/review-items.tsx")) && !/title="Field not found"/.test(web("pages/library.tsx")));
}

// ---- QA-1346: the four firm pages read "<Thing> not found" with the way back
{
  const offices = web("modules/platform/settings/offices-page.tsx");
  ok("QA-1346 (a) WIRED: an office address that names no office shows \"Office not found\" with Back to Offices, not the list",
    /OFFICE_NOT_FOUND = \{ title: "Office not found", body: "There is no such office in your firm\.", back: "Back to Offices" \}/.test(offices) && /if \(id && !shown\) return \(/.test(offices) && /<Link to="\/platform\/offices"[^>]*>\{OFFICE_NOT_FOUND\.back\}<\/Link>/.test(offices));
  const confirm = web("modules/front-office/compliance/conflict/confirm-page.tsx");
  const service = file("api/src/front-office/compliance/conflict/service.ts");
  const noSuch = (status: number, message: string) => status === 404 && !/waiting for your confirmation/.test(message);   // the page's isNoSuchCheck, as written there
  ok("QA-1346 (c) FIX: the server's two 404 sentences are told apart: no check at all is not found; a check hidden from its checker keeps the confirm page",
    noSuch(404, "No such check in your firm.") && !noSuch(404, "No such check waiting for your confirmation in your firm.") && !noSuch(409, "x"));
  ok("QA-1346 (c) FIX: the server still says those two sentences (the page's rule depends on them)", /No such \$\{what\} in your firm\./.test(service) && /notFound\("check waiting for your confirmation"\)/.test(service) && /notFound\("check"\)/.test(service));
  ok("QA-1346 (c) WIRED: the page uses that rule, says \"Conflict check not found\" with Back to Pipeline, and the not-found body prints no address",
    /export const isNoSuchCheck = \(status: number \| undefined, message: string\) => status === 404 && !\/waiting for your confirmation\/\.test\(message\);/.test(confirm)
      && /title: "Conflict check not found"/.test(confirm) && /function CheckOrNotFound[\s\S]*?\{CHECK_NOT_FOUND\.back\}<\/Link>[\s\S]*?\n\}/.test(confirm)
      && !/window\.location/.test(/function CheckOrNotFound[\s\S]*?\n\}/.exec(confirm)?.[0] ?? "window.location"));
  ok("QA-1346 (c) WIRED: the heading \"Confirm a conflict check\" is drawn only over a check that exists", /return <><h1[^>]*>Confirm a conflict check<\/h1><ConfirmBody id=\{id\} \/><\/>;/.test(confirm) && (confirm.match(/Confirm a conflict check<\/h1>/g) ?? []).length === 1);
  const panel = web("modules/front-office/booking/calendar/detail-panel.tsx");
  ok("QA-1346 (d) WIRED: a booking address that names no booking says \"Booking not found\" in the panel (Close goes back to the calendar)",
    /BOOKING_NOT_FOUND = \{ title: "Booking not found"/.test(panel) && /title=\{BOOKING_NOT_FOUND\.title\}/.test(panel) && !/This booking is not available\./.test(panel));
  ok("QA-1346 main: main's words fail the qa sweep's rule (no \"not found\", \"no such\" or \"does not exist\")", !/not found|no such|does not exist/i.test("This booking is not available. It may have been moved to someone else, or you may not see it."));
}

// ---- QA-1313: the Configurator's first look in plain words (the tab's name, Smart questionnaire (SQR), is PRODUCT §4's)
{
  const held = (basis: "printed" | "sample"): HeldSectionName => ({ form: "IMM 5257", first_field: "f1", name: "Travel", printed: "Details of visit", page: 2, basis });
  const reasons = [namedReason(held("printed")), namedReason(held("sample"))];
  ok("QA-1313 FIX: a section's naming reason says where the words come from, not how the sample was loaded", reasons.every((r) => !/sample loader|naming step/.test(r) && /^Named /.test(r)), reasons);
  ok("QA-1313 FIX: the reason is still marked Sample (AGENTS rule 4)", reasons.every((r) => /\(Sample[,)]/.test(r)));
  ok("QA-1313 main: main's reason named the loader and the person's naming step (fails the FIX test)", /sample loader/.test("Named by the sample loader through the person's naming step, from the words the form prints"));
  const loader = file("api/src/features/checkpoint/060-sections-from-forms.ts");
  ok("QA-1313 WIRED: the configured checkpoint names a section by where its words come from, not by the loader", !/Named by the sample loader/.test(loader) && /reason: `Named from the heading the form prints over it,/.test(loader));
  const forms = web("pages/library-forms.tsx");
  ok("QA-1313 WIRED: Forms library's basis tag reads \"Founder's answer · Sample\", with no decision number in the tag or its tip", /FOUNDER_SAMPLE: \{ tag: "Founder's answer · Sample"/.test(forms) && !/P-171/.test(/FOUNDER_SAMPLE: \{[^}]*\}/.exec(forms)?.[0] ?? "P-171"));
}

// ---- QA-1431: the signing page from the portal names the agreement and leads back to the portal
{
  ok("QA-1431 FIX: the page and its tab name the agreement as the portal's to-do did", signTitle({ title: "Engagement agreement (Sample)", document: "document" }) === "Sign Engagement agreement (Sample)");
  ok("QA-1431 fail side: with no title (a consultation agreement) it names the kind, as before", signTitle({ title: null, document: "consultation agreement" }) === "Sign your consultation agreement" && signTitle({ document: "retainer agreement" }) === "Sign your retainer agreement");
  const base = { state: "WAITING", message: "Sample immigration firm has sent you a document to sign.", firm: "Sample immigration firm", document: "document", version: 1, codeRequired: false, consentText: "c", consentTextVersion: "1", brand: { colour: "#000000", accentColour: null, tagline: null, logo: null, favicon: null, banner: null }, summary: null };
  const parsed = Waiting.safeParse({ ...base, title: "Engagement agreement (Sample)" });
  ok("QA-1431 FIX: the page's contract keeps the door's title (and still reads a door that sends none)", parsed.success && parsed.data.title === "Engagement agreement (Sample)" && Waiting.safeParse(base).success, parsed.success ? undefined : parsed.error.issues);
  const door = file("api/src/front-office/signing/door.ts");
  ok("QA-1431 WIRED: the door's waiting answer carries the agreement's title, read as the token's firm (an uploaded document's own, the retainer's \"Retainer agreement\")",
    /document: what, title: await this\.title\(f\),/.test(door) && /foSigningDocument\.findFirst\(\{ where: \{ firmId: f\.firmId, id: f\.request\.documentId \}/.test(door) && /RETAINER_TITLE/.test(door));
  const page = web("modules/front-office/public-sign/sign-page.tsx"), frame = web("modules/front-office/public-sign/frame.tsx");
  ok("QA-1431 WIRED: the waiting page shows the title under its heading and names its tab with signTitle", /data-sign-title><bdi>\{w\.title\}<\/bdi>/.test(page) && /title=\{signTitle\(view\.w\)\} back=\{back/.test(page));
  ok("QA-1431 WIRED: opened from the portal, the foot is \"Back to your portal\", never \"Reply to … email\"", /\{back \? <footer[^\n]*data-sign-footer="portal"><Link to=\{back\}[^\n]*>Back to your portal<\/Link><\/footer>\n\s*: firm && reply \? <footer/.test(frame));
}

process.exit(summary() ? 1 : 0);
