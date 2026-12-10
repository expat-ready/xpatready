// FO-3v part 1b (brief lead-b-briefs/FO-3v.md DW7; AG-4-58 rules 2-4, AG-4-59, AG-16-73): the shapes and words of
// My account → Video. The server (api/src/front-office/booking/video/service.ts) owns every rule; this file only reads
// its answer and repeats its words, so a test reads it in Node. No imports but zod.
import { z } from "zod";

export const SOURCES = ["CALENDAR", "ZOOM", "MY_LINK"] as const;
export const VideoView = z.object({
  myMeetingLink: z.string().nullable(),
  sourceChoice: z.enum(SOURCES).nullable(),
  sources: z.array(z.enum(SOURCES)),
  zoomAvailable: z.boolean(),
  calendarAvailable: z.boolean(),
});
export type VideoView = z.infer<typeof VideoView>;

export const SOURCE_WORDS: Record<(typeof SOURCES)[number], string> = { CALENDAR: "Meet or Teams (from your calendar)", ZOOM: "Zoom", MY_LINK: "My meeting link" };

export const WORDS = {
  title: "Video",
  intro: "The link your clients get for Video bookings you host. Only you can change it.",
  label: "My meeting link",
  hint: "One link starting with https://, such as your Zoom, Meet or Teams room.",
  /** AG-4-58 rule 2; the server's words (VIDEO_WORDS.link), shown on the field when it refuses. */
  invalid: "Enter a full link starting with https://",
  use: "Use for my video bookings",
  noSource: "You have no video link yet. Video bookings you host say \"Your join link will follow.\" until you add one.",
  saved: "Your meeting link was saved.",
  cleared: "Your meeting link was cleared.",
  unchanged: "Nothing to save: the link is the same.",
  nothingToClear: "You have no meeting link saved.",
  confirmClear: "Remove your meeting link?",
  confirmClearDetail: "Video bookings you host will say \"Your join link will follow.\" until you add one.",
} as const;

/** A looser first check than the server's (only AG-4-58 rule 2's https and 2,048 characters), so an obvious mistake is
 *  named on the field before a request; the server checks the rest and its answer is the one that counts. "" clears. */
export const looksLikeLink = (s: string) => s === "" || (s.length <= 2048 && /^https:\/\/[^\s]+$/.test(s));
