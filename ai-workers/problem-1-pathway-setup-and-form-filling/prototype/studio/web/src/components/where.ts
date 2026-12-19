// BK-3 (P-447 (2)): the "where am I" line's words for every address, with no imports, so a code check
// (tests/check_bk3_frame.ts) can read every route of App.tsx and runtime/cases.tsx through it without a browser.

/** Which part of the product a screen belongs to: it decides the header's words, the line's start and the other area. */
export type Area = "studio" | "cases" | "client" | "outside";
export type Crumb = { label: string; to?: string; place?: string; title?: string; className?: string };
/** back: where Back goes; undefined = the nearest crumb above this page that links somewhere; null = no Back (an area's first page). */
export type Where = { crumbs: Crumb[]; back?: { to: string; label: string } | null };

const HOME = { to: "/content", label: "Content" };
const LIBRARY: Record<string, string> = { fields: "Fields", sections: "Sections", documents: "Document types", forms: "Forms", checks: "Checks", rules: "Rules" };
const REVIEW_ITEM: Record<string, string> = { proposals: "Proposals", change: "Library change", batch: "Library items from one decision", merge: "Merge", held: "Held file", edition: "New edition", "form-fields": "Form fields" };
// UI-9: the case page's tabs are its own addresses (/cases/:id/documents …): each is named by its tab ("Cases › Case ›
// Documents"), Back to the case. /cases/:id/overview is the Overview tab. The Review tab is /findings; /review stays the run.
// Kept in step with runtime/case-tabs-rules.ts CASE_TABS by tests/check_ui9_case_tabs.ts (this file has no imports).
const CASE_TAB_PAGE: Record<string, string> = { overview: "Overview", people: "People", documents: "Documents", forms: "Forms", findings: "Review", submission: "Submission and fees", notes: "Notes" };
const CASE_PAGE: Record<string, string> = { ...CASE_TAB_PAGE, questionnaire: "Client questionnaire", eligibility: "Eligibility", review: "Review", "representative-review": "Representative's review", sheet: "Answer sheet" };

/** The line from the address alone: every route of App.tsx and runtime/cases.tsx has its words here. */
export function whereFromAddress(area: Area, path: string): Where {
  const s = path.split("/").filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch { return x; } });
  // BK-4a: the sign-in page is a first page (no Back), outside both areas.
  if (area === "outside") return s[0] === "inbox" ? { crumbs: [{ label: "Demo inbox" }], back: { to: "/cases", label: "Cases" } } : s[0] === "sign-in" ? { crumbs: [{ label: "Sign in" }], back: null }
    // IR-12 (challenge m3): the front door at `/` has no crumb (the not-found page names itself with useWhere).
    : s[0] === undefined ? { crumbs: [], back: null } : { crumbs: [{ label: "Your questions" }], back: null };
  if (area === "client") {
    // BK-3 PR 3 (challenge M2): a client page's address is not a case: a client there is refused, with no Back to a case.
    if (s[1] === "clients") return { crumbs: [{ label: "Your application" }], back: null };
    // The client's first page is their questionnaire (its heading says "Client questionnaire").
    const mine = s[1] ? { to: `/cases/${s[1]}/questionnaire`, label: "Client questionnaire" } : null;
    return s[2] === "questionnaire" || !mine ? { crumbs: [{ label: s[1] ? "Client questionnaire" : "Your application" }], back: null } : { crumbs: [{ label: mine.label, to: mine.to }, { label: s[2] ? CASE_PAGE[s[2]] ?? "No such page" : "Case" }], back: mine };
  }
  if (area === "cases") {
    // CS-K1s: /clients is the case area's other first page (no Back); a client's page names the client with useWhere.
    // CS-98s1a (FIX-7659): /clients/lmia-files/<case id> is an LMIA file, opened from a company client's page.
    if (s[0] === "clients" && s[1] === "lmia-files" && s[2] && !s[3]) return { crumbs: [{ label: "Clients", to: "/clients" }, { label: "LMIA file" }] };
    if (s[0] === "clients") return !s[1] ? { crumbs: [{ label: "Clients" }], back: null } : !s[2] ? { crumbs: [{ label: "Clients", to: "/clients" }, { label: "Client" }] } : { crumbs: [{ label: "Clients", to: "/clients" }, { label: "No such page" }] };
    if (!s[1]) return { crumbs: [{ label: "Cases" }], back: null };
    // BK-3 PR 3 (challenge M2): /cases/clients/<login> is a client page, never a case (case ids are UUIDs); the page names
    // the client with useWhere. A bare /cases/clients goes to Cases.
    if (s[1] === "clients") {
      if (!s[2]) return { crumbs: [{ label: "Cases", to: "/cases" }, { label: "Clients" }] };
      if (!s[3]) return { crumbs: [{ label: "Cases", to: "/cases" }, { label: "Client" }] };
      return { crumbs: [{ label: "Cases", to: "/cases" }, { label: "Client", to: `/cases/clients/${encodeURIComponent(s[2])}` }, { label: "No such page" }] };
    }
    const c = { label: "Case", to: `/cases/${s[1]}` };
    if (!s[2]) return { crumbs: [{ label: "Cases", to: "/cases" }, { label: "Case" }] };
    return { crumbs: [{ label: "Cases", to: "/cases" }, c, { label: CASE_PAGE[s[2]] ?? "No such page" }] };
  }
  const top = (label: string, group?: string): Where => ({ crumbs: [...(group ? [{ label: group }] : []), { label }], back: HOME });
  switch (s[0]) {
    // IR-12 BR-4: Content's home moved from `/` to `/content` (its other addresses stay).
    case "content": return s[1] ? top("No such page") : { crumbs: [{ label: "Content" }], back: null };
    case undefined: return { crumbs: [{ label: "Content" }], back: null };
    case "structure": return top("Program structure");
    case "release": return top("Review and release");
    case "start": return top("Starting points", "Demo"); // BK-5: Demo › Starting points
    case "releases": return top("Releases", "History");
    case "activity": return top("Activity", "History");
    case "review": return s[1] ? { crumbs: [{ label: "To review", to: "/review" }, { label: REVIEW_ITEM[s[1]] ?? "No such page" }] } : top("To review");
    case "ai": return s[1] ? { crumbs: [{ label: "History" }, { label: "AI work", to: "/ai" }, { label: "AI run" }] } : top("AI work", "History");
    case "library":
      if (s[1] === "fields" && s[2]) return { crumbs: [{ label: "Shared library" }, { label: "Fields", to: "/library/fields" }, { label: "Field" }] }; // its name once the page has it (useWhere)
      return LIBRARY[s[1]] ? top(LIBRARY[s[1]], "Shared library") : top("No such page");
    case "c":
      if (s[2] === "jobs") return { crumbs: [{ label: "Content", to: "/content" }, { label: "Combination", to: `/c/${s[1]}` }, { label: "AI work" }] };
      return { crumbs: [{ label: "Content", to: "/content" }, { label: "Combination" }] };
    default: return top("No such page");
  }
}

