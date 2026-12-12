# syntax=docker/dockerfile:1
# PF-7 (walking skeleton, contracts 2026-11-14 §1.3): the Product Studio as one container image — the NestJS API,
# serving the web app Vite built, against PostgreSQL given by DATABASE_URL at run time. US$0, live AI off.
# DD-3 (CR-713): the serving image ("run", the last stage and the default target) is compiled: tsc's output and the
# built web app, production packages only, no tsx, no TypeScript, no prisma CLI. Migrations come from the "migrate"
# target, which keeps the prisma CLI and the migrations:
#   docker build -f …/studio/Dockerfile --target migrate -t studio-migrate:local .   (runs `prisma migrate deploy`)
#
# Build from the REPOSITORY ROOT (the API reads files beside studio/: prototype/contracts, p2, p3, p5, expected and the
# official sources, by paths relative to its own folder, api/src/core.ts):
#   docker build -f ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/Dockerfile -t studio:local .
# The ignore list is this file's own, Dockerfile.dockerignore beside it (BuildKit reads it in place of a .dockerignore at
# the context root, so nothing is added outside studio/): an allow-list, so a new folder never enters the image unseen.
#
# Choices (recorded for the reviewer and PF-8):
#  * Base: node 24.21.0 (package.json "engines"), Debian bookworm-slim (glibc: Prisma's engines and pg as on the
#    runners), pinned by the multi-platform index digest of node:24.21.0-bookworm-slim read on 13 Nov 2026.
#  * Stages: "build" installs both lockfiles with npm ci (studio, and prototype/env/node for the contracts' ajv,
#    AIW-D259), builds the web app (vite build), generates the Prisma client and compiles the API (tsc -p
#    api/tsconfig.build.json: each .js beside its .ts, so paths the API works out from its own file stay the same);
#    "migrate" is build as it is plus the command `prisma migrate deploy` (the cdk migration task and compose's migrate
#    service run it); "prune" drops the dev packages (npm prune --omit=dev, then the lockfile's devOptional paths,
#    keeping the generated client in node_modules/.prisma); "run" copies the
#    result, owned by root and read-only for the app, with only var/ writable, and starts with plain node (DD-3).
#  * The three folder loaders (features/, the checkpoint steps, the .bypass files) and the bypass caller check read files
#    of the kind their own file was loaded as (.js here, .ts under tsx; api/src/features.ts SRC_EXT, firm-scope.ts KIND).
#    The .ts sources stay in the image as files only (read as data). Node 24 would run a plain .ts file by stripping its
#    types, so the run stage sets NODE_OPTIONS=--no-experimental-strip-types: a stray .ts load fails at once, loudly.
#  * Non-root: the base image's "node" user (uid 1000). No secret in any layer or in ENV: DATABASE_URL comes from the
#    compose file or the deploy at run time (the smoke script checks docker history and the image's environment).
#  * The API listens on 127.0.0.1 (api/src/main.ts); deploy/container-entry.mjs forwards 0.0.0.0:8080 to it in the same
#    process, so main.ts is unchanged (PF-7 touches new files only). A STUDIO_HOST line in main.ts would retire it.
#  * Read-only beyond var/: features that write into prototype/p2/{runs,jobs,parts,question-lists,review-sheets,
#    screen-inventories,screening/tickets} (each git-ignored, written per copy) fail with EACCES in this image. Not part
#    of the skeleton's claims; PF-8 points them at a writable volume or var/ (a STUDIO_* path line, the tech lead's OK).
#  * /api/health reports sha "unknown" (no .git in the image); PF-8 can pass the commit in (a build arg and one line).
#  * No Python, poppler or qpdf: form filling (fill-case.ts) and PDF reading are not part of the skeleton; the image
#    answers health, pages and the API. Adding them is a later row with its own size and gate. Nor tsx: the guarded live
#    launcher (p2/launch.ts) cannot run here, and live AI is off in every deployed stage (US$0).
FROM node:24.21.0-bookworm-slim@sha256:d6aa754f16b3197301076f047b5def2f02ea1dbbc2ca920407d46d7ec7f87b20 AS build
ENV NPM_CONFIG_FUND=false NPM_CONFIG_AUDIT=false NPM_CONFIG_UPDATE_NOTIFIER=false
ARG P=ai-workers/problem-1-pathway-setup-and-form-filling
WORKDIR /app
# Lockfiles first, so a code change reuses the installed packages.
COPY ${P}/prototype/studio/package.json ${P}/prototype/studio/package-lock.json ${P}/prototype/studio/
COPY ${P}/prototype/env/node/package.json ${P}/prototype/env/node/package-lock.json ${P}/prototype/env/node/
RUN cd ${P}/prototype/studio && npm ci \
 && mkdir -p /app/${P}/prototype/node_modules-src && cp ../env/node/package.json ../env/node/package-lock.json /app/${P}/prototype/node_modules-src/ \
 && cd /app/${P}/prototype/node_modules-src && npm ci --omit=dev \
 && mv node_modules ../node_modules && cd .. && rm -rf node_modules-src
