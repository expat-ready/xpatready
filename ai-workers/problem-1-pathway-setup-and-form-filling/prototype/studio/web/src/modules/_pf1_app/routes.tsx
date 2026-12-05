import type { ModuleRoute } from "@/modules";
const Page = () => <main><h1>Clash</h1></main>;
export const routes: ModuleRoute[] = [{ path: "/sign-in", element: <Page /> }, { path: "/cases/new", element: <Page /> }, { path: "/link", element: <Page /> }, { path: "/inbox", element: <Page /> }, { path: "/start", element: <Page /> }, { path: "/c/new", element: <Page /> }, { path: "/Sign-In", element: <Page /> }, { path: "/inbox/:tab?", element: <Page /> }];
