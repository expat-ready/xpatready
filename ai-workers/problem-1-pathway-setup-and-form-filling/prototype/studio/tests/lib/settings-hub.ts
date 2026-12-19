// ADOPT-13 (concept product/screens/adopt-13-settings-hub §8, §9 Q1 (A)): the firm settings moved off the staff side menu into
// the settings hub at /platform/settings; the side menu keeps one "Settings" entry. The checks that found a firm entry in the
// side menu reach it here instead: a person sees a section's entry when the hub lists it (the same visibleSections rule).
import type { Locator, Page } from "playwright";
import shell from "./shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { visibleAccountSection, openAccountSection } = shell;

export const SETTINGS = "/platform/settings";
/** The side menu's "Settings" entry as shown (the wide column; below 768 px only while the phone menu drawer is open, UI-4b). */
export const settingsEntry = (p: Page): Locator => visibleAccountSection(p, SETTINGS);
/** A section's entry on the hub page. */
export const hubItem = (p: Page, path: string): Locator => p.locator(`[data-settings-hub] [data-settings-section="${path}"]`);

/** Opens the hub by the side menu's "Settings" entry, as a person does (below 768 px: "Open menu", then the entry in the
 *  drawer, UI-4b), and waits for its list. */
export async function openHub(p: Page): Promise<void> {
  await openAccountSection(p, SETTINGS);
  await p.waitForURL((u) => new URL(u).pathname === SETTINGS, { timeout: 30_000 });
  await p.locator("[data-settings-hub]").waitFor({ timeout: 60_000 });
}

/** Opens a section the way a person does: Settings in the side menu, then its entry on the hub. */
export async function openFromHub(p: Page, path: string): Promise<void> {
  await openHub(p);
  await hubItem(p, path).click();
  await p.waitForURL((u) => new URL(u).pathname === path, { timeout: 30_000 });
}

/** How many entries for this section the hub shows the signed-in person (0 or 1). Opens the hub by its address. */
export async function hubHas(p: Page, path: string): Promise<number> {
  await p.goto(new URL(SETTINGS, p.url()).href);
  await p.locator("[data-settings-hub]").waitFor({ timeout: 60_000 });
  return hubItem(p, path).count();
}

/** On a hub section's own page: how many entries for this section the hub's menu holds for the signed-in person (0 or 1).
 *  The menu is in the page at every width (shown from 1280 px), so this reads the key rule without leaving the page. */
export async function sectionMenuHas(p: Page, path: string): Promise<number> {
  // Review N7: a 0 means "no entry", never "no menu": the hub's menu must be drawn on this page.
  if (!(await p.locator("[data-settings-menu]").count())) throw new Error(`sectionMenuHas(${path}): no settings hub menu on ${p.url()}`);
  return p.locator(`[data-settings-menu] [data-settings-section="${path}"]`).count();
}

/** Moves to another section by a menu, as a person does: the hub's menu beside the page when it is shown (1280 px and
 *  wider, on a hub section), else Settings in the side menu, then the section on the hub. */
export async function goSection(p: Page, path: string): Promise<void> {
  const beside = p.locator(`[data-settings-menu] [data-settings-section="${path}"]`);
  if (await beside.isVisible()) { await beside.click(); await p.waitForURL((u) => new URL(u).pathname === path, { timeout: 30_000 }); }
  else await openFromHub(p, path);
}
