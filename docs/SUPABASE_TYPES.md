# Supabase TypeScript schema types

Reviewed: 2 December 2026

## Status

This is local development tooling for the planned Supabase adapter. Firebase Authentication and Cloud Firestore remain the active application backend. No Supabase client is initialized by the browser application, and no hosted Supabase project is linked by these commands.

The generated `src/lib/database.types.ts` file is now committed from the local Supabase CLI output. After rebuilding the local database and running the pgTAP security tests, CI runs the generator in check-only mode and fails if the committed definitions drift from the migrated schema. It also uploads the verified file as a `supabase-database-types` artifact with a seven-day retention period.

## Generate the definitions

Requirements:

- Docker Engine or Docker Desktop running.
- Supabase CLI 3.4.0 (stable; the repository pins this version).
- Node.js 22.12+ and npm.

From the repository root:

```bash
npx supabase@3.4.0 start
npx supabase@3.4.0 db reset
npm run db:types
```

The generator writes `src/lib/database.types.ts` from the local `public` schema. Review and commit that generated file with the migration changes it describes.

After a later migration or schema edit, rebuild the local database and regenerate the definitions:

```bash
npx supabase@3.4.0 db reset
npm run db:types
npm run db:types:check
```

The check command regenerates the expected output in memory and compares it with the committed file. It exits non-zero if the file is missing or differs. CI runs this check after rebuilding the local schema and executing the pgTAP suite.

## Safety boundaries

The generator invokes the Supabase CLI installed on `PATH` in GitHub Actions (pinned by `supabase/setup-cli@v3.2.0` to 3.4.0). For local runs it uses the pinned npm package:

```bash
npx --yes supabase@3.4.0 gen types typescript --local --schema public
```

Both paths explicitly target the local Supabase stack and only the `public` schema. On a schema-validation failure, the generator prints a bounded 2,500-character output preview to make CLI format changes diagnosable. It does not use `--remote`, link a hosted project, read a hosted database password, or require a Supabase access token. Do not add a service-role key or a real `.env` file to make type generation work.

Generated TypeScript types describe the database shape; they do not enforce authorization. Row Level Security, table grants and the PostgreSQL tests remain the security boundary. A type-safe client must never be treated as a substitute for RLS.

## Application integration status

The generated file is prepared for a future Supabase adapter, but it is not imported by the current React runtime. The app continues to use Firebase until the intended hosted Supabase project has been connected, its migration history and policies reviewed, and the migration plan explicitly verified.

## Version references

- [Supabase: Generate TypeScript types](https://supabase.com/docs/guides/api/rest/generating-types)
- [Supabase CLI reference](https://supabase.com/docs/reference/cli/supabase-gen-types)
- [Supabase CLI releases](https://github.com/supabase/cli/releases)
- [Supabase setup action releases](https://github.com/supabase/setup-cli/releases)
- [GitHub upload-artifact releases](https://github.com/actions/upload-artifact/releases)

The repository pins Supabase CLI 3.4.0 and uses `supabase/setup-cli@v3.2.0` in CI. On 2 December 2026, the CLI release listing showed newer 3.5 beta and 4.0 next prereleases; this project intentionally stays on the stable 3.4.0 line. The workflow pins `actions/upload-artifact@v7.0.2`, the current stable release reviewed on the same date.
