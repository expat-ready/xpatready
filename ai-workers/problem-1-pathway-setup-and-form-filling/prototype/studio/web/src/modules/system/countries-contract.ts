// SA1-COUNTRY (R1.84, R1.19): the pure parts of our console's Country settings page, Node-checkable. GET and POST
// /api/system/countries as they answer (api/src/platform/countries/service.ts) and the page's words.
import { z } from "zod";

export const COUNTRY_VIEW_KEY = "system/country:view";
export const COUNTRY_MANAGE_KEY = "system/country:manage";

export const Country = z.object({ code: z.string(), name: z.string(), currency: z.string(), timeZone: z.string(), languages: z.array(z.string()),
  status: z.enum(["DRAFT", "ACTIVE"]), activatedAt: z.string().nullable(), activatedBy: z.string().nullable(), releasePublished: z.boolean() });
export type Country = z.infer<typeof Country>;
export const CountriesRead = z.object({ countries: z.array(Country), canActivate: z.boolean() });
export type CountriesRead = z.infer<typeof CountriesRead>;

/** A language code in words (the record keeps ISO 639-1 codes); an unknown code shows as itself. */
export const languageWords = (code: string) => { try { return new Intl.DisplayNames(["en"], { type: "language" }).of(code) ?? code; } catch { return code; } };
/** A currency code in words, e.g. "Canadian dollar (CAD)". */
export const currencyWords = (code: string) => { try { return `${new Intl.DisplayNames(["en"], { type: "currency" }).of(code) ?? code} (${code})`; } catch { return code; } };

export const COUNTRY_COPY = {
  title: "Country settings",
  titleMany: "Countries",
  lead: "The country firms sign up in. A country opens for sign-up only once it is active, and it can be activated only when a pack release is published.",
  active: "Active",
  draft: "Draft",
  activeWords: "Open for sign-up.",
  draftWords: "Not open for sign-up yet.",
  activate: (name: string) => `Activate ${name}`,
  confirmLead: (name: string) => `Firms will be able to sign up in ${name} at once. This cannot be undone here.`,
  activated: (name: string) => `${name} is active. Firms can now sign up there.`,
  noRelease: "No pack release is published yet: publish a release in the Pathway Configurator before activating.",
  releaseReady: "A pack release is published.",
  readOnly: "Only the Platform Owner can activate a country.",
  loadFailed: "Could not load the countries. Please try again.",
  saveFailed: "Could not activate. Nothing changed. Please try again.",
  none: "No country is set up yet.",
} as const;
