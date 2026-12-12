// QA-1077, the non-demo half (Lead 3 on #6501: "the test must prove that refusal still holds off the demo"): a firm made
// by the public sign-up opens a case, the copy is restarted as workspace "real" (STUDIO_WORKSPACE_KEY=real, same database),
// and each of the three demo resets answers 409 with the case still there. The steps are check_qa1077_demo_reset_signup.ts's
// mode "real" (one file holds both halves' helpers); this file gives that mode its own copy and usage line.
//   zsh studio/tools/isolated.sh rt_qa1077r 4482 start PLATFORM_IDENTITY=local AI_LIVE=off && tsx studio/tests/check_qa1077_reset_off_demo.ts 4482 xr_studio_rt_qa1077r
process.argv[2] ??= "4482";
process.argv[3] ??= "xr_studio_rt_qa1077r";
process.argv[4] = "real";
await import("./check_qa1077_demo_reset_signup.ts");
