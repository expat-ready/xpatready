// FO-12b (R1.36; AG-2-31 rules 1-3, AG-2-39 rules 2-4, 7, AG-2-56 rules 3, 6, 7, 14): the front office's four lead
// recipes on PF-20's registry, and the two firm timings they read. Each recipe starts from its own event (service.ts):
//   * fo.new_lead       on from the start: the thanks email (a SERVICE message, AG-2-56 rule 7, BUILD-15) to a lead from
//                       the unattended door (the web form; no possible match), at once. The "Call now" task and the reply
//                       reminder (AG-2-56 rules 2, 10-18) are FO-12b part 2.
//   * fo.no_show        off: on `booking.no_show`, an offer to book again, then one follow-up.
//   * fo.going_cold     off: on the going-cold mark (going-cold.ts), a check-in, then one more.
//   * fo.post_consult   off: on `booking.completed`, a thank-you with next steps, then one follow-up.
// The last three are MARKETING after their first message (AG-2-31 rule 1: "closer to marketing"; §10 marketing steps need
// consent), so the gate checks the person's consent at send time. Every wording and wait is Sample, the firm's to change
// (rule 2; the engine's editStep). English only in Release 1 (AG16-88).
import { z } from "zod";
import type { AutomationRegistry, RecipeDef } from "../../../platform/automation/registry.ts";
import { registerSetting } from "../../../platform/settings.ts";

export const RECIPE = { NEW_LEAD: "fo.new_lead", NO_SHOW: "fo.no_show", GOING_COLD: "fo.going_cold", POST_CONSULT: "fo.post_consult" } as const;
const DAY = 24 * 60;

/** Unconfirmed (AG-2-39 rule 4, AG-2-91 rule 6: "the key AG-16 sets for the Timings screen" is not named): Owner and Admin's
 *  firm-capability key, as "How new leads are shared" (FO-10 part 2). */
export const TIMINGS_KEY = "agent/firm-capability:manage";
/** AG-2-39 rules 2, 4 (AG02-D7(3)): open days with no activity before the going-cold mark shows. Default 7. */
export const GOING_COLD_DAYS = registerSetting({
  key: "front_office.going_cold_open_days", ownerModule: "front-office", changePermission: TIMINGS_KEY,
  description: "Going cold: open days with no activity before an open lead or active prospect shows the mark (AG-2-39): default 7.",
  schema: z.number().int().min(1).max(365), default: 7,
});
/** AG-2-91 rule 6 (AG02-D8(4)): marketing messages a person may get in a window of days from Message many. Sample 1 per 7 days. */
export const MARKETING_FREQUENCY = registerSetting({
  key: "front_office.marketing_frequency", ownerModule: "front-office", changePermission: TIMINGS_KEY,
  description: "Message many's frequency limit (AG-2-91 rule 6): marketing messages per person in a window of days. Sample: 1 per 7 days.",
  schema: z.strictObject({ messages: z.number().int().min(1).max(50), days: z.number().int().min(1).max(90) }), default: { messages: 1, days: 7 },
});

export const LIBRARY: RecipeDef[] = [
  { module: "fo", key: RECIPE.NEW_LEAD, label: "New lead: thanks email", defaultOn: true,
    description: "When a lead arrives by the web form, the lead gets the firm's thanks email at once (a receipt, never an offer).",
    steps: [{ delayMinutes: 0, class: "SERVICE", subject: "Thank you for your enquiry (Sample)",
      body: "Thank you for contacting us. We have your enquiry and a member of our team will be in touch shortly to talk about next steps. (Sample wording: your firm can change it.)" }] },
  { module: "fo", key: RECIPE.NO_SHOW, label: "No-show recovery", defaultOn: false,
    description: "When the host marks a consultation No-show, the person is offered a new time, then reminded two days later.",
    steps: [
      { delayMinutes: 60, class: "SERVICE", subject: "We missed you today (Sample)", body: "We are sorry we missed you at your consultation. You can book a new time whenever suits you. (Sample)" },
      { delayMinutes: 2 * DAY, class: "MARKETING", subject: "Still interested in talking? (Sample)", body: "If you would still like to talk about your plans, book a time and we will be glad to help. (Sample)" },
    ] },
  { module: "fo", key: RECIPE.GOING_COLD, label: "Going-cold follow-up", defaultOn: false,
    description: "When an open lead or active prospect shows Going cold, the person gets a check-in, then one more a week later.",
    steps: [
      { delayMinutes: 0, class: "MARKETING", subject: "Checking in on your plans (Sample)", body: "We wanted to check in on your plans. If you would like to talk, reply or book a time. (Sample)" },
      { delayMinutes: 3 * DAY, class: "MARKETING", subject: "Can we help? (Sample)", body: "If now is not the right time, that is fine. We are here when you are ready. (Sample)" },
      { delayMinutes: 7 * DAY, class: "MARKETING", subject: "One last note from us (Sample)", body: "This is our last note for now. Reply any time if you would like to talk. (Sample)" },
    ] },
  { module: "fo", key: RECIPE.POST_CONSULT, label: "Post-consult follow-up", defaultOn: false,
    description: "When the host marks a consultation Attended, the person gets a thank-you with next steps, then a follow-up.",
    steps: [
      { delayMinutes: 2 * 60, class: "SERVICE", subject: "Thank you for meeting with us (Sample)", body: "Thank you for your consultation today. We will be in touch about the next steps we discussed. (Sample)" },
      { delayMinutes: 3 * DAY, class: "MARKETING", subject: "Your next steps (Sample)", body: "If you have questions about the next steps, reply and we will help. (Sample)" },
    ] },
];

/** Registers the four recipes once (a second start in one process registers nothing new; a key registered by another
 *  module still stops the start-up, the registry's own rule). */
export function registerLibrary(registry: AutomationRegistry): void {
  for (const r of LIBRARY) if (!registry.has(r.key)) registry.register(r);
}
