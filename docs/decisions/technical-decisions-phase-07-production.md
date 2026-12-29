---
scope_type: phase
related_phases: [7]
status: pending
date: 2026-12-29
scope_description: "Phase 07 production slice — end-to-end tests of the platform's main flows and the production environment/deploy (hosting, images, edge proxy, storage, mail, migrations, secrets, CI/CD)"
covers_capabilities:
  - "Testes dos fluxos principais da plataforma"
  - "Ambiente de produção e deploy"
depends_on_slices: [phase-07-home-search, phase-07-home-search-frontend]
---

# Technical Decisions — Phase 07 Production (Main-Flow Tests, Production Environment and Deploy)

_Subprojects in scope:_

- `nestjs-project/` — gets production images for the API and the video worker (`start:prod` / `start:worker:prod` already exist), runs its migrations at deploy, and needs production storage, mail and secrets. Covered by TD-03 to TD-09.
- `next-frontend/` — gets a production build (`next build`, served behind the edge proxy that replaces the dev nginx hop) and hosts the existing Playwright setup. Covered by TD-01, TD-02, TD-03, TD-04, TD-08, TD-09.
- Repo-level — there is no CI today (no `.github/`), although `next-frontend-openapi-typing/TD-03` already decided on a CI freshness check. The two Compose stacks (`nestjs-project/compose.yaml`, `next-frontend/compose.yaml`) are dev-only and run separately. Covered by TD-01, TD-02, TD-03, TD-07, TD-08.

> **Facts this document builds on:**
> - The 7 frontend E2E specs (`next-frontend/tests/*.e2e-spec.ts`) run against `next dev` with `MSW_ENABLED=true`, so no current test runs the browser → BFF → API → DB/storage/queue path end to end. The backend e2e suites (Jest + Supertest) run against the real Compose services, but without the frontend.
> - `phase-05-video-watch/TD-01` (revision 2026-11-06): the API trusts exactly one proxy hop, so **the API must not be publicly reachable in production**. Only the Next BFF talks to it. The bugfix in PR #19 added an nginx hop in front of `next dev` and `TRUSTED_PROXY_HOPS=1`. That hop must overwrite the client `X-Forwarded-For`.
> - Browsers upload video parts (64 MiB) and stream MP4s **directly from object storage** through presigned URLs signed against `S3_PUBLIC_ENDPOINT` (`phase-03-videos`). Storage must therefore be publicly reachable over HTTPS, with CORS limited to the site origin (`S3_CORS_ALLOWED_ORIGINS`).
> - `openapi-docs-nestjs/TD-03`: Swagger UI is disabled in production.

---

## TD-01: Scope and Tooling of the Main-Flow Test Suite

**Scope:** Repo-wide

**Capability:** Testes dos fluxos principais da plataforma

**Context:** The per-layer suites are already broad: backend unit + integration + e2e, and frontend Vitest + MSW-mocked Playwright. What no suite checks is that the pieces work together: BFF ↔ real API contracts, session cookies, presigned uploads to real storage, the BullMQ worker running FFmpeg, mail delivery, and streaming. The capability asks for tests of the platform's main flows. The choice is which layer those tests live in and how wide they are.

**Options:**

### Option A: Small full-stack Playwright suite against the real stack
- A dedicated Playwright project drives a few critical journeys through the real stack (Next + API + worker + Postgres + Redis + storage + Mailpit): sign up → confirm via email → log in; upload → processing → publish → watch; comment/like/subscribe; home grid + category filter + search; log out.
- **Pros:** the only option that covers the integration seams nothing tests today. Reuses the installed `@playwright/test` and team know-how. The same journeys can run as a post-deploy smoke test.
- **Cons:** slower and flakier than the mocked suites (processing waits, email polling). It needs a full stack running in CI.

### Option B: Extend the MSW-mocked frontend suite to cover the new flows
- Add mocked E2E specs for home, search, the shell and logout. Document a "main flows" matrix that maps each flow to its existing backend e2e + frontend mocked E2E coverage.
- **Pros:** fast, deterministic, no new infrastructure. Consistent with `next-frontend-msw-foundation/TD-04`.
- **Cons:** the BFF ↔ API contract is still checked only by the OpenAPI typing. Worker, storage and mail integration stay untested. This mostly restates coverage that already exists.

### Option C: API-level journey tests only (no browser)
- Supertest/HTTP scripts chain the main journeys against the real API (including uploading to storage and waiting for the worker), without a browser.
- **Pros:** cheaper and more stable than browser tests, and covers the backend seams (worker, storage, mail).
- **Cons:** the BFF, session cookie, RSC rendering and client player are left out, which is exactly where the frontend slices added most risk.

