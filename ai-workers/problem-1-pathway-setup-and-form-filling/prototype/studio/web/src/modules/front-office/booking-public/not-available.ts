// QA-1347 part (a) (IR-12 BR-6, a way on; EXPERIENCE, know where you are): the booking pages' answer to an address that
// names no firm or no meeting type. Pure (no React), so its rule is checked without a browser (tests/check_minor_batch_k.ts).

/** A booking address that finds no firm or meeting type is not a dead end: what to do, and one way on. */
export const NOT_AVAILABLE_WHY = "The link may be old or mistyped. Ask the firm for its booking link.";
export const NOT_AVAILABLE_HOME = "Go to the home page";

