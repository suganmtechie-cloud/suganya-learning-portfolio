# Day 30 — Security and release readiness review

Reviewed: 16 December 2026

## Scope

This is a repository-source review of the Learning Studio at the end of the 30-run development sequence. It is not a penetration test, production configuration audit, or proof that deployed rules match the checked-in rules.

## Verified repository state

- Default branch: `main`.
- Frontend: React 19, TypeScript, Vite 8 and Tailwind CSS 4.
- Active cloud data adapter: Firebase Authentication and Cloud Firestore.
- Firestore pathway documents are scoped below `users/{uid}/pathways/{pathwayId}`.
- The catch-all Firestore rule denies access to all other document paths.
- Learner lesson progress is stored in browser local storage and is not synchronized across devices.
- Certification readiness is a learning-completion indicator only; it does not issue certificates.
- Supabase migrations and pgTAP tests are repository artifacts. No hosted Supabase project was connected or modified during this review.

## Day-30 hardening change

Certification readiness now derives its percentage from validated completed and total lesson counts. It no longer trusts the caller-supplied percentage. The supplied total must match the lesson count in the pathway, and completed lessons must be an integer within the range zero through total lessons.

This prevents inconsistent progress data such as zero completed lessons paired with a forged 100% percentage from making a pathway eligible for review.

## Security boundaries and remaining limitations

1. **Firestore ownership:** Path-based ownership is enforced for pathway documents. Runtime emulator tests exist, but this run did not execute the full emulator suite or deploy rules.
2. **Nested pathway data:** Firestore Rules cap the module list but do not validate every nested module and lesson field. Do not store sensitive assessment submissions or certification evidence inside this nested structure.
3. **Learner progress:** Progress remains browser-local. It is not a trusted attendance, assessment, or certification record.
4. **Certification:** Readiness does not establish assessment pass, attendance, identity verification, facilitator approval, or certificate issuance.
5. **Recovery files:** JSON backups may contain programme content. Treat them as private data; validate imports and avoid automatic overwrite.
6. **Supabase:** The hosted project, migration history, grants, RLS policies and service-role privileges remain unverified. Do not apply repository migrations to production until the target project and migration history are confirmed.

## Required pre-production actions

- Run `npm ci`, `npm run typecheck`, `npm run test:unit`, `npm run test:rules`, and `npm run build` in the intended environment.
- Review GitHub Actions results for the final commit and verify the deployed Pages application in a browser.
- Confirm Firestore rules deployed to the intended Firebase project match the reviewed repository version.
- Confirm GitHub Actions secrets contain only the required Firebase web configuration; never place service-account credentials in browser build variables.
- Before cloud learner progress is introduced, model each learner record as separately owned data and add explicit authorization tests.
- Before certificate issuance is introduced, define assessment, attendance, approval, revocation and audit requirements.
- Before enabling Supabase, inspect the intended hosted project, compare its migration history, review table grants and RLS policies, back up or use staging, apply only reviewed pending migrations, and verify policies as multiple user roles.

## Final status

The 30-run application progression has reached its planned final review. The React Learning Studio and original static portfolio coexist in the repository. The final progress-integrity hardening change is committed separately. Hosted Supabase migration, production rule deployment, full end-to-end browser verification and any formal certification workflow remain outside the verified scope of this review.
