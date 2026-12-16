// Whether a citation's words state a number (G1 BR-3, C5.4): moved whole from engine/source-register.ts (which re-exports
// both functions) for QA-908 (#5766, Lead 53). A leaf with no imports: the demo's streams step (start.sh →
// tools/provincial-streams-load.ts) uses it, and start.sh must not reach the contract graph (select-suites, P-376 (7)).
const text = (x: unknown) => (typeof x === "string" ? x.trim() : "");

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** Whether a quote states a value in digits (M4 scaffolding; decision 4): a number as its own digits ("18 years", not
 *  "180" or "eighteen"), a date as IRCC writes it with its day and year in digits ("November 1, 2024", "1 November
 *  2024") or as its ISO text. */
export function statesInDigits(quote: unknown, value: string): boolean {
  const q = text(quote);
  if (!q || !value) return false;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (iso) {
    const [y, m, d] = [iso[1], MONTHS[Number(iso[2]) - 1], String(Number(iso[3]))];
    return q.includes(value) || new RegExp(`\\b${m}\\s+${d},?\\s+${y}\\b`).test(q) || new RegExp(`\\b${d}\\s+${m},?\\s+${y}\\b`).test(q);
  }
  // Review MJ-R2 on #587: official pages write thousands in groups ("$14,690", "CAN$1,085", "1 000"), and fees often
  // with cents ("$1,085.00"). The integer part may carry one group mark between groups of three; a whole number may
  // end ".0" or ".00". Never a digit, a group or a decimal part around it ("14,6900", "1469" in "14,690", "14" in "14 690").
  // Devin on #587: a negative threshold keeps the same edges (-10 never in "-100"); any other shape is matched whole,
  // never as a piece of a longer number or word.
  const num = /^(-?)(\d+)(\.\d+)?$/.exec(value);
  if (!num) return new RegExp(`(?<![\\w.,-])${value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w]|[.,]\\d)`).test(q);
  const G = "[,\\u0020\\u00a0\\u2009\\u202f]";
  const groups: string[] = [];
  for (let i = num[2].length; i > 0; i -= 3) groups.unshift(num[2].slice(Math.max(0, i - 3), i));
  const body = (num[1] ? "[-\\u2212]" : "") + groups.join(`${G}?`) + (num[3] ? num[3].replace(".", "\\.") : "(?:\\.00?)?");
  // Review r3-1 on #587: a mark before the number makes it a group only when its first group has three digits and a
  // group of one to three digits stands before the mark ("14 690", never "IMM 5707 18" or "within 30 60 days").
  const tail = groups[0].length === 3 && !num[1] ? `(?<!(?:^|[^\\d.,])\\d{1,3}${G})` : "";
  return new RegExp(`(?<![\\d.,])${tail}${body}(?![\\d]|[.,]\\d|${G}\\d{3}(?!\\d))`).test(q);
}

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
/** A whole number from 1 to 99 in English words ("five", "ninety", "twenty-one"); null outside that range. */
function inWords(value: string): string | null {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 99) return null;
  return n < 20 ? ONES[n] : n % 10 ? `${TENS[Math.floor(n / 10)]}[- ]${ONES[n % 10]}` : TENS[n / 10];
}
/** Devin on #587 (BR-3, concept §5 "Copy the words that state the number"): whether a citation's words state this
 *  number, in digits (as statesInDigits) or, for a whole number from 1 to 99, in English words ("five years", "ninety
 *  days", "twenty-one"), which IRCC often writes. A quote for another number never sources this one. */
export function statesValue(quote: unknown, value: string): boolean {
  if (statesInDigits(quote, value)) return true;
  const w = inWords(value);
  if (!w) return false;
  // Devin on #587: the whole written number, never part of a bigger one: "twenty-one" never states 20, "five hundred"
  // or "twenty-five" never state 5 (no number word joined before or after it by a hyphen or a space). "and" joins a
  // compound only after hundred/thousand/million ("one hundred and five"); in a range ("between two and five years")
  // it separates two numbers, so the five there is stated.
  const NUM = `(?:${[...ONES.slice(1), ...TENS.slice(2), "hundred", "thousand", "million"].join("|")})`;
  return new RegExp(`(?<!\\b${NUM}[-\\s]+)(?<!\\b(?:hundred|thousand|million)\\s+and\\s+)\\b${w}\\b(?![-\\s]+${NUM}\\b)`, "i").test(text(quote));
}
