// CL-C (bug cluster C, the Shell frame; R1.80): the one place that says what a browser tab and a header call a page, an area
// and a person. The frame (components/frame.tsx) and App.tsx each built these words inline, so the firm's pages read only
// "ExpatReady" (QA-1314), the set-up area went by more than one name (QA-1303) and a person's name was cut to one letter
// at phone width (QA-1331, QA-426). Pure functions plus one hook; no package. The frame's wiring is in the CL-C PR body.
//
// Words (PRODUCT §4, P-926, P-984): on screen the app is "ExpatReady" with the area's name beside it ("ExpatReady · Content",
// "ExpatReady · Cases", "ExpatReady · Console"). The set-up module's internal name (PRODUCT §4) stays in our records only, never
// on screen, so the set-up area's one on-screen name is "Content".
import * as React from "react";

/** The app's one name on screen (BK-384, P-926). frame.tsx's APP_NAME says the same word; the wiring makes it read this one. */
export const APP_NAME = "ExpatReady";

/** Each area's one on-screen name (QA-1303: one name per module). `outside` (the firm's frame, the public pages) has none:
 *  its tabs read "<page> · ExpatReady". */
export const AREA_NAMES = { studio: "Content", cases: "Cases", console: "Console", client: null, outside: null } as const;
export type AreaKey = keyof typeof AREA_NAMES;

/** The area's on-screen name, or null where the app's name stands alone. */
export const areaName = (area: AreaKey): string | null => AREA_NAMES[area];

/** "ExpatReady · Content", or "ExpatReady" for an area with no name of its own. */
export const appTitle = (area: AreaKey): string => { const a = areaName(area); return a ? `${APP_NAME} · ${a}` : APP_NAME; };

/** The browser tab (QA-1314, QA-1303): "<page> · ExpatReady · <area>", or "<page> · ExpatReady" outside an area; the app's
 *  title alone when the page is the area's own first page, the app itself, or not known yet (empty). Spaces are tidied, so a
 *  page name never adds an empty "· ·". */
export function pageTitle(page: string | null | undefined, area: AreaKey = "outside"): string {
  const p = (page ?? "").replace(/\s+/g, " ").trim();
  const a = areaName(area);
  if (!p || p === APP_NAME || p === a || p === appTitle(area)) return appTitle(area);
  return `${p} · ${appTitle(area)}`;
}

/** Names the browser tab while the page is shown; the app's title comes back when it goes (BK-384 review I1: a page outside
 *  an area never keeps its words). `active` false (a workspace tab that is not the shown one, PF-31) leaves the tab alone. */
export function usePageTitle(page: string | null | undefined, area: AreaKey = "outside", active = true) {
  React.useEffect(() => {
    if (!active) return;
    document.title = pageTitle(page, area);
    return () => { document.title = APP_NAME; };
  }, [page, area, active]);
}

/** A person's short name for a narrow header or picker (QA-1331, QA-426): "Alex Sample" → "Alex S.". Only a person's own name
 *  is cut: `kind` "role" (a role's label standing in for a name, such as personWords' "Case Manager" or "Case Officer") always
 *  stays whole, since capital letters cannot tell a role from a name (fresh review, Important 1). A name that reads as a role
 *  ("Case officer": a later word starts lower case), one already short ("Client A") or a single word stays whole too, so two
 *  people never read alike. The full words always stay in the element's title and accessible name. */
export function shortName(full: string, kind: "name" | "role" = "name"): string {
  const words = full.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  if (kind === "role" || words.length < 2) return words.join(" ");
  if (!words.slice(1).every((w) => /^\p{Lu}/u.test(w)) || words[words.length - 1].length === 1) return words.join(" ");
  return `${words[0]} ${words[words.length - 1][0]}.`;
}