**Recommendation:** Option A, kept to about 5 journeys. Every individual layer is already well tested. The untested risk is in the seams between Next, the API, the worker and storage, and only a browser run against the real stack checks those. Capping the suite at a handful of journeys keeps the slow, flaky part small, and the same specs double as the deploy smoke test (TD-07).

**Decision:** _[pending]_

---

## TD-02: Location, Environment and Test-Data Strategy of the Full-Stack Suite

**Scope:** Repo-wide

**Capability:** Testes dos fluxos principais da plataforma

**Context:** Depends on TD-01. If TD-01 = A, the suite needs a home and a running stack, and each journey needs its preconditions (confirmed user, processed video, categories). The repo has two independent Compose stacks and no root package.

**Options:**

### Option A: Separate Playwright config in `next-frontend/`, stack = production Compose (TD-03) with seeded data, setup through API helpers
- `next-frontend/playwright.fullstack.config.ts` with `testMatch: **/*.fullstack-spec.ts`, kept apart from the mocked suite. It targets the production Compose stack (TD-03) started locally or in CI with test env values (Mailpit as SMTP, local SeaweedFS). Preconditions are created through API/BFF helpers (sign up + read the confirmation link from the Mailpit HTTP API, upload a small fixture MP4 and poll until `ready`). Each journey then exercises only its own flow in the UI.
- **Pros:** reuses the existing Playwright install and fixtures. Testing the production images also tests the deploy artifact. API setup keeps each spec short and independent.
- **Cons:** the suite lives in the frontend subproject although it covers both. Upload + processing setup adds tens of seconds per run.

### Option B: New root-level `e2e/` package
- A standalone package at the repo root (own `package.json`, Playwright, fixtures) that starts both stacks.
- **Pros:** the location clearly says "cross-subproject". Independent dependency versions.
- **Cons:** a third Node project to maintain and a second Playwright install. The repo has no workspace tooling today.

### Option C: Seed the database directly instead of using API setup
- Same location as A, but preconditions are inserted with SQL/TypeORM seed scripts (users already confirmed, videos already `ready` with fixture objects copied into storage).
- **Pros:** fastest setup, no waiting on the worker.
- **Cons:** skips the real processing path the suite exists to cover, and couples tests to the schema and storage key layout.

**Recommendation:** Option A. It adds no new package and keeps one Playwright install. Running against the production Compose stack makes the suite test the deploy artifact too. API-driven setup goes through the same rules users hit, without making every spec replay the full UI.

**Decision:** _[pending]_

---

## TD-03: Hosting Target and Production Topology

**Scope:** Repo-wide

**Capability:** Ambiente de produção e deploy

**Context:** The platform needs Next, the API, an FFmpeg video worker, Postgres 17, Redis (BullMQ + view dedup), S3-compatible storage and SMTP. The API must stay private (`phase-05-video-watch/TD-01`). Uploads go up to 10 GB, and processing is CPU-heavy. Every other choice below (images, edge, storage, migrations, CD) depends on this one.

**Options:**

### Option A: Single VM running one production Docker Compose stack
- One Linux VM (VPS) runs a `compose.prod.yaml` that joins both subprojects on one internal network: edge proxy, `next`, `api`, `video-worker`, `postgres`, `redis` (+ storage per TD-05). Only the edge proxy publishes ports.
- **Pros:** reuses the Compose model, service names and healthcheck/`depends_on` patterns the project already uses. The API is private by construction (internal network). Lowest cost and easiest to reason about. The worker can use all of the VM's CPU.
- **Cons:** one machine is a single point of failure. Scaling means a bigger VM. Backups and OS updates are on us.

### Option B: PaaS per service (container platform + managed Postgres/Redis)
- Deploy `next`, `api` and `video-worker` as separate services on a container PaaS, with managed Postgres/Redis add-ons.
- **Pros:** managed databases, TLS and restarts out of the box, plus easy horizontal scaling.
- **Cons:** keeping the API private depends on each provider's private-networking support. Large uploads and FFmpeg CPU limits may hit plan limits. Cost and limits vary by provider. It also adds a second topology unrelated to dev Compose.

### Option C: Kubernetes (managed cluster)
- Manifests or Helm charts for each service on a managed cluster.
- **Pros:** industry-standard scaling and resilience; NetworkPolicies keep the API private.
- **Cons:** far more operational surface than a single-team study project needs, with no current requirement for multi-node scale.

