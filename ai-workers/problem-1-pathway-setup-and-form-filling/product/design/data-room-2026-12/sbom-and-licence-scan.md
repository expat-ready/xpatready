# SBOM (CycloneDX) and licence scan, 8 Dec 2026

**Source:** the committed lockfiles on `main` 471857333 (`prototype/studio/package-lock.json`, last changed in 3c515cb766; `prototype/env/node/package-lock.json`; `prototype/studio/deploy/cdk/package-lock.json`) and `prototype/studio/Dockerfile` (what the image installs). **Tool:** npm's own CycloneDX export (`npm sbom`, npm 10.9.9; CycloneDX 1.5 JSON), already installed with Node: no new tool, no download (P-502; STANDARDS §1 not needed). Run 8 Dec ~04:4x–05:0x IST, cloud lane, US$0.

## What today's image ships
`Dockerfile` lines 17–18: "Dev packages stay in the image: the API runs from TypeScript with tsx and migrations use the prisma CLI, both dev dependencies today"; line 36 runs `npm ci` for the studio **without** `--omit=dev`, then `npm ci --omit=dev` for `prototype/env/node`. So **today's image carries the studio's full tree (888 packages) plus `env/node`'s production packages (13)**. Pruning the image to production dependencies is **DD-3 PROD-IMAGE**; after it, the image ships the 448 + 13.

## Files
| File | What | Components |
|---|---|---|
| `sbom/studio-full-tree.cdx.json` | the reference app, every dependency (**what the image ships today**) | 888 |
| `sbom/studio-production.cdx.json` | the reference app, production dependencies only (`--omit dev`): what ships once DD-3 prunes the image | 448 |
| `sbom/env-node-production.cdx.json` | `prototype/env/node` (contracts' ajv, AI SDK, zod), production only, as the image installs it | 13 |
| `sbom/infra-cdk-production.cdx.json` | the cloud estate code (AWS CDK in `deploy/cdk/`), production only; runs from the deploy workflow, not in the image | 27 |

## Commands (repeatable; nothing in the app's folders is written)
`npm sbom` refuses a root package with no `version` field (`EINVALIDPURLTYPE: Invalid type "range"`), and none of the three `package.json` files has one. So each `package.json` and lockfile is copied to a scratch folder named after the package, a placeholder version `0.0.0-dd4` is added there, and the export reads the lockfile only. From the repository root, for the studio (`OUT` is this folder's `sbom/`):

```bash
P=ai-workers/problem-1-pathway-setup-and-form-filling; OUT=$PWD/$P/product/design/data-room-2026-12/sbom
S=$(mktemp -d)/solution-1-studio-node && mkdir -p "$S" && (cd $P/prototype/studio && python3 -c "import json,sys
for f in ['package.json','package-lock.json']:
    d=json.load(open(f)); d['version']='0.0.0-dd4'
    if f=='package-lock.json': d['packages']['']['version']='0.0.0-dd4'
    json.dump(d,open(sys.argv[1]+'/'+f,'w'),indent=2)" "$S")
(cd "$S" && npm sbom --sbom-format cyclonedx --omit dev --package-lock-only) > "$OUT/studio-production.cdx.json"
(cd "$S" && npm sbom --sbom-format cyclonedx --package-lock-only) > "$OUT/studio-full-tree.cdx.json"
```
The same with `prototype/env/node` (folder `prototype-env-node`) and `prototype/studio/deploy/cdk` (folder `xr-estate-cdk`), each with `--omit dev`, gives the other two files.

**Licence scan:** read from each SBOM's own `licenses` field (the licence each package declares in the lockfile), then a second look at each package that declares none, in its installed `LICENSE` file:
```bash
python3 -c "import json,collections,sys
d=json.load(open(sys.argv[1])); c=collections.Counter()
for x in d['components']:
    L=x.get('licenses') or []
    c[' / '.join(sorted(l.get('license',{}).get('id') or l.get('license',{}).get('expression') or l.get('expression','?') for l in L)) or 'NONE']+=1
print(c.most_common())" sbom/studio-full-tree.cdx.json
```

## Licence scan result
**Today's image: studio full tree, 888:** MIT 695 · Apache-2.0 75 · ISC 47 · **MPL-2.0 26** (`lightningcss` and its platform builds, `axe-core`, `@axe-core/playwright`) · BSD-2-Clause 15 · BSD-3-Clause 10 · BlueOak-1.0.0 6 · Unlicense 2 · "MIT and ISC" 1 · CC-BY-4.0 1 (`caniuse-lite`, data) · **EPL-2.0 1** (`elkjs`) · CC0-1.0 1 · MIT-0 1 · (MIT AND Zlib) 1 · (MIT OR GPL-3.0) 1 · 0BSD 1 · (MIT OR CC0-1.0) 1 · declared none 3. Plus `env/node`, 13: MIT 11 · Unlicense 1 · BSD-3-Clause 1.
* **Weak (file-level) copyleft ships today: MPL-2.0 (26) and EPL-2.0 (1)**, all build or test tools that the image carries only because dev packages are not pruned. Their terms bind changes to those packages' own files and, on distribution, making that source available; we change none of them, and the image is run by us, not distributed. DD-3's pruning removes them from the image. *Unconfirmed: no counsel.*
* **Strong copyleft (GPL, LGPL, AGPL, SSPL) taken: none.** `pizzip` 3.3.0 "(MIT OR GPL-3.0)" is taken under MIT. *Unconfirmed: no counsel.*

**Production dependencies, studio, 448 (after DD-3):** MIT 380 · Apache-2.0 41 · BSD-2-Clause 8 · ISC 8 · BSD-3-Clause 3 · CC0-1.0 1 · MIT-0 1 · (MIT AND Zlib) 1 · (MIT OR GPL-3.0) 1 · (MIT OR CC0-1.0) 1 · declared none 3. All permissive.
* Declared none, read in the installed package: `busboy` 1.6.0 and `streamsearch` 1.1.0 (old-style `licenses` array: MIT; LICENSE file is the MIT text), `combine-errors` 3.0.4 (`License.md`: MIT).

**Cloud estate code, 27:** MIT 12 · Apache-2.0 8 · ISC 3 · BlueOak-1.0.0 3 · (MIT OR GPL-3.0-or-later) 1 (taken under MIT). All permissive.

Counsel's read of licences is C23. *Unconfirmed: no counsel.*

## Not covered by these SBOMs (named, not guessed)
* **The container's base image** (`node:24.21.0-bookworm-slim`, pinned by digest in `Dockerfile`): its Debian packages need an image scanner (for example Syft or Trivy). That belongs with DD-3 PROD-IMAGE.
* **The Python form-filling helper** (`prototype/p5/fill.py`): not in the image today (`Dockerfile` line 27: "No Python, poppler or qpdf"); on developer copies its packages are hash-pinned in `prototype/env/requirements-linux.lock` (`pypdf` 6.19.0, `cryptography` 49.0.0, `cffi`, `pycparser`, `zxing-cpp` …). A CycloneDX export for it needs `cyclonedx-py`, not installed: not taken (the lane adds no tools). Needed when a later row puts form filling in the image.
* **Known vulnerabilities:** an SBOM lists parts; it does not score them. Dependabot alerts and the dependency audit are L-PIPE8's (P-946) and SEC-1's.
