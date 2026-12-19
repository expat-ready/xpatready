// UI-5 (UI-SHELL-POLISH concept §2.3 Leads; P-1078): on Leads, Source, Views, Owner and Arrived from/to sit under the bar's
// one "Filters" button (TEAM-PATTERNS FilterLayout), shut on arrival unless the address already narrows the list. A check
// that uses them opens it first, as a person does. Leads only: Pipeline keeps its filters in view.
import type { Page } from "playwright";

export async function openLeadFilters(p: Page) {
  const toggle = p.locator("[data-lead-filters-toggle]");
  await toggle.waitFor({ timeout: 20_000 });
  if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click();
  await p.locator("[data-lead-filters]").waitFor({ timeout: 10_000 });
}
