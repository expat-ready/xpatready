Entry points: `useDemoOn()` (`lib/api.ts`, DEMO-MENU): GET /api/demo/status once per page load; the Content area's Demo menu (`App.tsx` DemoControls) and the staff frame's "Demo · public pages" group (`modules/platform/frame.tsx`) show only when it answers (a 404 off a local copy, a failure or a pending answer: hidden)
Tests: tests/check_demo_menu_browser.ts
