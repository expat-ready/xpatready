Entry points: the client's signing page /sign/:token (FO-6cs, public, no staff session: `modules/front-office/public-sign/sign-page.tsx`), one line in `modules/front-office/routes.tsx`; `/sign` joins the workspace's PUBLIC pages (`components/workspace.tsx`), and the HTML of /sign/<token> is sent with Referrer-Policy: no-referrer (`api/src/main.ts`)
Tests: tests/check_fo6cs_signing_page_browser.ts
