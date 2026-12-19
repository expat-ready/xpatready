// MAIL-LOOK (founder, 19 Dec): the words of an email whose link is also its button. Text rules, not layout: kept apart
// from email-layout.ts, whose code holds no raw numbers (check_pl10_tokens: design values come only from the token file),
// so this file's one length limit is a named constant and not hidden from that check (round 2 review, Nit 1).

/** Only an absolute http(s) address becomes a button (never javascript:, a path or a bare word). */
export const isButtonLink = (url: string): boolean => URL.canParse(url) && /^https?:$/.test(new URL(url).protocol);

/** The longest lead-in, in characters (code points, not UTF-16 units; round 3 Nit 3), that is read as a label for the link ("Open your invitation:") and so left out. */
export const LINK_LABEL_MAX = 40;

/** The text the HTML body shows when the email has an action (the button and the fallback under it carry the link). A
 *  line that is the link alone, or a label for it (at most LINK_LABEL_MAX characters, no digit), is left out; a longer
 *  sentence ending in the link keeps its words and ends with a full stop ("Set your password to sign in to <firm> on
 *  Expat Ready."). A lead-in holding a digit is never dropped, so a code stays in the words (review N1). A paragraph
 *  left empty goes. The plain-text part keeps every line. */
export function bodyWithoutLink(text: string, url: string): string {
  const label = (lead: string) => [...lead].length <= LINK_LABEL_MAX && !/\d/.test(lead);
  const line = (l: string): string | null => {
    const at = l.indexOf(url);
    if (at < 0) return l;
    const lead = l.slice(0, at).replace(/[\s:]+$/, ""), rest = l.slice(at + url.length).trim();
    if (rest || !label(lead)) return `${lead}${rest ? ` ${rest}` : /[.!?]$/.test(lead) ? "" : "."}`.trim() || null;
    return null;
  };
  return text.split(/\n{2,}/).map((p) => p.split("\n").map(line).filter((l): l is string => l !== null).join("\n")).filter((p) => p.trim()).join("\n\n");
}