**Recommendation:** Option A. The whole platform fits on one machine, and a production Compose file reuses the service names, healthchecks and env layout already proven in dev. A single internal network makes the "API never public" constraint structural instead of a provider setting. Option B stays the upgrade path if traffic ever outgrows one VM.

**Decision:** _[pending]_

---

## TD-04: Edge Reverse Proxy and TLS

**Scope:** Repo-wide

**Capability:** Ambiente de produção e deploy

**Context:** Production needs HTTPS. The edge proxy also replaces the dev nginx hop as **the single trusted hop** for the BFF (`TRUSTED_PROXY_HOPS=1`): it must overwrite or ignore any client-sent `X-Forwarded-For`, otherwise view dedup and the search/auth throttles can be spoofed (PR #19). If storage is self-hosted (TD-05 A), the proxy also exposes it on its own hostname for presigned uploads/streams, with large request bodies (64 MiB parts) and range requests.

**Options:**

### Option A: Caddy with automatic HTTPS
- Caddy issues and renews certificates automatically. A short Caddyfile proxies `streamtube.<domain>` → `next:3000` (and optionally `storage.<domain>` → storage).
- **Pros:** zero certificate maintenance. By default Caddy ignores the incoming `X-Forwarded-*` values from untrusted clients and sets its own (per the Caddy `reverse_proxy` docs), which matches the anti-spoofing semantics the BFF relies on with no extra config. Tiny config.
- **Cons:** a second proxy technology next to the dev nginx, so the dev and prod configs differ in syntax.

### Option B: nginx + certbot
- Reuse the dev `proxy/nginx.conf` semantics (`proxy_set_header X-Forwarded-For $remote_addr`) with TLS server blocks; certbot obtains and renews certificates.
- **Pros:** the same technology and header rules as the dev hop already covered by tests.
- **Cons:** certificate issuance and renewal is an extra container or cron plus a reload hook. The TLS config is more verbose.

### Option C: Managed load balancer / CDN in front of the VM
- The provider's load balancer or a CDN terminates TLS and forwards to the VM.
- **Pros:** offloads TLS and can absorb traffic spikes and cache static assets.
- **Cons:** adds a hop, so `TRUSTED_PROXY_HOPS` and the edge `X-Forwarded-For` handling must be set per provider (the spoofing caveat Caddy's docs give for CDNs). Provider-specific.

**Recommendation:** Option A. Certificates get handled without moving parts, and Caddy's default of ignoring client-sent forwarding headers keeps the one-trusted-hop contract from PR #19 without hand-written header rules. The dev nginx can stay as it is, since only the header semantics need to match.

**Decision:** _[pending]_

---

## TD-05: Production Object Storage

**Scope:** Repo-wide

**Capability:** Ambiente de produção e deploy

**Context:** Videos can be up to 10 GB, and `docs/project-plan.md` § Pontos de Atenção asks to plan storage growth and costs from the start. The code talks to storage only through the S3 API (`@aws-sdk/client-s3`, presigned multipart uploads, presigned GETs signed against `S3_PUBLIC_ENDPOINT`), so switching providers is mostly configuration. In dev, the bucket and its CORS policy are created by `npm run storage:bootstrap` against SeaweedFS.

**Options:**

### Option A: Keep SeaweedFS self-hosted on the VM
- Run the same `chrislusf/seaweedfs` image in the production stack on a persistent volume, published through the edge proxy on its own HTTPS hostname. `storage:bootstrap` runs as a one-shot service, as in dev.
- **Pros:** identical to dev. No external account, no per-GB bills beyond the VM disk. Bootstrap and CORS work unchanged.
- **Cons:** capacity is limited by the VM disk, and video traffic consumes the VM's bandwidth. Durability depends on our own volume backups.

### Option B: Managed S3-compatible storage (e.g., AWS S3, Cloudflare R2, Backblaze B2)
- Point `S3_ENDPOINT` / `S3_PUBLIC_ENDPOINT` at a managed bucket. The bucket and CORS are provisioned once (console or IaC script) instead of by `storage:bootstrap`.
- **Pros:** storage grows independently of the VM, with provider-grade durability, and video traffic is served by the provider instead of the VM. Code changes are limited to config and the bootstrap step.
- **Cons:** per-GB storage and egress cost varies a lot between providers (check current pricing before choosing). The prod/dev difference is bigger: provider-specific multipart/CORS quirks need a smoke check.

**Recommendation:** Option B. Video size and storage growth are the platform's main cost risk, and moving bytes off the VM disk and network decouples them from the single-VM host (TD-03 A). The S3-only code path makes it a configuration change. Option A is a valid fallback if a zero-cost demo deployment matters more than growth.

**Decision:** _[pending]_

---

## TD-06: Production Mail Delivery

**Scope:** Backend

**Capability:** Ambiente de produção e deploy

**Context:** Account confirmation and password recovery send email through `@nestjs-modules/mailer` over SMTP (`MAIL_HOST`/`MAIL_PORT`/`MAIL_FROM`). Dev uses Mailpit, which captures mail and never delivers it. In production the confirmation link must actually arrive, or new users can't activate their accounts.

**Options:**

### Option A: Transactional email provider over SMTP
- Use an SMTP relay from a transactional email provider. Only env values change (`MAIL_HOST`, `MAIL_PORT`, plus SMTP credentials and TLS keys added to the Joi schema). The sending domain is verified with SPF/DKIM.
- **Pros:** mail is delivered, with no code change beyond auth/TLS env keys. Deliverability is handled by the provider.
- **Cons:** needs a provider account and DNS records on a domain we control. Free tiers cap volume.

### Option B: Keep Mailpit in production (demo mode)
- Deploy Mailpit next to the API, with its UI behind authentication on the edge proxy. Testers read the confirmation mail there.
- **Pros:** zero external dependency; works for a closed demo.
- **Cons:** real users never get their email, so this is not a working production signup flow. Exposing the Mailpit UI is also a data-exposure risk.

**Recommendation:** Option A. Confirmation and recovery are part of the core auth flow, so a production environment where email never arrives isn't really production. The change is limited to SMTP env keys the mailer module already supports.

**Decision:** _[pending]_

---

## TD-07: CI/CD Pipeline

**Scope:** Repo-wide

**Capability:** Ambiente de produção e deploy

**Context:** The repo is on GitHub and follows Git Flow (`dev` integration, `main` production-ready). There is no CI, although `next-frontend-openapi-typing/TD-03` already requires a CI freshness check for `openapi.json` + `types.gen.ts`. The Definition of Done (tests, `tsc --noEmit`, lint) is enforced only by hand today. Depends on TD-03 for the deploy target.

**Options:**

### Option A: GitHub Actions CI + automatic deploy on `main`
- CI on every PR to `dev`/`main`: lint, `tsc --noEmit`, unit + integration + e2e for each subproject (backend e2e with Postgres/Redis/storage service containers), the OpenAPI freshness check, and the full-stack suite (TD-01) against the production images. On push to `main`: build and push images to GitHub Container Registry, then deploy over SSH (`docker compose pull && up -d` on the VM) and run the smoke journeys.
- **Pros:** `main` = production matches the Git Flow contract. Images are built once and promoted as-is. Covers the already-decided freshness check.
- **Cons:** needs a deploy SSH key and registry credentials as repo secrets. A full pipeline run is slower because of the full-stack suite.

### Option B: GitHub Actions CI + manual deploy
- Same CI as A. Deploy is a documented script (or `workflow_dispatch`) run by a person after merging to `main`.
- **Pros:** humans control when production changes; fewer secrets in automation.
- **Cons:** what runs in production can drift from `main`, and the deploy procedure lives in someone's head or a README.

### Option C: Local scripts only (no hosted CI)
- `make`/npm scripts run the checks and deploy from a developer machine.
- **Pros:** no CI setup.
- **Cons:** the already-decided freshness check never runs on PRs. Quality gates depend on discipline.

**Recommendation:** Option A. Git Flow already defines `main` as production-ready, so deploying on merge to `main` follows the existing contract instead of adding a manual step. The same pipeline finally delivers the CI freshness check `next-frontend-openapi-typing/TD-03` decided on.

**Decision:** _[pending]_

---

## TD-08: Database Migrations at Deploy

**Scope:** Repo-wide

**Capability:** Ambiente de produção e deploy

**Context:** Schema changes are TypeORM migrations, run in dev with `npm run migration:run` (ts-node against `src/database/data-source.ts`). Production images contain only compiled `dist/`, and the API and worker must not start against an outdated schema. The categories seed (`npm run seed`) must also exist in production. The choice touches the compose file, the image, the data source and the CD step.

**Options:**

### Option A: One-shot `migrate` service in the production Compose stack
- A service built from the API image runs the compiled migrations (data source in `dist/`) plus the idempotent seed, then exits. `api` and `video-worker` wait for it with `depends_on: condition: service_completed_successfully`, the same pattern as `storage-init`.
- **Pros:** reuses an existing project pattern. Migrations run exactly once per deploy, before any new code serves traffic. They also run in the full-stack test stack (TD-02).
- **Cons:** a failed migration blocks the whole stack from starting (which is also the safe failure mode).

### Option B: API runs migrations on boot (`migrationsRun: true`)
- TypeORM applies pending migrations when the API process connects.
- **Pros:** no extra service.
- **Cons:** the worker can start against the old schema at the same time. It couples app startup to schema changes, and the seed still needs its own path.

### Option C: CD step runs migrations remotely before `up -d`
- The deploy job runs `docker compose run --rm api <migrate cmd>` on the VM, then rolls out the services.
- **Pros:** explicit step, visible in the pipeline log.
- **Cons:** the order lives only in the pipeline. A manual `compose up` (or the test stack) skips migrations.

**Recommendation:** Option A. It extends the `storage-init` pattern the stack already uses and makes "schema first, then API and worker" a property of the Compose file. Every way of starting the stack (CD, a manual restart, the full-stack test run) gets the same guarantee.

**Decision:** _[pending]_

---

## TD-09: Production Secrets and Environment Provisioning

**Scope:** Repo-wide

**Capability:** Ambiente de produção e deploy

**Context:** Production needs real values for `JWT_SECRET`, `JWT_REFRESH_SECRET`, DB/Redis passwords, S3 keys, SMTP credentials (TD-06) and the frontend's `SESSION_PASSWORD` / `API_URL` / `TRUSTED_PROXY_HOPS`. These are validated at boot by the backend Joi schema and the frontend `@t3-oss/env-nextjs` schema. `.env` files are git-ignored today, and the example values (`change-me-in-production`) must never reach production. Depends on TD-07 for how deploys happen.

**Options:**

### Option A: GitHub Actions environment secrets rendered into env files at deploy
- Secrets live in a GitHub `production` environment. The deploy job writes `nestjs.env` / `next.env` on the VM (mode 600) from them before `compose up`.
- **Pros:** one audited source of truth, rotated in one place. The VM keeps no hand-edited state. The `production` environment can require approval.
- **Cons:** secrets transit the CI runner. Adding a key means editing the workflow.

### Option B: Env files maintained by hand on the VM
- An operator creates `.env.production` files on the server once and edits them when values change. The deploy job never touches them.
- **Pros:** secrets never leave the server; simplest.
- **Cons:** no audit trail. Rebuilding the VM means recreating secrets from memory, and drift between documented and real keys goes unnoticed.

### Option C: Docker Compose secrets (files mounted at `/run/secrets`)
- Sensitive values become Compose secrets read from files. The apps read `*_FILE` variables.
- **Pros:** secrets don't show up in `docker inspect` / process env.
- **Cons:** both config layers (`registerAs` + Joi, `@t3-oss/env-nextjs`) would need `*_FILE` indirection, and the secret files still have to be provisioned somehow (A or B).

**Recommendation:** Option A. With automatic deploys (TD-07 A), the pipeline already holds the deploy credentials, so keeping app secrets in the same GitHub `production` environment gives one place to audit and rotate them. It also lets the VM be rebuilt from scratch. Both existing env schemas keep validating what gets written.

**Decision:** _[pending]_

---

## Decisions Summary

| ID | Scope | Decision | Recommendation | Choice |
|----|-------|----------|---------------|--------|
| TD-01 | Repo-wide | Scope and tooling of the main-flow test suite | A (small full-stack Playwright suite against the real stack) | _[pending]_ |
| TD-02 | Repo-wide | Location, environment and test-data strategy of the full-stack suite | A (separate config in `next-frontend/`, prod Compose stack, API-helper setup) | _[pending]_ |
| TD-03 | Repo-wide | Hosting target and production topology | A (single VM, one production Compose stack) | _[pending]_ |
| TD-04 | Repo-wide | Edge reverse proxy and TLS | A (Caddy, automatic HTTPS) | _[pending]_ |
| TD-05 | Repo-wide | Production object storage | B (managed S3-compatible storage) | _[pending]_ |
| TD-06 | Backend | Production mail delivery | A (transactional provider over SMTP) | _[pending]_ |
| TD-07 | Repo-wide | CI/CD pipeline | A (GitHub Actions CI + auto deploy on `main`) | _[pending]_ |
| TD-08 | Repo-wide | Database migrations at deploy | A (one-shot `migrate` Compose service) | _[pending]_ |
| TD-09 | Repo-wide | Production secrets and environment provisioning | A (GitHub environment secrets rendered at deploy) | _[pending]_ |

**Dependencies:** TD-02 depends on TD-01 (and on TD-03 for the stack it targets). TD-04, TD-05, TD-08 and TD-09 depend on TD-03. TD-09 also depends on TD-07. TD-07 runs the TD-01 suite.
