Entry points: `useRecording()`, `useDemoChrome()`, `setRecording()` (`lib/demo-chrome.ts`, IR-1): recording mode (`?recording=on|off`, Demo › Recording mode; localStorage `xr-demo-recording`) hides the demo chrome; the pill, the "Simulated people…" box and the "Local stand-in" sign-in block show only on a local copy (useDemoOn) and never while recording
Tests: tests/check_ir1_recording_browser.ts
