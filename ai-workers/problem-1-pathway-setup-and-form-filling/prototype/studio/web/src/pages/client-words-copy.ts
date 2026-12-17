// QA-1163 (PL-16c-1 client wording panel): the words the panel shows, pure so a test can read them without a browser.
/** The day a wording was accepted, in the team's date ("13 Dec 2026", P-407), never the browser's locale ("12/13/2026"). */
export const acceptedDay = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "a date not known" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).replace("Sept", "Sep"); };
/** What the panel says the client reads: the stored wording (what clients get), and the typed box only as a preview of
 *  a change, labelled so; after a refusal the box still holds the refused words, which never read as the client's. */
export const clientReads = (stored: string, typed: string): { reads: string; preview: string | null } => {
  const t = typed.trim();
  return { reads: stored, preview: t && t !== stored ? t : null };
};
