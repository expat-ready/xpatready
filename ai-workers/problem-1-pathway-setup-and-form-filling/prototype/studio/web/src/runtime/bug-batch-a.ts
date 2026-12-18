// BUG-BATCH A (P-1094, case page, C6): the rules behind the batch's Minor fixes, kept here without React so
// `tests/check_bug_batch_a.ts` reads each one without a server. Each export names its row.

import { LINK_WORDS } from "../../../contracts/person-link.ts";

// ---- QA-358
const OFFICER_CONFIRM = / and is confirmed before filing \(the officer's "Confirm section"\)| and waits for the officer's "Confirm section"/;
/** QA-358: on a person's own link the words under a part speak to that person and name no staff screen. An answer the
 *  principal (or, after Make principal, the client) gave for them says who gave it and that they keep or change it; the
 *  Confirm line under the field already names that person. Other words lose only their staff-screen aside. */
export function linkAnswerWords(why: string): string {
  if (/^Answered by the (principal|client) for /.test(why)) return "Answered for you by the person who started the application: it fills your forms now. Keep it as your answer, or change it";
  if (why === `Waits for the officer's "Confirm section"`) return "The firm checks it before filing";
  return why.replace(OFFICER_CONFIRM, "");
}

// ---- QA-360
/** QA-360 (1): the officer's "Own links and privacy" row speaks to staff, never the dead-link page's words for the person
 *  holding the link ("Ask whoever sent it for a new one": staff are often the sender). */
export function officerLinkWhy(why: string): string {
  // Review round 1, finding 1: a link ended because the person is not an adult cannot be sent again (no Send on that row).
  if (why === LINK_WORDS.notAdult) return "This link no longer works: the person cannot have their own link (under 18, or no date of birth).";
  return why
    .replace(/ Ask whoever sent it for a new one\.$/, " Send a new link to let them answer on their own again.")
    .replace(/ Use the newest email\.$/, " Only the newest link works.");
}

// ---- QA-407
/** QA-407: one time zone for one approval. Ready to file's record line and the Representative's review show the same
 *  moment in the same words: Toronto, the database's zone, as the server's words ("8 Nov") read them. */
export const torontoWhen = (at: string) =>
  new Date(at).toLocaleString("en-CA", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Toronto" });
