// IR-1 (second track, Lead 44; design/second-track-IR-rows-2026-12-07.md "IR-1 · Demo-recording mode" and "IR-1 widened"):
// one switch for filming the product. With recording mode on, the demo chrome is hidden: "Acting as" and Simulated (the
// person picker), the Prototype pill, the Content area's Demo menu, the "Simulated people…" box, the "Stand-in" chips,
// the "(as …)" and "(simulated)" suffixes and the "Now: … (simulated)" notice. The hand-off buttons stay (named plainly),
// so the film still moves from the officer to the client.
// * On: open any page with `?recording=on` (or Demo › Recording mode). Off: `?recording=off`. Kept in this browser
//   (localStorage), so every tab and reload keeps it; the address loses the word at once, so it is never filmed.
// * Widened: off a local copy (GET /api/demo/status answers 404, DEMO-OFF) the pill, the footer box and the "Local
//   stand-in" sign-in block are gone whatever the switch says (`useDemoChrome`).
// * STAGING-RECORDING-CONFIG (P-1047, IR-1c; film path, P-1093): the switch is the same on staging (no Demo menu there:
//   staging is not a local copy) and never works on production. While the switch is on (from the address, the menu,
//   another tab or this browser's store), the app asks the open GET /api/health/ready once per page load which server
//   this is (`environment`, PF-8d); with the switch off it asks nothing (a public page sends no extra request, BR-8).
//   Only `local` (a local copy) and `test` (staging) keep the switch; any other answer (`production`, "not set", no answer, not our JSON) turns recording off in this
//   browser and clears it (fail closed). Until the answer comes, a switch already set holds, so a film on staging never
//   shows the Sample band for a moment at its start. Never on by default: off until `?recording=on` or Demo › Recording mode.
import * as React from "react";
import { useDemoOn } from "./api";

const KEY = "xr-demo-recording";
const subs = new Set<() => void>();
const read = () => { try { return localStorage.getItem(KEY) === "on"; } catch { return false; } };
let on = typeof window === "undefined" ? false : read();

/** STAGING-RECORDING-CONFIG: the servers whose browsers may switch recording on: a local copy and staging (PLATFORM_ENVIRONMENT
 *  `test`). Production, and any answer that is not one of these, never. */
export const RECORDING_PLACES: readonly string[] = ["local", "test"];
/** Whether a server whose GET /api/health/ready named `environment` allows recording mode (unknown: no). */
export const recordingAllowedOn = (environment: unknown) => typeof environment === "string" && RECORDING_PLACES.includes(environment);
/** The server's answer for this page load: undefined while asking. */
let allowedHere: boolean | undefined;
let asked = false;
/** Asks the server once per page load, and only once the switch is on. */
function askOnce() { if (asked || typeof window === "undefined" || typeof fetch !== "function") return; asked = true; void askRecordingAllowed(); }

/** Turns recording mode on or off in this browser (every tab hears it). On a server that refused it, on stays off. */
export function setRecording(next: boolean) {
  if (next && allowedHere === false) next = false;
  if (next) askOnce();
  try { if (next) localStorage.setItem(KEY, "on"); else localStorage.removeItem(KEY); } catch { /* private window: this tab only */ }
  on = next;
  subs.forEach((f) => f());
}

/** `?recording=on|off` in the address sets the switch, then leaves the address (the rest of it is kept). */
export function takeRecordingFromAddress() {
  if (typeof window === "undefined") return;
  const u = new URL(window.location.href);
  const v = u.searchParams.get("recording");
  if (v !== "on" && v !== "off") return;
  setRecording(v === "on");
  u.searchParams.delete("recording");
  window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
}
/** Asks this server once whether it allows recording mode; a refusal (or no clear answer) turns it off here. A 503 from
 *  /api/health/ready still names the environment, so its body is read whatever the status. */
export async function askRecordingAllowed(get: typeof fetch = fetch): Promise<boolean> {
  const environment = await get("/api/health/ready", { cache: "no-store" })
    .then((r) => /json/i.test(r.headers.get("content-type") ?? "") ? r.json() : null, () => null)
    .then((b: { environment?: unknown } | null) => b?.environment, () => undefined);
  allowedHere = recordingAllowedOn(environment);
  if (!allowedHere && (on || read())) setRecording(false);
  return allowedHere;
}
// Read once when the app loads, before the router reads the address; a switch that is on asks the server.
takeRecordingFromAddress();
if (on) askOnce();
if (typeof window !== "undefined") window.addEventListener("storage", (e) => { if (e.key === KEY) { on = read() && allowedHere !== false; if (on) askOnce(); subs.forEach((f) => f()); } });

const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
/** Recording mode now, outside React (a notice pushed from an event). */
export const isRecording = () => on;
/** True while recording mode is on: demo chrome is hidden. */
export function useRecording(): boolean { return React.useSyncExternalStore(subscribe, () => on, () => false); }

/** IR-1: words without their " (simulated)" while recording. */
export const unSimulated = (words: string, recording: boolean) => recording ? words.replace(/ \(simulated\)/g, "") : words;

/** F-10 (QA-1304, breaker m1): words without our "US$0" asides while recording ("Use Saved (US$0)", "(rules, US$0)"). */
export const unPriced = (words: string, recording: boolean) => recording ? words.replace(/ \(US\$0\)/g, "").replace(/, US\$0\)/g, ")") : words;

/** The pill, the footer box and the "Local stand-in" sign-in block: only on a local copy (the demo routes answer), and
 *  never while recording. A pending or failed answer hides them, as the Demo menu (DEMO-MENU). */
export function useDemoChrome(): boolean {
  const local = useDemoOn();
  const recording = useRecording();
  return local && !recording;
}
