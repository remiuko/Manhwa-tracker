# Cover revision and fingerprint protocol

**Status:** design and unit-tested planning groundwork only. This document does not authorise production schema changes, cloud writes, or deployment.

## Goals

- Avoid downloading every overlapping image merely to compare its contents.
- Detect independent offline edits instead of treating the largest revision as the winner.
- Never overwrite a cloud or local image until its expected version is confirmed.
- Migrate existing Storage objects and legacy `shelf_docs` cover rows without forcing users to re-upload images.
- Keep account isolation enforced by the existing per-user Storage path and `shelf_docs` RLS.

## Proposed representation

Keep the image object immutable after upload. New objects use a versioned path under the existing per-user prefix, conceptually:

```text
covers/<user-id>/<hex-key>/<revision>-<sha256>.bin
```

A small pointer record lives in the existing `public.shelf_docs` table at a per-user path such as `cover-state/<hex-key>`. Its JSON data contains a schema version, logical key, positive revision, SHA-256 fingerprint, and exact immutable object path. The object path is data, not a URL supplied by a client.

The local IndexedDB store keeps the last acknowledged cloud baseline (revision and fingerprint) separately from the current cover bytes. This baseline is essential: it tells us whether the local copy changed since the last successful sync. A cached fingerprint without a baseline cannot distinguish an offline edit from an old copy.

No new table is required for the first implementation. A read-only inspection of the connected project on 22 Dec 2026 confirmed `shelf_docs` has `(user_id,path)` as its primary key, `data jsonb`, `updated_at timestamptz`, RLS enabled, and an owner policy applying `auth.uid() = user_id` in both `USING` and `WITH CHECK`. The `authenticated` role currently has SELECT/INSERT/UPDATE privileges needed for pointer operations. This is schema evidence, not proof that the proposed conditional PostgREST filters have been exercised. Verify live grants, RLS and PostgREST behaviour again immediately before implementation; do not infer permissions from this proposal.

## Sync protocol

1. Read and validate the pointer metadata for the user's cover keys. Reject malformed, duplicate, unknown-version, or cross-key records.
2. Compare local fingerprint, remote fingerprint, and the last acknowledged baseline:
   - neither changed: no transfer;
   - only local changed: prepare an immutable upload;
   - only remote changed: download and verify the pointed-to object before local commit;
   - both changed to identical content: converge without conflict;
   - both changed to different content: preserve both and report a conflict.
