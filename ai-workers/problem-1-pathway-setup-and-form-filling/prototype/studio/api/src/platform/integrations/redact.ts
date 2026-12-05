// PF-119 part 1: an outside service's error in words we may show to our own staff (SA-08 §3.2's "last error"), never a
// secret, an address with credentials, an email or other personal data. Applied before the words are stored.
const CREDENTIAL_URL = /\b[a-z][a-z0-9+.-]*:\/\/\S*@\S*/gi;   // breaker m5: a password may hold "/"
const EMAIL = /[^\s<>()[\]"',;:]+@[^\s<>()[\]"',;:]+\.[a-z0-9]{1,}/gi;   // also user@10.0.0.1
/** Provider key prefixes (Stripe sk_/rk_/pk_/whsec_, AWS access keys) and any long run of key characters. */
const KEY_SHAPED = /\b(?:(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9]+|whsec_[A-Za-z0-9]+|A(?:KIA|SIA)[A-Z0-9]{12,}|[A-Za-z0-9+/_=-]{32,})/g;
/** Review I4: AWS resource names (they carry the account id), IP addresses, bearer tokens, Stripe object ids, file paths. */
const ARN = /\barn:aws[a-z-]*:[^\s"',;]*/gi;
// IPv6: the full eight groups, or any form with "::" (review r2 n3: never a clock time such as 12:00:05).
const IP = /\b(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?\b|\b(?:[0-9a-f]{1,4}:){7}[0-9a-f]{1,4}\b|(?<![\w:])[0-9a-f]{0,4}(?::[0-9a-f]{1,4})*::(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4})*)?(?![\w:])/gi;
const BEARER = /\b(?:Bearer|Basic)\s+\S+|\b(?:password|passwd|pwd|secret|token|api[_-]?key)\s*[=:]\s*\S+|\beyJ[A-Za-z0-9_-]{8,}(?:\.[A-Za-z0-9_-]+){1,2}|\b[0-9a-f]{20,}\b/gi;
const ENCODED_EMAIL = /[^\s]*%40[^\s]*/gi;
const STRIPE_ID = /\b(?:acct|cus|sub|in|pi|ch|pm|seti|price|prod|cs|evt|re|po|tr)_[A-Za-z0-9]{6,}/g;
const PATH = /(?:[A-Za-z]:)?(?:[\\/][\w.-]+){2,}/g;
const MAX = 300;
/** Breaker m1: the patterns run on at most this many characters (they slow sharply on long text); n1: bidi, zero-width and
 *  C1 controls go too, so nothing hides inside a key. */
const SCAN = 600;
const CONTROL = /[\u0000-\u001f\u007f-\u009f]+/g;
const INVISIBLE = /[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]+/g;   // removed, not spaced: a key stays one word

export function redact(words: string): string {
  const one = Array.from(String(words).slice(0, SCAN * 2)).slice(0, SCAN).join("").replace(INVISIBLE, "").replace(CONTROL, " ");
  const out = one.replace(CREDENTIAL_URL, "[address hidden]").replace(EMAIL, "[email hidden]").replace(ENCODED_EMAIL, "[email hidden]").replace(ARN, "[resource hidden]").replace(BEARER, "[key hidden]").replace(KEY_SHAPED, "[key hidden]")
    .replace(STRIPE_ID, "[id hidden]").replace(IP, "[address hidden]").replace(PATH, "[path hidden]").replace(/\s+/g, " ").trim();
  const chars = Array.from(out);
  return chars.length > MAX ? `${chars.slice(0, MAX - 1).join("")}…` : out || "No words were given with the error.";
}
