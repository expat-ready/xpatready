Title: evidence: FILM1-NARRATION (L13-10) — Film 1 narration made, one Kokoro af_heart clip per scene, every clip within its scene (P-1085)

Records only: this body. No app code, no tool, no workflow, no audio in this repository. US$0 spent, no account, no vendor, no paid call, no secrets.

## For the tech lead (Lead 13)
Film 1's narration is ready to listen to, in the private home: **expat-ready/private, branch `claude/film1-narration-2026-12-18`, folder `notes/films/film1-narration-2026-12-18/`** (commit fe3610090a):
https://github.com/expat-ready/private/tree/claude/film1-narration-2026-12-18/notes/films/film1-narration-2026-12-18
The desk can send the founder that link. 18 MP3 clips (128 kb/s), one per scene row with words, plus `gen-film1-narration.py`, `scenes.tsv` (the exact words spoken) and a README listing each clip's length next to its time.

## What and why
* Decision P-1085 (founder, 18 Dec, via Desk 5: Kokoro, voice af_heart, Option A of `product/evidence/narration-voice-options-2026-12-17.md`) and P-1038 (AI narration, one consistent voice). Both rows are on lead/2026-12-17 (4b8412951e), not on main yet; the brief carried them.
* Words: the "Words (voice-over)" column of `product/design/demo-script-2026-12.md` on main at 5aea3d876a, word for word; only the outer quotes and the "[Caption slot ...]" notes of scenes 2.2 and 2.3 (an on-screen caption the founder decides) are not spoken. "ExpatReady" and "IRCC" not respelled.
* Model files checked first: kokoro-v1.0.onnx sha256 7d5df8ec…3636a6c5 and voices-v1.0.bin bca610b8…1fbf7d match the samples README (branch `claude/narration-voice-samples-2026-12-17`); kokoro-onnx 0.6.1, speed 1.0, en-us.

## Clip lengths against the demo script
None flagged: every timed scene's clip is shorter than its scene. 1: 12.5 s / 15 s · 2: 4.8 / 15 · 3: 8.3 / 20 · 4: 9.2 / 15 · 5: 4.8 / 15 · 6: 5.9 / 15 · 7: 5.2 / 15 · 8: 8.9 / 15 · 9: 6.2 / 20 · 10: 12.6 / 15 · 11: 7.9 / 12 · 12: 7.1 / 8 (closest). Live scenes 2.1 (4.3 s), 2.2 (5.8), 2.3 (4.5), 3.1 (3.7), 3.2 (4.6), 5.1 (5.6) have no time in the demo script, so nothing to compare.

## Limits, said plainly
* Measured (length, level) but not listened to: a cloud container has no audio out. The founder judges by ear; pronunciation to listen for: "ExpatReady" (scene 1), "IRCC" (scene 8).
* If the demo script's words change, re-run the script on the new text (README "Make again").

## Done when
* The private branch holds the per-scene files, the script and the README (done, fe3610090a), and the desk has this link to send the founder.
* Stop after 3 tries: 1 used on each step.
