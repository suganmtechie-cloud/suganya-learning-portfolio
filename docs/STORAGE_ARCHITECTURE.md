# Learning Studio storage architecture

## Current implementation

The React workspace uses a small, typed storage boundary rather than importing a database SDK into feature components.

- `src/lib/pathwayStore.ts` defines the `PathwayStore` contract: list, save and remove pathways for an owner.
- `src/lib/pathwayRepositoryFactory.mjs` validates the adapter, owner/pathway identifiers and nested outline structure before delegating operations.
- `src/lib/pathwayRepository.ts` selects the active adapter and preserves the API currently used by the workspace.
- `src/lib/firebasePathwayStore.ts` implements the contract with Cloud Firestore.
- `src/lib/firebase.ts` initializes the Firebase browser client from `VITE_FIREBASE_*` build variables.

The current Firestore layout is `users/{uid}/pathways/{pathwayId}`. Every adapter operation receives the authenticated owner's ID. The repository boundary rejects blank owner IDs and pathway IDs, non-object modules/lessons, missing or duplicate nested IDs, and outlines exceeding 12 modules or 20 lessons per module before any adapter call. These are structural input checks, not authorization: Firestore Security Rules remain responsible for enforcing that the authenticated Firebase UID matches the owner ID.

Browser-saved lesson drafts are normalized when restored. Invalid lesson records, unsafe external URLs, blank or oversized identifiers, and duplicate lesson IDs are discarded; accepted IDs are trimmed and lesson positions are rebuilt into a contiguous sequence. This keeps React keys and persisted outline identifiers stable when older or malformed browser data is loaded. Normalization is a recovery boundary, not a substitute for validating writes or enforcing database authorization.

Browser-saved pathway modules are normalized through the same recovery boundary. Blank, oversized and duplicate module IDs and invalid module titles are discarded; accepted IDs/titles are trimmed, module estimates and text fields are bounded, nested lessons use the lesson normalizer, and positions are sorted then rebuilt contiguously. The pathway is capped at 12 restored modules. Valid modules survive when neighboring records are malformed.

## Supabase migration status

Supabase SQL files in `supabase/migrations` are repository artifacts only. The local Supabase CLI and PostgreSQL CI suite validate the committed migrations, but the hosted project and its migration history have not been inspected through a connected Supabase project. No hosted migration has been applied and no Supabase adapter is active.

Do not infer a connected Supabase project from the presence of SQL files or generated TypeScript definitions.

## Requirements before adding a Supabase adapter

1. Confirm access to the intended Supabase project and inspect its actual schema and migration history.
2. Review every table's Row Level Security policies before enabling browser access. Owner-owned rows must use `auth.uid()`; child rows must prove ownership through their parent relationship.
3. Map Firebase pathway, module and lesson records to the relational schema, including stable IDs, ordering, timestamps and legacy records.
4. Supabase Auth identity and Firebase UIDs are different identity domains; plan an explicit account/data migration rather than assuming they match.
5. Use only the Supabase project URL and publishable key in browser configuration. Keep service-role keys and database credentials out of the client and Git history.
6. Keep Storage buckets private by default and add object policies tied to authenticated ownership before uploading learner or course files.
7. Test owner access, cross-user denial, published-course reads and learner-progress writes against the real project before switching the active adapter.
8. Use one active write backend during migration. Do not dual-write to Firebase and Supabase without a separately designed reconciliation strategy and tested rollback plan.

Once the Supabase adapter is verified, selection should be changed in `src/lib/pathwayRepository.ts`. The React workspace should not need to know which database is active.

## Repository boundary checks

The repository factory validates owner and pathway identifiers plus the nested module/lesson outline shape and configured collection limits. These checks catch malformed data before it reaches a storage adapter; they do not replace database authorization rules or content validation.

Run:

```bash
npm run test:unit
npm run typecheck
npm run build
```


## Browser-to-cloud draft migration

On sign-in, the workspace loads the cloud snapshot first and treats an existing cloud pathway as authoritative when its ID also exists in browser storage. Browser-only drafts are then saved sequentially. A failed save is recorded without stopping later drafts from migrating; all normalized drafts remain in browser storage. The status message reports the number migrated and the number still local. A later sign-in or page reload retries remaining browser-only drafts. This is a best-effort migration, not a transactional multi-document operation; do not clear browser storage until cloud records have been independently verified.


