// IR-1 (second track, Lead 44; design/second-track-IR-rows-2026-12-07.md "IR-1 · Demo-recording mode" and "IR-1 widened"):
// one switch for filming the product. With recording mode on, the demo chrome is hidden: "Acting as" and Simulated (the
// person picker), the Prototype pill, the Content area's Demo menu, the "Simulated people…" box, the "Stand-in" chips,
// the "(as …)" and "(simulated)" suffixes and the "Now: … (simulated)" notice. The hand-off buttons stay (named plainly),
// so the film still moves from the officer to the client.
// * On: open any page with `?recording=on` (or Demo › Recording mode). Off: `?recording=off`. Kept in this browser
//   (localStorage), so every tab and reload keeps it; the address loses the word at once, so it is never filmed.
// * Widened: off a local copy (GET /api/demo/status answers 404, DEMO-OFF) the pill, the footer box and the "Local
//   stand-in" sign-in block are gone whatever the switch says (`useDemoChrome`).
import * as React from "react";
import { useDemoOn } from "./api";

const KEY = "xr-demo-recording";
const subs = new Set<() => void>();
const read = () => { try { return localStorage.getItem(KEY) === "on"; } catch { return false; } };
let on = typeof window === "undefined" ? false : read();

/** Turns recording mode on or off in this browser (every tab hears it). */
export function setRecording(next: boolean) {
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
// Read once when the app loads, before the router reads the address.
takeRecordingFromAddress();
if (typeof window !== "undefined") window.addEventListener("storage", (e) => { if (e.key === KEY) { on = read(); subs.forEach((f) => f()); } });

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
