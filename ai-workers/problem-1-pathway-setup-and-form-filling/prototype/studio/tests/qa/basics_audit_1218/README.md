# BASICS-AUDIT walkers (qa, 18 Dec 2026)

The scripts behind `product/qa/audits/basics-2026-12-18.md`. Read-only on the product: they sign in through the product's
own screens (the local stand-in) and look; `portal-walk.cjs` activates one Sample client's portal from the invitation the
Owner sends on the client page (Invite), as a person would. Screenshots are git-ignored (`.gitignore` line 79): run them
again to see any shot the report cites. US$0: live AI off, no outside call.

```
zsh studio/tools/isolated.sh qa_basics 4471 start --ttl 120 PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local
bash studio/tools/demo-golden.sh 4471
mkdir -p /tmp/basics && cd /tmp/basics && D=<this folder>
node $D/walk.cjs http://localhost:4471 shots firm:representative@sample-firm.example.com $D/staff.txt
node $D/walk.cjs http://localhost:4471 shots system:ops.sample@expatready.example.com $D/console.txt
node $D/walk.cjs http://localhost:4471 shots public:x $D/public.txt
node $D/probe_error_retry.cjs      # first Tab stop; a 500 on each list's read: is there "Try again"?; Leads loading
node $D/probe_unsaved_delete.cjs   # type in a form, click the header logo: any warning?; Delete: confirm and Undo?
# portal: Owner › Clients › Priya Raman › Invite, then the activation link from /inbox (priya.raman@example.com):
node $D/portal-walk.cjs '<activation link>' && node $D/portal-walk2.cjs
```
Each writes `shots/<who>-<address>-<1440|390>.png`; `walk.cjs` also writes `shots/<who>-walk.json` (per address and
width: title, h1, search/sort/paging/export/copy controls, password fields, sideways scroll, failed API calls).
