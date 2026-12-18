// MINOR-BATCH-K (bulk Minor lane K, navigation and links; the tech lead's brief of 17 Dec): the rules of the Minor fixes
// of this lane, read without a server: a FIX line and a fail-side line per row; WIRED lines read the screen's source and
// fail on main 9787a65dd2's screen files (the PR's Mutation line). The rows' own replays on an isolated copy (qa's check_stray_addresses_1216.cjs for QA-1347's /book addresses,
// tests/qa/m3-ui-1214/probe-a4-dblclick.cjs for QA-1291) are in the PR body. No server, no database, no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_minor_batch_k.ts
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { NOT_AVAILABLE_HOME, NOT_AVAILABLE_WHY } from "../web/src/modules/front-office/booking-public/not-available.ts";
import { guardRepeatLinkClicks, isRepeatLinkClick } from "../web/src/components/link-clicks.ts";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const src = (p: string) => readFileSync(fileURLToPath(new URL(`../web/src/${p}`, import.meta.url)), "utf8");

// ---- QA-1347 part (a): /book, an unknown firm or meeting type: one bare sentence, no way on. Part (b), the portal of a
// firm that does not exist, is left for the tech lead's ruling (review round 1, finding 1): the open branding read's 404
// also answers for a firm on hold, whose clients must keep their Sign in.
{
  const s = src("modules/front-office/booking-public/frame.tsx");
  const gate = s.slice(s.indexOf("export function Gate"));
  ok("QA-1347 FIX: the not-available page says what to do and offers one way on", /Ask the firm for its booking link/.test(NOT_AVAILABLE_WHY) && NOT_AVAILABLE_HOME === "Go to the home page", { NOT_AVAILABLE_WHY, NOT_AVAILABLE_HOME });
  ok("QA-1347 WIRED: Gate's 404 draws the sentence, the why line and the home link (keeps data-public-state=\"not-found\" and its h1)",
    /p\.status === 404 \? <>.*NOT_AVAILABLE_WHY.*<Link to=\{homePageHref\(\)\}.*NOT_AVAILABLE_HOME/s.test(gate) && /data-public-state=\{p\.status === 404 \? "not-found"/.test(gate));
  ok("QA-1347 fail side: a 429 or another failure keeps its own sentence and no home link", /p\.status === 429 \? TRY_LATER/.test(gate) && (gate.match(/data-not-available-home/g) ?? []).length === 1);
}

// ---- QA-1291: a double click on Home's "Leads" opens a second page
{
  const inLink = { closest: (sel: string) => (sel === "a[href]" ? { tagName: "A" } : null) };
  const notLink = { closest: () => null };
  ok("QA-1291 FIX: the second (and third) click of a quick run on a link is a repeat", isRepeatLinkClick(2, inLink) && isRepeatLinkClick(3, inLink));
  ok("QA-1291 fail side: a single click, a keyboard Enter (detail 0), and a double click on a button or text are not touched",
    !isRepeatLinkClick(1, inLink) && !isRepeatLinkClick(0, inLink) && !isRepeatLinkClick(2, notLink) && !isRepeatLinkClick(2, null));
  // The guard itself, with a fake document: it listens in the capture phase and stops a repeat before anyone else sees it.
  type FakeClick = { detail: number; target: unknown; prevented: boolean; stopped: boolean; preventDefault(): void; stopPropagation(): void; stopImmediatePropagation(): void };
  let listener: ((e: FakeClick) => void) | null = null, capture = false;
  const fakeDoc = { addEventListener: (type: string, fn: (e: FakeClick) => void, opts?: boolean) => { if (type === "click") { listener = fn; capture = opts === true; } } };
  guardRepeatLinkClicks(fakeDoc as unknown as Pick<Document, "addEventListener">);
  const fire = (detail: number, target: unknown) => { const e: FakeClick = { detail, target, prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopPropagation() { /* not enough: the workspace's listener is on the same document */ }, stopImmediatePropagation() { this.stopped = true; } }; listener!(e); return e; };
  const second = fire(2, inLink), first = fire(1, inLink), onButton = fire(2, notLink);
  ok("QA-1291 FIX: the guard drops the second click on a link (default prevented, immediate propagation stopped, so the workspace's listener on the same document is not run), in the capture phase", capture && second.prevented && second.stopped, { capture, second });
  ok("QA-1291 fail side: the first click and a double click off a link go on as before", !first.prevented && !first.stopped && !onButton.prevented && !onButton.stopped);
  ok("QA-1291 WIRED: main.tsx installs the guard once, before the app renders", /guardRepeatLinkClicks\(document\);\s*\n\s*\ncreateRoot\(/.test(src("main.tsx")));
}

process.exit(summary() ? 1 : 0);
