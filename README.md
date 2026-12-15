# Dr. Suganya M | Learning & Development Portfolio

A growing Learning & Development application: portfolio, learning pathway design, reusable resources and learner progress.

## Technology

- **Frontend:** React 19, TypeScript, Vite 8 and Tailwind CSS 4
- **Cloud data and identity:** Firebase Authentication and Cloud Firestore
- **Hosting:** GitHub Pages with GitHub Actions
- **Optional server API:** Node.js 22 and Express for future trusted server-side workflows

## Architecture

The original static portfolio and its resources remain at the repository root. The React Learning Studio lives in `src/` and `app/`.

Firebase Authentication provides email/password sign-in. The React workspace uses a typed `PathwayStore` contract, currently implemented by a Cloud Firestore adapter that stores each user's pathways under `users/{uid}/pathways`. Firestore Security Rules restrict each signed-in user to their own documents and deny access to all other document paths by default. Pathway writes also use an explicit top-level field allowlist, field type/size checks, an ID-to-document-path check, immutable creation time and a server-generated update timestamp. The nested module list is count-limited; every nested module/lesson field is not yet independently validated by Firestore Rules. See [Firestore security contract](docs/FIRESTORE_SECURITY.md) before adding learner records. Runtime authorization tests now exercise the rules in the local Firestore emulator. Authentication, Firestore, the module editor and the resource library are loaded on demand to keep the initial workspace lighter. See [storage architecture](docs/STORAGE_ARCHITECTURE.md) and [performance architecture](docs/PERFORMANCE.md) before changing the backend or loading boundaries.

The Firebase browser configuration is supplied through GitHub Actions repository secrets at build time. Supabase SQL files in `supabase/migrations` are not evidence of a live connection or applied migrations; the Supabase adapter remains inactive until the project and its RLS policies can be verified. Firebase web configuration is not a server credential; authorization is enforced by Authentication and Firestore Security Rules. Never add a Firebase service-account private key or Admin SDK credential to a browser build.

The Supabase migrations are source artifacts until a connected project has been inspected and the pending migrations applied. See [Supabase database security review](docs/SUPABASE_SECURITY.md) for the table-grant matrix and migration checklist. A separate [local pgTAP suite](docs/SUPABASE_DATABASE_TESTING.md) now executes the migrations against local PostgreSQL and tests learner/owner authorization; it does not connect to a hosted Supabase project.

## Current React workspace

- Create and retain learning pathway drafts with an audience, practical outcome, level and duration.
- Add up to 12 modules to each pathway, with a learning objective, optional activity notes and estimated minutes.
- Add up to 20 lessons per module, using text content or HTTPS links for video, PDF and other resources; edit, reorder and estimate lesson time.
- Edit, remove and reorder modules. A time-allocation indicator compares module estimates with the overall programme duration.
- Sign in or create an account using Firebase Authentication.
- Save pathway and module changes to the signed-in user's Firestore collection.
- On first sign-in, merge browser-saved drafts into the cloud account without duplicating records that already exist there. The browser copy is retained as a local backup.
- Browse five built-in L&D resources covering design, assessment, feedback, facilitation and course templates. Add HTTPS references and filter the library; custom links remain in the current browser only.
- Track lesson completion and pathway progress locally per signed-in Firebase account. A completion-readiness indicator identifies pathways ready for certification review; it does not issue certificates or replace assessment, attendance or facilitator approval. Progress is not yet synchronized across devices. Reflection and cloud resource storage remain roadmap areas.

## Run locally

Requirements: Node.js 22.12+ and npm. Java 21+ is required only for Firestore emulator tests. Docker Engine or Docker Desktop is required only for local Supabase database tests.

```bash
npm ci
cp .env.example .env.local
# Fill in the Firebase Web App configuration values.
npm run dev
```

See [Firebase setup](docs/FIREBASE_SETUP.md) for project creation, Authentication, Firestore rules and GitHub Actions secrets. See [resource library guidance](docs/RESOURCE_LIBRARY.md) for built-in assets and local-only custom links. See [performance architecture](docs/PERFORMANCE.md) for deferred loading and browser verification steps.

## Supabase database tests (local only)

With Docker running, install/use Supabase CLI 3.4.0 and run:

```bash
npx supabase@3.4.0 start
npx supabase@3.4.0 db reset
npx supabase@3.4.0 test db
```

The reset recreates the local database from committed migrations and removes local data not recreated by migrations or seed files. Supabase CLI v3 targets the local stack by default. The CI job does not link, inspect or modify a hosted Supabase project. After resetting the local schema, generate or check the TypeScript database definitions with `npm run db:types` or `npm run db:types:check`; see [Supabase TypeScript schema types](docs/SUPABASE_TYPES.md). See [database test coverage and safety notes](docs/SUPABASE_DATABASE_TESTING.md).

## GitHub Pages deployment

The workflow builds the React app and publishes it alongside the existing static portfolio. Add the six `VITE_FIREBASE_*` repository secrets under **Settings → Secrets and variables → Actions**. Without these values, the app still builds and retains browser-only drafts, but cloud sign-in remains disabled.

## Optional Express API

The existing Express API is separate from the React app and is not currently used for pathway storage. Future server-side features should use Firebase Admin SDK only in a trusted server environment, with service-account credentials stored as server secrets and never exposed to the browser.

Install the backend dependencies reproducibly with `npm --prefix backend ci`, then run its tests with `npm --prefix backend test`.

## Scripts

- `npm run dev` — React development server
- `npm run typecheck` — TypeScript checks
- `npm run test:unit` — dependency-free feature-model, repository-boundary, Firestore and Supabase migration contract tests
- `npm run test:rules` — runtime Firestore authorization tests against the local emulator (Java 21+)
- `supabase test db` — PostgreSQL migration and RLS authorization tests (Supabase CLI 3.4.0 and Docker; local stack only)
- `npm run db:types` — generate TypeScript definitions from the local Supabase schema
- `npm run db:types:check` — verify the committed database definitions match the local schema
- `npm run build` — typecheck and production build
- `npm run api:dev` — optional Express API in watch mode
- `npm run api:test` — backend tests

## Privacy and security

Do not add personal contact details, private learner information or confidential employer materials to this public repository. Never commit `.env.local`, Firebase service-account files, private keys or Admin SDK credentials. Publish the Firestore rules before using cloud data. Run `npm run test:rules` after changing Firestore rules; emulator tests do not deploy rules to production.

## Continuous integration

GitHub Actions uses committed npm lockfiles and `npm ci` for repeatable frontend, Firestore Emulator and backend checks. A separate Supabase job starts a disposable local stack, rebuilds it from the committed migrations and runs pgTAP RLS tests; no hosted Supabase credentials are used. The Node setup action caches npm's package data using the matching lockfile as its cache key. The deployment workflow publishes the React Learning Studio alongside the existing static portfolio. See [CI and dependency maintenance](docs/CI.md) for the reviewed action versions, lockfile refresh process, cache configuration and verification steps.
