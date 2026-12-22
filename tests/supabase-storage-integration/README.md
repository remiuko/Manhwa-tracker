# Local Supabase Storage trigger integration test

This fixture is used only by the GitHub Actions job `supabase-storage-api-integration`.

The job:
1. Creates a fresh local Supabase stack with the Supabase CLI and Docker.
2. Applies `cover-storage-guard.sql` to that disposable local database.
3. Creates two temporary Auth users and a private `covers` bucket through the local APIs.
4. Exercises the actual local Storage HTTP service for standard INSERT, UPDATE/upsert, DELETE and TUS resumable completion.
5. Confirms that reserved paths are blocked, pre-existing bytes survive blocked updates/deletes, failed uploads are not visible, and another account can use the same logical key.

No Supabase project credentials, paid branch, production database, or hosted Storage bucket are used. All users, objects, reservations, and local containers are disposable.

This is an integration test of the Supabase CLI's local Storage service version. It is stronger than the PostgreSQL role simulation, but it still does not prove the hosted service is running an identical build/configuration. Before production use, compare the local Storage service version with the hosted project's release/migration state and review the migration against the live schema.

The SQL is a test fixture, not a production migration. In particular, the test uses a minimal reservation table and does not implement the complete cover revision protocol, recovery/takeover logic, or legacy client retirement process.