3. Upload changed local bytes to a new immutable object path. Never overwrite the previous object.
4. Advance the pointer with a conditional update that matches the previously observed revision/fingerprint (and the row's observed `updated_at` where available). Treat zero updated rows as a concurrency conflict; re-read and re-plan. For a missing pointer, attempt insert and treat a uniqueness conflict as a signal to re-read, not as permission to overwrite.
5. Only after the pointer update is confirmed, advance the local acknowledged baseline. For downloads, verify the object fingerprint before atomically replacing local bytes and baseline.
6. If upload succeeds but pointer CAS fails, the new immutable object is an orphan, not data loss. Record/observe it for later conservative cleanup; never delete it until a complete reference audit proves it is unreferenced.

## Important correctness rules

- Revision numbers are per logical cover and are useful for sequencing, but they are **not** a last-write-wins authority. Two offline devices can both create revision 2. The baseline fingerprint determines whether one side changed; divergent changes on both sides are conflicts even if their revision numbers differ.
- Fingerprint equality can skip byte downloads only when metadata is trusted and the metadata was committed with the immutable object pointer. Legacy objects and metadata-less records continue through the existing byte-verification path.
- Fingerprint the exact persisted object representation (the bytes produced by the same packing routine used for Storage upload), not an unrelated thumbnail or resized rendering.
- SHA-256 equality detects content equality; it does not authenticate an object or replace RLS/account checks.
- The image object must be uploaded and verified before publishing its pointer. Pointer publication uses compare-and-swap. The two operations are not a database transaction, so failed pointer publication can leave an orphan object.
- Keep the current byte-comparison guard active until end-to-end tests prove metadata migration, conditional writes, stale clients, and recovery. Do not enable a metadata-only fast path early.

## Migration and rollout

- Existing Storage objects retain their current paths and remain readable.
- On first encounter, legacy objects are fingerprinted after download and their baseline is established only after a safe successful reconciliation.
- New versioned objects and pointer records can be introduced additively. Do not delete legacy objects during migration.
- Old clients do not understand the pointer protocol. Rollout must preserve legacy compatibility and must not let an old client overwrite a new pointer-managed image. If compatibility cannot be guaranteed, gate the fast path until all devices are upgraded.
- No Supabase DDL is currently proposed. If future testing demonstrates a need for a new table, design RLS, grants and migration separately and obtain explicit approval before production changes.

## Required tests before enabling the fast path

- two devices editing the same key offline to different contents;
- two devices independently producing identical contents;
- local-only and cloud-only updates;
- same revision with divergent fingerprints and different revisions with divergent fingerprints;
- pointer CAS losing a race to another device;
- object upload succeeds but pointer CAS fails;
- pointer succeeds but local baseline persistence fails;
- interrupted/partial downloads and fingerprint mismatch;
- malformed metadata, missing objects, duplicate keys and legacy rows;
- two-account isolation and stale-client compatibility;
- large-library transfer counts and elapsed-time benchmark against the current overlap-download implementation.

## Current implementation boundary

`js/26-cloud-sync.js` now contains SHA-256 hashing over the exact packed Storage Blob; strict revision and pointer validation; a conservative reconciliation planner; canonical account/key/revision-bound object paths; complete paginated pointer reads; conditional PostgREST pointer writes; immutable Storage upload and download verification; and a per-cover orchestration helper that uploads before publishing a pointer, downloads only after fingerprint verification, and leaves an uploaded object orphaned rather than overwriting a concurrent winner when pointer CAS fails. The CAS checks the observed revision, fingerprint and `updated_at`; stale writers, same-revision tampering, missing/regressed pointers and malformed timestamps fail closed. If a retry or competing device has already published the exact same fingerprint at a newer revision, the writer returns that confirmed winner as an idempotent convergence rather than reporting a false conflict. Local `coverVersions` baseline metadata has strict validation, monotonic advancement helpers and preservation across ordinary library sync updates, but active cover sync does not yet advance it from verified pointer results. A one-time `migrateLegacyCover()` helper is now prepared for the migration stage. It refuses to run when a versioned pointer already exists, validates both records, compares the complete packed representation (not just the image data URL), publishes an immutable revision only when local/legacy records agree, returns legacy-only data for a later local commit, and never deletes the old object. Regression tests cover these migration preconditions and conflict cases alongside packed-byte hashing, pointer pagination, stale writers, divergent and identical CAS races, upload/download integrity, interrupted retries, orphan safety, local-only/remote-only reconciliation and divergent concurrent edits. These helpers remain separate from active `covers()` reconciliation: the live path still uses legacy object paths and downloads overlapping objects for `assertSameCover()` byte comparison. Legacy migration, baseline advancement through the live sync path and stale-client compatibility are not complete, so the metadata-only fast path remains disabled.


## Additional active-sync race guards

The legacy `covers()` path has two extra protections while the versioned protocol remains inactive:

- A cover upload no longer sends `x-upsert: true`. If another device creates the same legacy object after this device's listing, Storage rejects the duplicate instead of allowing a stale listing to overwrite the newer image. The sync stops and a later pass can compare the copies.
- Remote downloads are staged and validated first, then each target key is re-checked inside the single IndexedDB read/write transaction. If a user adds a local image while the remote download is in flight, the transaction leaves that new local value untouched.

Both race windows have regression tests. They are source-level transaction tests, not live multi-device tests.
