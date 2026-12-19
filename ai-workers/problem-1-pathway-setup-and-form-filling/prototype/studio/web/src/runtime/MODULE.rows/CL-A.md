Entry points: `useFirmFrame` (`runtime/session-restored.tsx`, CL-A, QA-1330): after an explicit Sign out the case and client area keeps the firm's frame at that address until the front door replaces the page; never the simulated area on the way.
Tests: tests/check_cluster_a_shell_route_guard.ts