/** Where Back goes: the page's own choice, else the nearest crumb above the page that links somewhere; null on an area's first page. */
export function backOf(w: Where): { to: string; label: string } | null {
  if (w.back !== undefined) return w.back;
  const above = [...w.crumbs.slice(0, -1)].reverse().find((c) => c.to);
  return above ? { to: above.to!, label: above.label } : null;
}

/** UI-1b: the staff menu's group words (modules/platform/nav-config.ts NAV_GROUPS). They are written here, not imported, so
 *  the frame keeps the menu config out of every page's first load (check_adopt04_chunks.ts); check_ui1b_crumbs_browser.ts
 *  fails when the two lists differ. */
export const MENU_GROUPS: ReadonlySet<string> = new Set(["Work", "Clients and cases", "Corporate", "Firm", "My account"]);
/** An area's own name at the head of its trail (the Sales frame's "Sales", sales-frame.tsx) is not a page either: it opens Leads,
 *  which has its own name. */
export const AREA_WORDS: ReadonlySet<string> = new Set(["Sales"]);

/** UI-1b (UI-SHELL-POLISH concept §2.3, §13 G8; P-1079; Carbon breadcrumb [C3]): the crumbs a page shows are its parents
 *  only. The title names the current page, so the last crumb goes when it is the page itself (it links nowhere); a menu
 *  group (`groups`: "Work", "Clients and cases"; and any crumb that links nowhere, "Shared library", "History") is not a
 *  page, and a crumb linking to this very address adds nothing, so neither is drawn. A top-level page is left with none.
 *  A combination's levels all link: each is a parent and stays, but the last when it has the title's words (`title`). */
export function parentsOf(crumbs: Crumb[], pathname: string, groups: ReadonlySet<string> = MENU_GROUPS, title?: string): Crumb[] {
  const above = crumbs.length && !crumbs[crumbs.length - 1].to ? crumbs.slice(0, -1) : crumbs;
  const bare = (x: string) => x.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  const here = bare(pathname);
  const kept = above.filter((c) => !!c.to && c.to !== pathname && !(bare(c.to) === here && !/[?#]/.test(c.to)) && !groups.has(c.label) && !AREA_WORDS.has(c.label));
  // Two crumbs may open the same address and both stay: a combination opened from the list has "Content" and "Retail" both
  // opening that list (UI-1b, check_screen01: Back to Content keeps the view). "Sales" (Sales › Leads) goes as an area word.
  const once = kept;
  // The title names the page: a last crumb with the title's own words is the page, even when it links (a combination's last
  // level opens the list filtered to it), so it goes (review round 1, I3; Carbon: "should not include the current page").
  const named = title?.trim();
  return named && once.length && once[once.length - 1].label.trim() === named ? once.slice(0, -1) : once;
}
