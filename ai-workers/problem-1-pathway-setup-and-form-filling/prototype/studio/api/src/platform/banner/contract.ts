// PF-114 part 1 (R1.114; SA-12-23, SA-12-25): the platform banner's API contract, the routes and their bodies and answers.
// Part 2 (our console's Banner page, the banner in the firm frame) builds on these and nothing else (P-905).
//
// Our own staff (/api/system, PF-4s's guard; the keys of PF-115's seed, Sample names, SA-12-27):
//   GET   /api/system/banners              system/platform-config:view    → BannerList (current, scheduled, history)
//   POST  /api/system/banners              system/platform-config:manage  PublishBody → 201 StaffBannerView
//   PATCH /api/system/banners/:id          system/platform-config:manage  EditBody    → 200 StaffBannerView
//   POST  /api/system/banners/:id/end      system/platform-config:manage  EndBody     → 200 StaffBannerView ("End now")
// A firm's own staff (/api/platform, PF-4's guard, any signed-in staff member):
//   GET   /api/platform/banner                                            → FirmBannerAnswer (the banner in its window, or null)
//   POST  /api/platform/banner/:id/dismiss                                → 200 { dismissed: true }
//
// Rules the answers keep (the service, banner/service.ts, and the migration enforce them):
//   * one banner at a time: a window overlapping the current or a scheduled banner is 409 BANNER_OVERLAP, "Another banner
//     is active then", until that one is ended (SA-12 §3.8, Q17 closed); End now sets its end to the present;
//   * both messages are required, plain text, at most MESSAGE_MAX characters each (Sample); there is no link field, and a
//     URL in a message is text, never a link (SA-12-23 "No link");
//   * the end is after the start and in the future (422 naming the field); a start in the past means "starts now";
//   * severity info (the default) or warning, dismissible yes (the default) or no: the Advanced fields (SA-12 §3.11);
//   * a dismissal is per person and banner, on the server (it holds on every device); a non-dismissible banner's dismissal
//     is 409 BANNER_NOT_DISMISSIBLE;
//   * each publish, edit and end writes one line on our staff's trail with the before and the after (SA-12-25).
import { z } from "zod";

/** The two keys PF-115 part 1 seeds (the Platform Owner manages, every staff role views). */
export { PLATFORM_CONFIG_MANAGE, PLATFORM_CONFIG_VIEW } from "../platform-settings/service.ts";
/** Sample: the longest message, in characters, in each language (the requirements give none). */
export const MESSAGE_MAX = 300;
/** Sample: how far ahead a banner may end, in days (a year 9999 end promises nothing). */
export const END_MAX_DAYS = 366;
export const SEVERITIES = ["info", "warning"] as const;
export type Severity = (typeof SEVERITIES)[number];
export const OVERLAP_WORDS = "Another banner is active then";

export const BANNER_ROUTES = Object.freeze({
  staffList: "GET /api/system/banners",
  publish: "POST /api/system/banners",
  edit: "PATCH /api/system/banners/:id",
  end: "POST /api/system/banners/:id/end",
  firmRead: "GET /api/platform/banner",
  dismiss: "POST /api/platform/banner/:id/dismiss",
});

// Control and invisible format characters (bidi marks, zero-width, BOM) and lone surrogates (saved as U+FFFD otherwise:
// breaker m3); the zero-width joiner (emoji sequences) and the soft hyphen are ordinary text (breaker n2).
const ODD = /(?![\u200D\u00AD])[\p{Cc}\p{Cf}\p{Cs}]/u;
// At least one visible letter, digit, punctuation mark or symbol: a message of only joiners or soft hyphens shows an
// empty box (breaker round 2, Minor; Lead 17 on #4929).
// The Hangul fillers and the blank braille pattern are letters or symbols that draw nothing (round 3 review, Nit 1).
const VISIBLE = /(?![\u115F\u1160\u3164\uFFA0\u2800])[\p{L}\p{N}\p{P}\p{S}]/u;
const message = (lang: string) => z.string({ error: `Write the ${lang} message.` }).trim().min(1, `Write the ${lang} message.`)
  .refine((s) => [...s].length <= MESSAGE_MAX, `At most ${MESSAGE_MAX} characters.`).refine((s) => !ODD.test(s), "Write it as ordinary text.")
  .refine((s) => VISIBLE.test(s), `Write the ${lang} message.`);
export const TIME_WORDS = "a date and time with its zone, such as 2026-12-10T14:00:00Z.";
const when = (what: string) => z.iso.datetime({ offset: true, error: `The ${what}: ${TIME_WORDS}` });
const REASON = z.string({ error: "A reason is text." }).max(2000).optional();
/** STANDARDS §1 [M] optimistic concurrency: the version the caller saw; a stale one is 409 STALE_VERSION with the current. */
const SEEN = z.number({ error: "The version you saw (expectedVersion)." }).int("The version you saw (expectedVersion).").min(1, "The version you saw (expectedVersion).").max(2_147_483_647, "The version you saw (expectedVersion).");

/** POST /api/system/banners. The main fields: the two messages and the window; Advanced: severity and dismissible. */
export const PublishBody = z.strictObject({
  messageEn: message("English"),
  messageFr: message("French"),
  startAt: when("start"),
  endAt: when("end"),
  severity: z.enum(SEVERITIES, { error: "info or warning." }).default("info"),
  dismissible: z.boolean({ error: "Yes or no (true or false)." }).default(true),
  reason: REASON,
});
/** PATCH /api/system/banners/:id: any of the publish fields, and the version the caller saw. */
export const EditBody = z.strictObject({
  messageEn: message("English").optional(),
  messageFr: message("French").optional(),
  startAt: when("start").optional(),
  endAt: when("end").optional(),
  severity: z.enum(SEVERITIES, { error: "info or warning." }).optional(),
  dismissible: z.boolean({ error: "Yes or no (true or false)." }).optional(),
  expectedVersion: SEEN,
  reason: REASON,
});
/** POST /api/system/banners/:id/end ("End now"). */
export const EndBody = z.strictObject({ expectedVersion: SEEN, reason: REASON });
export type PublishInput = z.output<typeof PublishBody>;
export type EditInput = z.output<typeof EditBody>;

/** Where a banner stands at the moment of the read. */
export type BannerStatus = "scheduled" | "current" | "ended";
/** What our staff see of one banner. */
export type StaffBannerView = {
  id: string; version: number; messageEn: string; messageFr: string; severity: Severity; dismissible: boolean;
  startAt: string; endAt: string; status: BannerStatus;
  createdBy: string; createdByName: string; createdAt: string;
  /** When and by whom End now was used; null otherwise (a banner that ran to its end shows only its endAt). */
  endedAt: string | null; endedByName: string | null;
};
/** GET /api/system/banners: the current banner, the scheduled ones (soonest first), every earlier one (newest first). */
export type BannerList = { current: StaffBannerView | null; scheduled: StaffBannerView[]; history: StaffBannerView[]; canChange: boolean };
/** What a firm's staff see: the words, the kind and whether it can be dismissed. Never who wrote it, never a link. */
export type FirmBannerView = { id: string; messageEn: string; messageFr: string; severity: Severity; dismissible: boolean; endAt: string };
export type FirmBannerAnswer = { banner: FirmBannerView | null };
