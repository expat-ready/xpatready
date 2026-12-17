// QA-1347 (IR-12 BR-6, a way on; EXPERIENCE, know where you are): the public pages' answers to an address that names no
// firm or no meeting type. Pure (no React), so its rule is checked without a browser (tests/check_minor_batch_k.ts).

/** A booking address that finds no firm or meeting type is not a dead end: what to do, and one way on. */
export const NOT_AVAILABLE_WHY = "The link may be old or mistyped. Ask the firm for its booking link.";
export const NOT_AVAILABLE_HOME = "Go to the home page";

/** The open branding read answers 404 only when no active firm has this key (a firm with no brand set answers ExpatReady's
 *  neutral one), so a 404 there means the address names no firm: its portal pages show Page not found, not a
 *  working-looking Sign in form with no firm on it. A lost network (0), a rate limit or a server fault is not "missing". */
export const brandMissing = (error: unknown) => !!error && (error as { status?: number }).status === 404;
