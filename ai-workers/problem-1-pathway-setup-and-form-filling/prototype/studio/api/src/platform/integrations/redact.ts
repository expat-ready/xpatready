// PF-119 part 1: an outside service's error in words we may show to our own staff (SA-08 §3.2's "last error"), never a
// secret, an address with credentials, an email or other personal data. Applied before the words are stored.
const CREDENTIAL_URL = /\b[a-z][a-z0-9+.-]*:\/\/[^\s/?#@]*@[^\s]*/gi;
const EMAIL = /[^\s<>()[\]"',;:]+@[^\s<>()[\]"',;:]+\.[a-z]{2,}/gi;
/** Provider key prefixes (Stripe sk_/rk_/pk_/whsec_, AWS access keys) and any long run of key characters. */
const KEY_SHAPED = /\b(?:(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9]+|whsec_[A-Za-z0-9]+|A(?:KIA|SIA)[A-Z0-9]{12,}|[A-Za-z0-9+/_=-]{32,})/g;
const MAX = 300;

export function redact(words: string): string {
  const one = String(words).replace(/[\u0000-\u001f\u007f]+/g, " ");
  const out = one.replace(CREDENTIAL_URL, "[address hidden]").replace(EMAIL, "[email hidden]").replace(KEY_SHAPED, "[key hidden]").replace(/\s+/g, " ").trim();
  return out.length > MAX ? `${out.slice(0, MAX - 1)}…` : out || "No words were given with the error.";
}
