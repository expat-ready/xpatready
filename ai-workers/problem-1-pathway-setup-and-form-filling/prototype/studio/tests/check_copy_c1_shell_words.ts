// UI-SHELL-POLISH copy batch C-1 "Shell and menu words" (screens/UI-SHELL-POLISH/copy-audit.md §5; concept #7537, addenda
// #7559): each string the batch changes reads the audit's proposed words, and the old words are gone from its file. Pure:
// reads the source files and imports two word modules; no server, no database; US$0. Files an open PR held when the batch
// was built (platform/frame.tsx, components/frame.tsx, components/workspace.tsx, settings/support-page.tsx) are not read.
//   tsx studio/tests/check_copy_c1_shell_words.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { recorder } from "./runtime/api.ts";
import { ACCOUNT_SECTIONS } from "../web/src/modules/platform/account-sections.ts";
import { MATCHED_WORDS, WORDS } from "../web/src/modules/platform/find/find-words.ts";

const { ok, summary } = recorder();
const WEB = join(import.meta.dirname, "..", "web", "src");
const read = (p: string) => readFileSync(join(WEB, p), "utf8");
const label = (path: string) => ACCOUNT_SECTIONS.find((s) => s.path === path)?.label;

// Menu entries (account-sections.ts)
ok("C-1 row 1: the My account entry reads \"Help and support\" (\"and\", not \"&\")", label("/platform/support") === "Help and support", label("/platform/support"));
ok("C-1 row 8: the entry reads \"Unmatched emails\"", label("/platform/unmatched") === "Unmatched emails", label("/platform/unmatched"));
ok("C-1 row 9: the own licence entry reads \"My licence\", beside the firm's \"Licences\"", label("/account/licence") === "My licence" && label("/platform/licences") === "Licences", [label("/account/licence"), label("/platform/licences")]);
ok("C-1 fail side: no menu entry holds \"&\"", ACCOUNT_SECTIONS.every((s) => !s.label.includes("&")), ACCOUNT_SECTIONS.filter((s) => s.label.includes("&")).map((s) => s.label));

// The "?" panel (help-button.tsx)
const help = read("modules/platform/settings/help-button.tsx");
ok("C-1 row 5: the panel says \"We answer in Help and support.\", the ticket-sent line \"We'll answer in Help and support.\"",
  help.includes('description="Tell us what you need. We answer in Help and support."') && help.includes("We'll answer in Help and support.") && !help.includes("Help & support"));
ok("C-1 row 6: the panel says \"We'll tell the team which page you were on.\" and shows no address (the path stays on data-raise-page, sent with the ticket)",
  help.includes("We'll tell the team which page you were on.") && !help.includes("We'll note the page you're on") && !/<code[^>]*data-raise-page/.test(help) && /data-raise-page=\{page\}/.test(help) && /form\.set\("page", page\)/.test(help));

// Not found, error page, route boundary
const nf = read("components/not-found-page.tsx");
ok("C-1 row 25: the not-found crumb reads \"Page not found\", the heading's words; never \"No such page\"",
  /useWhere\(\[\{ label: "Page not found" \}\]/.test(nf) && !nf.includes('"No such page"'));
const rb = read("components/ui/route-boundary.tsx");
ok("C-1 row 26: a page that fails in its frame says \"This page did not load. Try again, or choose another page from the menu.\"",
  rb.includes('description="This page did not load. Try again, or choose another page from the menu."') && !rb.includes("Something went wrong"));
const ep = read("components/error-page.tsx");
ok("C-1 row 27: the tab-wide error page says \"This page did not load. Reload it. Your other open items are as you left them.\"",
  ep.includes(">This page did not load. Reload it. Your other open items are as you left them.<") && !ep.includes("Something went wrong"));

// Hold banner (trial-banner.tsx)
const tb = read("modules/platform/trial-banner.tsx");
ok("C-1 row 28: the hold banner says the Owner or an Admin \"can fix this in Plan and billing\"",
  tb.includes("Your firm's Owner or an Admin can fix this in Plan and billing.") && !tb.includes("sort it out"));

// Find box (find-words.ts)
ok("C-1 row 29: the find box's name reads \"Find a person, company or case\"", WORDS.label === "Find a person, company or case", WORDS.label);
ok("C-1 row 30: its placeholder reads \"Find a person or case\"", WORDS.placeholder === "Find a person or case", WORDS.placeholder);
ok("C-1 row 31: its empty line reads \"No matches. Try an email, phone or case number.\"", WORDS.empty === "No matches. Try an email, phone or case number.", WORDS.empty);
ok("C-1 row 32: a number match reads \"Case number\"", MATCHED_WORDS.NUMBER === "Case number", MATCHED_WORDS.NUMBER);
ok("C-1 fail side: no find word says \"file\"", ![WORDS.label, WORDS.placeholder, WORDS.empty, ...Object.values(MATCHED_WORDS)].some((w) => /\bfile\b/i.test(w)));

// App.tsx
const app = read("App.tsx");
ok("C-1 row 18: a staff page not found offers \"Go to Home\", never \"Back to Home\"", app.includes('<NotFoundBody back={{ to: "/home", label: "Go to Home" }} />') && !app.includes("Back to Home"));
ok("C-1 row 19: Content's side menu names the staff Home \"Home\", never \"Staff home\"", app.includes('<NavItem to="/home" label="Home"') && !app.includes("Staff home"));

process.exit(summary() ? 1 : 0);