## Browser/cloud draft conflicts

When a browser draft and a cloud pathway share an ID but contain different data, the cloud version remains the active workspace record. The migration helper returns both versions as a conflict instead of silently treating them as identical. The workspace stores the browser snapshot separately under the browser-local key `suganya-learning-pathway-conflicts-v1` and displays a review-needed notice. This backup is device/browser-local, is not synchronized, and can be lost if site data is cleared. Do not clear browser storage until a conflict has been reviewed. Automatic merging is intentionally avoided because the application cannot infer which individual fields represent the learner's intended latest edits.


## Explicit browser/cloud conflict review

Signed-in learners can review each saved browser/cloud conflict in the pathway workspace. The cloud and browser summaries are shown separately, and the learner explicitly chooses which version remains active. Choosing the cloud version archives the browser copy locally. Choosing the browser version first archives the cloud copy, then saves the selected browser version to Firestore; if that save fails, the conflict remains available for retry. The unselected version is retained in the browser-local recovery archive under `suganya-learning-pathway-recovery-archive-v1`. Both the conflict list and recovery archive are device-local and are not a substitute for an exported backup. Automatic merging is not performed.

## Recovery archive review and export

The signed-in workspace includes a read-only recovery archive viewer. Learners can inspect archived pathway titles, source, module counts and archive dates, then export one entry or the full archive as versioned JSON. Export files are backups only and are not automatically imported or restored. The parser accepts only the documented format/version, caps imports at 2 MB and limits retained entries to the latest 100. Archive data remains browser-local until the learner exports it; treat exported programme content as private. No automatic import into Firestore is enabled.


## Recovery file import and restore

The Recovery Archive accepts only version-1 JSON exports up to 2 MB. Imported entries are checked against the pathway contract before a preview is shown: pathway IDs must match their archive entry, titles/audience/outcomes and levels must be valid, programme duration is limited to 1–40 hours, and outlines are limited to 12 modules and 20 lessons per module. Nested module and lesson identifiers must be unique; lesson formats and text/estimate bounds are checked and positions are rebuilt in order.

Import is a two-step operation: select a file and review its pathway preview, then explicitly confirm restoration. Before saving, the workspace checks the signed-in user's cloud pathways. If the same pathway ID already exists, restoration is rejected rather than overwriting that record. A successful restore writes through the existing Firebase repository boundary and updates the visible workspace. The exported source file is not modified.

The import validation is a client-side safety check, not an authorization boundary. Firebase Security Rules and the repository's server-enforced limits remain authoritative. Recovery files can contain confidential course content; keep them private and do not include identifiable learner data.


## Learner progress tracking

Each pathway card includes lesson completion checkboxes and a summary of completed lessons, completed modules and overall percentage. Completion records are keyed by the signed-in Firebase UID (or a separate anonymous-browser scope) and pathway ID in browser local storage. When a pathway outline changes, saved completion IDs that no longer exist in that outline are ignored.

This first progress increment is intentionally device-local. It does not write learner activity to Firestore or Supabase, and it does not provide cross-device reporting. Before enabling cloud progress, define a dedicated learner-progress record, verify account ownership in Firestore Security Rules (or Supabase RLS if that backend is activated), and test that one learner cannot read or modify another learner's records. Do not store identifiable learner information in progress metadata.


## Certification readiness indicator

The pathway progress panel derives a transparent completion-readiness status from the current lesson completion summary. The initial criterion is 100% completion of at least one configured lesson; the pure assessment helper accepts a validated percentage threshold for future programme-specific criteria. It reports `not-configured`, `in-progress` or `ready-for-review` and the number of outstanding lessons.

This indicator is not a certificate and does not issue credentials. Assessment results, attendance, identity checks and facilitator/manager approval are not currently represented in the pathway model and must be verified separately before a certificate is awarded. Readiness is calculated locally from browser-stored progress; it is not an authoritative or cross-device record. Do not use it as proof of formal qualification.
