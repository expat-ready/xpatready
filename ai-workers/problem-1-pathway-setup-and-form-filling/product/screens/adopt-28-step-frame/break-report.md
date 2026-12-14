# ADOPT-28 break report: one shared step frame (R1.35 import, R1.29 duplicates and merge)

PR #6816, head 764bef3b9f, branch claude/elegant-albattani-c46dco. Isolated copy at http://localhost:4574 (DB xr_studio_screens_sf, PLATFORM_IDENTITY=local); :4400 was not used. 13 Dec 2026, breaker (qa).
What the PR promises: the import flow (/platform/import/new, /platform/import/:id) and the merge dialog (/front-office/duplicates, "Merge…") draw their steps from `web/src/components/ui/step-frame.tsx`, with no change in behaviour and the same look.
How I checked: I read the diff against origin/main line by line, ran the PR's own check and the import check (`check_pf10s_import_browser.ts`) on :4574, and ran three Playwright probes (keyboard only) from the scratchpad. I did not stand up a second copy of origin/main. "Same as main" below comes from comparing the code, not from running main.

## Findings

No Blocker. No Major.

**m1 (Minor, latent): the frame's heading takes focus when it mounts, not only when the step changes.** `step-frame.tsx:43` runs `useEffect(() => { if (moved) focus() }, [at, moved])`, so it also runs on mount whenever `moved` is already true. On main the same effect lived in `MergeDialog`, which stays mounted, and it ran only on `[step]`. The dialog's content (and so `StepHeading`) unmounts and mounts again whenever the Dialog closes and reopens with `moved.current` still true. Today the merge dialog clears `moved` in its `[pair]` effect before the portal content mounts, so no path I could reach shows the difference:
- reopening for another pair after Cancel from step 3: focus went to the dialog box, the live line stayed empty and step 1 was current;
- reopening after a real merge: same result;
- Escape on step 2, then reopening the same pair: same result.
I also tried a workspace-tab round trip (`Dialog` closes in a hidden tab, `controls.tsx:93`): Alt+PageDown, then Alt+PageUp, with the dialog on step 2. The dialog did not come back at all, so the mount path could not be reached that way either. That part is not caused by this diff, because the PR does not touch pair or open state, and I did not confirm it against main.
Risk: any later user of `StepFrame.Heading` whose content can mount again mid-flow would have focus pulled from Radix's first field to the heading. Repro by code: render `<StepFrame.Heading moved at={1} …/>` fresh, and it takes focus on first paint, which the comment on lines 7–8 says it never does on first view.

**m2 (Minor, latent): `StepFrame.Focus` focuses the first `[data-step-heading]` in the whole document** (`step-frame.tsx:54`). The new `StepFrame.Heading` adds the same attribute (line 45). A page that uses `Focus` (the import page's h1) and also opens a dialog that uses `Heading` would send focus to whichever comes first in the DOM, which is the page's h1, since a portal sits last. No current screen does this, so it is a hazard in the shared part, not a bug you can see today. Scoping the query to a ref or container would remove it.

**m3 (Minor, test gap): the PR's check walks only the merge dialog.** `tests/check_adopt28_step_frame_browser.ts` never opens /platform/import. The import half of "no behaviour change" (pill look, aria-current, focus to the h1 on Preview and Back, and Programs at 4 steps) rests on the older checks `check_pf10s_import_browser.ts` and `check_ag18_closeda_browser.ts`. The Programs check needs `IMPORT_CHECK_TARGET=1`, which this copy was not started with. So in this round the Programs step was checked by reading the code only (`Steps programs={!!programColumn}` is unchanged, and the list is now `PROGRAM_STEPS` via the frame). Nothing in this PR runs it in a browser.

**m4 (Minor, nit): `StepList` uses the step name as its React key** (`step-frame.tsx:24`). Two steps with the same name would clash. Today's step names are all distinct, so this is only a note for future callers.

## What held (live on :4574 unless marked "code")
- The PR's check passed 17/17. It covers: on open, step 1 is current and the live line is silent; Tab to Next, Enter → focus on "Step 2 of 3: What moves" and the live line says the same; Enter on the heading stays on step 2; Back by keyboard → step 1, heard and focused; Escape merges nothing; at 375, 1024 and 1440 px the list fits, there is no sideways scroll, and axe finds no serious or critical issue on steps 1–3.
- `check_pf10s_import_browser.ts` passed 21/21 on the first run. A second run in the same database failed once, at `[data-declare]`: data from the first run is reused (the source's saved mapping), and none of this diff's lines are involved.
- **Held Enter** (8 fast Enters on Next): the dialog went to step 2 only, with focus on the step-2 heading. Six Enters on the step-3 heading did not merge, and the pair stayed OPEN.
- **Reload after a stale refusal:** I bumped `fo_person.updated_at` after the preview, pressed "Merge 2 people", got "One of these records changed. Reload to see it." and pressed Reload. The dialog went to step 1, focus moved to "Step 1 of 3: Choose what to keep", and the live line made exactly one change with those words. A real merge after that set the pair to MERGED, and focus went to Undo.
- **Reopening for another pair** (after Cancel at step 3, and after a merge): the dialog opened on step 1 with one current step, the live line stayed empty with no mutation, and focus was on the dialog box (Radix first-field rule), not on a stale heading.
- **Back / Next / Finish (code):** Back from the second step, Next before the last, Merge on the last; the keys `next`/`finish` still remount the button, and `busy` disables Cancel and Back as before. The class strings for both looks match main character for character: the import `ol` was `flex flex-wrap gap-2 text-sm` and is the same now; the dialog was `flex flex-wrap gap-3`; the li texts read "1. File" and "1 · Choose what to keep".
- **Import, keyboard only, at 375 / 1024 / 1440 px and 720 px at 2× density (stands in for 200 % zoom):** New import shows "1. File" as current. Upload leads to Columns with "2. Columns" current. Preview moves focus to the h1 with "3. Preview" current. "Back to columns" moves focus to the h1 with "2. Columns" current. No sideways scroll and no page errors. The rendered `ol` is the same markup as main.

## Not attributable to this PR (noted, not counted)
- After Upload, the File → Columns move is a route change, so focus lands on `<body>`, not the h1. That is `StepFocus`'s "not on first view" rule, and the code is the same on main.
- After a stale refusal, focus is on the dialog box, because Merge becomes disabled under the finger. The disabling condition did not change in this diff, and the Notice shows the reason.
- The workspace-tab round trip closes the merge dialog (see m1). Not compared with main.

Probes: `/tmp/claude-0/s/686712496706/scratchpad/b/probe.mts`, `imp.mts`, `tab.mts`; screenshots `imp-*.png`, `reopen.png` (scratchpad, not committed).

Verdict: Approve