COPY ${P}/prototype ${P}/prototype
COPY ${P}/official-sources ${P}/official-sources
# Stage 2a: the spend guard (p2/policy.ts) finds the repository root by AGENTS.md, never by counting folder levels.
COPY AGENTS.md ./
RUN cd ${P}/prototype/studio \
 && ./node_modules/.bin/prisma generate \
 && (cd web && ../node_modules/.bin/vite build) \
 && ./node_modules/.bin/tsc -p api/tsconfig.build.json --listEmittedFiles > /tmp/emitted \
 && n=$(grep -c '^TSFILE: ' /tmp/emitted) && test "$n" -gt 100 && rm /tmp/emitted \
 && rm -rf var && mkdir var

# DD-3: the migration image. The build stage keeps the prisma CLI (a dev package), prisma.config.ts and prisma/migrations;
# it runs as the non-root user and only applies migrations (DATABASE_URL given at run time, never in a layer).
FROM build AS migrate
ARG P=ai-workers/problem-1-pathway-setup-and-form-filling
WORKDIR /app/${P}/prototype/studio
USER node
CMD ["./node_modules/.bin/prisma", "migrate", "deploy"]

# DD-3: production packages only, and build output only. npm prune --omit=dev keeps what the lockfile marks devOptional
# (a dev package that is also an optional peer of a production one: the prisma CLI, as @prisma/client's, and TypeScript
# and the CLI's own packages under it), so each devOptional path the lockfile names is removed too, and the bin links
# left pointing at nothing; production's optional packages (the canvas binary pdfjs-dist uses) stay. npm prune can also
# drop node_modules/.prisma (no package owns it), so the generated client is set aside and put back. The TypeScript
# sources stay as plain files: the API reads some as data (p2/reconvert.ts and p2/pathcode.ts hash convert.ts and the
# contracts, the demo's source fingerprint, demo.ts; the embed script under web/src); the run stage refuses to run them.
FROM build AS prune
ARG P=ai-workers/problem-1-pathway-setup-and-form-filling
RUN cd ${P}/prototype/studio \
 && mv node_modules/.prisma /tmp/.prisma \
 && npm prune --omit=dev \
 && node -e 'const fs = require("node:fs"); for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync("package-lock.json", "utf8")).packages)) if (k && v.devOptional) fs.rmSync(k, { recursive: true, force: true });' \
 && find node_modules/.bin -xtype l -delete \
 && rm -rf node_modules/.prisma && mv /tmp/.prisma node_modules/.prisma \
 && npm ls --omit=dev >/dev/null \
 && test ! -e node_modules/tsx && test ! -e node_modules/typescript && test ! -e node_modules/prisma

FROM node:24.21.0-bookworm-slim@sha256:d6aa754f16b3197301076f047b5def2f02ea1dbbc2ca920407d46d7ec7f87b20 AS run
ARG P=ai-workers/problem-1-pathway-setup-and-form-filling
ENV STUDIO_PORT=4400 STUDIO_PUBLIC_PORT=8080 NPM_CONFIG_UPDATE_NOTIFIER=false NODE_OPTIONS=--no-experimental-strip-types
COPY --from=prune /app /app
RUN chown node:node /app/${P}/prototype/studio/var
WORKDIR /app/${P}/prototype/studio
USER node
EXPOSE 8080
# Migrations are their own image (the "migrate" target: compose's migrate service, the deploy's migration task): this
# command only serves, compiled, with plain node (DD-3).
CMD ["node", "deploy/container-entry.mjs"]
