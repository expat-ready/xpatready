Entry points: `SampleRibbon` (IR-1c): draws nothing and clears `RIBBON_VAR` while recording mode is on (`useRecording`, IR-1), so a filmed page has no ribbon and no gap above its header; off, as IR-2a
Tests: tests/check_ir1_recording_browser.ts (IR-1c cases), tests/check_ir2a_sample_ribbon_browser.ts (the ?recording=off case)
