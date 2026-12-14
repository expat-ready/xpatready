// FOCUS-FRAME (CR-183, P-502): the one way to move focus after a change that React draws a moment later. A bare
// `requestAnimationFrame(() => el.focus())` bets that the next frame comes after the render and before the person's next
// key; in CI a frame can come late (PF120-K-FLAKE, #5586), and then the key lands on the old element, or the late frame
// takes focus back from where the person has moved on. `focusSoon` tries now, then once the current event's render has
// committed (a microtask: React draws a click's or a key's change before that), then on each of a few frames. A move is
// confirmed on the next frame; if focus has gone elsewhere by then it is left there (the person moved on), unless
// `retake` asks to take it back (a closing dialog that hands focus to its opener). An element that never appears is left
// alone (nothing is focused). `may` says whether it may take focus on a try (e.g. only while focus is lost); `ready` waits
// for the drawn state (e.g. the new value in the box); `then` runs right after each focus move it makes (e.g. place the caret).

export type FocusSoonOptions = {
  /** How many animation frames to keep trying after the microtask (default 5). */
  frames?: number;
  /** Whether it may move focus on this try (default: always). */
  may?: (el: HTMLElement) => boolean;
  /** Whether the element is drawn as it should be before focus moves (default: it is in the page). */
  ready?: (el: HTMLElement) => boolean;
  /** Runs right after each focus move this call makes. */
  then?: (el: HTMLElement) => void;
  /** After a move, take focus back if something else took it before the next frame (default false: leave it). */
  retake?: boolean;
};

export function focusSoon(get: () => HTMLElement | null | undefined, opts: FocusSoonOptions = {}): void {
  const { frames = 5, may = () => true, ready = () => true, then, retake = false } = opts;
  let moved = false;
  // true: done. A frame try finds the moved focus still there, or focus was already on it (no `then` asked for), or
  // focus went elsewhere after the move and `retake` is off.
  const attempt = (frame: boolean): boolean => {
    const el = get();
    if (!el?.isConnected) return false;
    if (document.activeElement === el) {
      if (!moved && !then) return true;
      if (moved) return frame;
    } else if (moved && !retake) return true;
    if (!ready(el) || !may(el)) return false;
    el.focus(); then?.(el); moved = true;
    return false;
  };
  const onFrame = (left: number) => { if (!attempt(true) && left > 0) requestAnimationFrame(() => onFrame(left - 1)); };
  if (attempt(false)) return;
  queueMicrotask(() => { if (!attempt(false) && frames > 0) requestAnimationFrame(() => onFrame(frames - 1)); });
}
