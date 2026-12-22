# MANHWA SHELF — CLOUD DELETION PROTOCOL DESIGN
Version: v1.15 design checkpoint
Status: DESIGN ONLY — NOT ENABLED IN THE APPLICATION

## 1. CURRENT FAILURE MODE

The current Supabase synchroniser stores the library as one `shelf_docs` row at
`path=library`, with `data.items` containing the title array. Its merge is a
union keyed by `kind + normalised title`; when two copies disagree, the record
with the newer `updated` value wins. A missing record has no representation.
Consequently, a title removed on one device can be copied back from another
device during a later merge.

A tombstone must therefore be durable independently of `data.items`.

## 2. WHY A SIMPLE PATCH IS NOT SAFE

Do not add a `tombstones` property only inside the existing `library` row.
Older deployed clients replace the row's `data` value with `{ items: [...] }`.
They do not know about that property and can erase it on their next write.
They also do not filter deleted records when merging. A client-only patch to the
existing row is therefore not a compatibility boundary.

## 3. PROPOSED COMPATIBLE STORAGE SHAPE

Keep the existing row unchanged:

- `path = library`
- `data = { items: [...] }`

Store each deletion in a separate row in the same `shelf_docs` table:

- `path = deleted/<UTF-8-hex-encoded-existing-title-key>`
- `data = { key: <existing keyOf value>, deletedAt: <epoch-ms>, version: 1 }`

The existing key is the same identity already used by the current merge:

```js
(kind || '') + '|' + String(title || '').trim().toLowerCase()
```

This proposal intentionally reuses the existing identity semantics. It does
not solve the pre-existing limitation that two records with the same kind and
normalised title are treated as one identity by cloud merge.

Older clients query only `path=library` and therefore neither read nor replace
the separate `deleted/...` rows. New clients query the deletion-row prefix and
filter tombstoned identities before merging or writing the library row.

No new SQL table is proposed, but this is conditional on the deployed Supabase
RLS policies allowing the signed-in user to select, insert and delete these
additional `shelf_docs` paths. The source code cannot establish that policy.
It MUST be verified against the real backend before enabling this protocol.

## 4. REQUIRED SYNC ORDER

**A. Account guard**

Check the remembered cloud account ID before reading or changing the local
library, covers, library row or deletion rows. A mismatch pauses sync.

**B. Read phase**

Read the local library, the current `library` row, and all `deleted/...`
rows. Paginate deletion rows. Validate every returned tombstone's shape and
ensure its `key` matches the key encoded in its path.

**C. Bootstrap phase**

Existing v1.14 devices have no deletion baseline. On their first upgraded
sync, do NOT infer deletions from differences between local and remote
arrays. A difference may pre-date the upgrade and cannot safely be
classified. Establish a baseline from the union of the two current copies,
after applying any already-existing tombstones. Explain that only deletions
made after this one-time baseline can be propagated automatically.

**D. Record new local deletions**

Persist newly detected tombstones BEFORE writing a library array that omits
those titles. Use conditional writes/retries so simultaneous devices do not
silently overwrite each other's deletion rows. If a tombstone cannot be
confirmed on the server, stop this sync pass; do not fall back to the old
union merge.

**E. Merge and filter**

Merge ordinary additions/edits using the existing timestamp policy, then
remove every identity with an active tombstone. Re-check tombstones before
committing the resulting `library` row. Keep the existing conditional
`updated_at` write check for the library row.

**F. Save baseline**

Only after the deletion rows and library write have been confirmed, update
local sync metadata with the current identity set and cloud row version.
Failed or interrupted passes must remain retryable and must not advance the
baseline prematurely.

## 5. RESTORE / UNDELETE

A tombstone must not disappear merely because a title with the same key is
imported or re-added. Otherwise an old device could accidentally resurrect it.

The cloud panel needs an explicit Deleted titles / Restore workflow. A restore
must be an intentional user action that:

1. Retrieves the selected deleted title from a recoverable copy or asks the
   user to restore it from a backup/device that still has it.
2. Writes the restored title to the library row using the normal conditional
   update.
3. Removes that title's tombstone only after the library write succeeds.
4. Reports partial failure without pretending the restore completed.

A deleted title's full content should not be copied into a tombstone row. The
current sync document may no longer contain its last version after deletion.
The app-data backup introduced in v1.14 is not a substitute for the existing
full title-and-image JSON backup. Users should export the full library before
any future migration that changes deletion semantics.

## 6. OLD-CLIENT COMPATIBILITY

**Old client writes library row, deletion row absent:** New client sees no
tombstone and behaves normally.

**New client records deletion, old client later uploads stale title:** Tombstone
remains in its separate row. New client filters the stale title again and
rewrites the library row. The old client may temporarily display the stale title
until it is upgraded; it cannot be made deletion-aware by a server-side
client-only change.

**Old client is the only client used after a deletion:** It cannot honour the
tombstone. The deleted title may remain visible on that old client. Do not
claim full cross-version deletion guarantees.

**New client cannot read/write deletion rows due to RLS/network failure:**
Pause cloud sync before any union merge or library write. Never silently
downgrade to tombstone-unaware sync after deletion support is enabled.

## 7. RETENTION AND GROWTH

Do not automatically purge tombstones in the first release. An old device may
remain offline for months and later upload an old copy. Safe compaction needs
per-device acknowledgement or a server-enforced minimum client protocol
version, neither of which exists in the inspected source. Track tombstone count
and payload size; if limits become material, design a separate acknowledged
compaction protocol rather than deleting markers by age.

## 8. DEPLOYMENT GATE — MUST PASS BEFORE IMPLEMENTATION IS ENABLED

- [ ] Verify Supabase RLS allows the authenticated owner to select
      `path=like.deleted/*` rows.
- [ ] Verify the owner can insert a deletion row and read it back.
- [ ] Verify the owner can delete exactly one selected tombstone for restore.
- [ ] Verify a second account cannot read, alter or delete the first account's
      deletion rows.
- [ ] Verify two devices creating different tombstones concurrently do not
      overwrite each other.
- [ ] Verify an old client updating `path=library` leaves deletion rows intact.
- [ ] Verify the REST API's pagination and conditional-write behaviour for the
      deployed table and its actual indexes/policies.
- [ ] Verify a backup can restore a title before a tombstone is removed.

If any permission test fails, stop. Do not weaken RLS or expose the table to
unauthenticated access as a workaround. The backend owner must make a reviewed
policy/schema change first.

## 9. REGRESSION SCENARIOS REQUIRED FOR THE IMPLEMENTATION MILESTONE

- Local deletion propagates to a second upgraded device.
- Remote deletion propagates to a second upgraded device.
- An old client re-uploads a stale title; upgraded client still suppresses it.
- A new title with a different key is unaffected by an unrelated tombstone.
- Case/whitespace normalisation matches the existing `keyOf` behaviour.
- First upgraded sync bootstraps without inferring historical deletions.
- Failed tombstone insert prevents the library write.
- Failed library write leaves tombstone and baseline in a retryable state.
- Two concurrent deletions are both retained.
- Explicit restore writes the title before removing its tombstone.
- Account switching is blocked before deletion rows or local library are read.
- Corrupt, malformed, mismatched-path and oversized tombstone records fail
  closed without changing the library.

## 10. CURRENT DECISION

Do not ship deletion-sync code in v1.15 yet. The source archive contains the
client implementation but not the deployed Supabase RLS policy definitions or
backend migration/configuration. The separate-row protocol is the least
invasive compatibility design found in the inspected client code, but the RLS
and concurrency gates are unresolved. Until verified, retain the current
behaviour and warn that cross-device deletions are not guaranteed.
