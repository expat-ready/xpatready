// QA-1059 (R1.5 passkeys, BR-5 on the real pool; PF-4bp part 4's staging proof "the decoy's Cognito shape and refusal
// timing (R4-1, R3-2), the decoy count at 4+"; QA-1060's open point "Cognito's live timeout is not yet read from a real
// start"): compares the request options POST /api/platform/session/passkey/start answers for a staff member who has a
// passkey (real) with those for 4 or more unknown Sample emails (decoys). Pure: no network; the staging walk
// (check_r15_staging_walk.ts) makes the calls and prints these lines, check_qa1059_decoy_probe.ts tests them.
// Nothing returned holds a challenge, a credential id or an email: key names, rpId, timeout, userVerification, counts and
// times only. Sample: TIMING_MS and MIN_DECOYS are Sample numbers, not the team's requirements.

export type Start = { status: number; ms: number; options: unknown };
export type Finding = { ok: boolean; line: string };
/** A decoy answer's median time may differ from a real one's by at most this (Sample: network jitter on a runner). */
export const TIMING_MS = 150;
/** At least this many unknown emails are asked (PF-4bp part 4: "the decoy count at 4+"). */
export const MIN_DECOYS = 4;
const B64U = /^[A-Za-z0-9_-]+$/;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const items = (o: Record<string, unknown>) => (Array.isArray(o.allowCredentials) ? o.allowCredentials : null);
const itemKeys = (o: Record<string, unknown>) => [...new Set((items(o) ?? []).map((i) => (isObj(i) ? Object.keys(i).join(",") : typeof i)))];
const show = (v: unknown) => JSON.stringify(v);

/** One line recording a real start's options without any value of the person's (no challenge, no id). */
export function realShape(o: unknown): string {
  if (!isObj(o)) return "not an object";
  const list = items(o);
  return `keys [${Object.keys(o).join(", ")}], rpId ${show(o.rpId)}, timeout ${show(o.timeout)}, userVerification ${show(o.userVerification)}, `
    + `challenge ${typeof o.challenge === "string" ? `${o.challenge.length} characters` : show(typeof o.challenge)}, `
    + `allowCredentials ${list ? `${list.length} item(s) with keys [${itemKeys(o).join(" | ")}]` : "missing"}`;
}

/** The comparison: every decoy looks as a real start does (BR-5), and answers in about the same time. */
export function compareDecoys(real: Start[], decoys: Start[], least = MIN_DECOYS): Finding[] {
  const out: Finding[] = [];
  const r = real.find((s) => s.status === 200 && isObj(s.options));
  if (!r || !isObj(r.options)) return [{ ok: false, line: `no real start answered 200 with options (answers: ${real.map((s) => s.status).join(", ") || "none"}), so nothing to compare` }];
  const ro = r.options, rKeys = Object.keys(ro).join(","), rItems = itemKeys(ro).join(" | ");
  out.push({ ok: decoys.length >= least, line: `${decoys.length} unknown email(s) asked (at least ${least})` });
  const bad: string[] = [];
  decoys.forEach((d, i) => {
    const n = `decoy ${i + 1}`;
    if (d.status !== r.status) { bad.push(`${n}: answered ${d.status}, a real start ${r.status}`); return; }
    if (!isObj(d.options)) { bad.push(`${n}: options not an object`); return; }
    const o = d.options;
    if (Object.keys(o).join(",") !== rKeys) bad.push(`${n}: keys [${Object.keys(o).join(", ")}], a real start [${rKeys.split(",").join(", ")}]`);
    for (const k of Object.keys(ro)) {
      if (k === "challenge" || k === "allowCredentials") continue;
      if (show(o[k]) !== show(ro[k])) bad.push(`${n}: ${k} ${show(o[k])}, a real start ${show(ro[k])}`);
    }
    if (typeof o.challenge !== "string" || !B64U.test(o.challenge) || o.challenge.length !== String(ro.challenge).length) bad.push(`${n}: challenge not base64url of a real one's length (${typeof o.challenge === "string" ? o.challenge.length : typeof o.challenge}, real ${String(ro.challenge).length})`);
    const list = items(o);
    if (!list || !list.length) bad.push(`${n}: allowCredentials ${list ? "empty" : "missing"}`);
    else {
      if (itemKeys(o).join(" | ") !== rItems) bad.push(`${n}: allowCredentials items with keys [${itemKeys(o).join(" | ")}], a real start's [${rItems}]`);
      if (!list.every((i) => isObj(i) && typeof i.id === "string" && B64U.test(i.id))) bad.push(`${n}: an allowCredentials id is not base64url text`);
      const rType = (items(ro) ?? []).map((i) => (isObj(i) ? i.type : undefined))[0];
      if (!list.every((i) => isObj(i) && i.type === rType)) bad.push(`${n}: an allowCredentials type is not ${show(rType)}`);
    }
  });
  out.push({ ok: !bad.length, line: bad.length ? `the decoys differ from a real start: ${bad.slice(0, 6).join("; ")}${bad.length > 6 ? ` (+${bad.length - 6} more)` : ""}` : `every decoy has a real start's keys in its order, its rpId, timeout and userVerification, a challenge of its length and allowCredentials items with its keys` });
  const ch = decoys.map((d) => (isObj(d.options) ? d.options.challenge : undefined)).filter((c): c is string => typeof c === "string");
  out.push({ ok: new Set(ch).size === ch.length && !ch.some((c) => c === ro.challenge), line: `each decoy's challenge is fresh (${new Set(ch).size} different of ${ch.length}, none the real one's)` });
  const rm = median(real.map((s) => s.ms)), dm = median(decoys.map((s) => s.ms)), diff = Math.round(dm - rm);
  out.push({ ok: decoys.length > 0 && Math.abs(diff) <= TIMING_MS, line: `answer time: real median ${Math.round(rm)} ms (${real.length}), decoy median ${Math.round(dm)} ms (${decoys.length}), ${diff >= 0 ? "+" : ""}${diff} ms (at most ${TIMING_MS} ms apart)` });
  return out;
}
