// CL-A (QA-1330; fresh whole-head review on #7792, Important 1): who hears an explicit Sign out. This module imports nothing,
// so lib/api.ts can listen without the cycle api.ts → drafts.tsx → platform/session.ts → api.ts (session.ts loaded first then
// met api.ts before session.ts had finished). drafts.tsx re-exports onForget and runs runForget() in forget().
const forgotten = new Set<() => void>();
/** The workspace, the sign-in gate, the firm frame and the kept people hear a Sign out on purpose here. */
export function onForget(l: () => void): () => void { forgotten.add(l); return () => { forgotten.delete(l); }; }
/** drafts.tsx forget(): tell every listener, once each. */
export function runForget(): void { for (const l of forgotten) l(); }
