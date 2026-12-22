# Manhwa Shelf technical audit status

**Branch:** `feature/performance-architecture-v1-16`  
**Release status:** Development-only; not approved for merge or deployment.

This status combines the December 2026 audit findings with the v1.16 fixes and their remaining validation requirements. Source-level tests are evidence of guarded code paths, not proof of live browser or multi-device behaviour.

## Addressed or guarded on the v1.16 branch

### Performance and rendering
- Presentation-only library redraws skip Insights/statistics aggregation and Showcase refresh work.
- Fuse search index, parsed genres and title averages are cached with invalidation based on the underlying data.
- Thumbnail encoding uses asynchronous `canvas.toBlob()` where available, retaining a fallback.
- Cover reconciliation uses Set membership for large local/cloud key collections.
- CSV export builds Blob parts instead of an additional joined export string.
- Title-editor image imports use one batch persistence operation.

### Image and storage integrity
- Cover replacement invalidates derived thumbnails and guards against stale asynchronous thumbnail writes.
- Local cover batches roll back in-memory state when durable persistence fails.
- Cloud image batches wait for all started uploads to settle before reporting failure; successful partial uploads can still leave orphaned objects.
- Local image-store parsing rejects malformed top-level structures and non-string records.
- Corrupt local library and image-store strings are preserved for raw recovery export; local writes are paused rather than overwriting the original data.
- Cloud same-key image reconciliation compares local and cloud contents and stops on divergence before image uploads or local IndexedDB changes.
- Cloud Storage listing keys and downloaded image records are validated before reconciliation.
- IndexedDB key/value snapshots use one readonly transaction.
- Failed cloud library writes retry the same deep snapshot up to three times; this is not a durable offline queue.

### Image revision/fingerprint groundwork
- Added pure SHA-256 fingerprint generation, strict revision-metadata validation and a conservative reconciliation planner.
- The planner distinguishes local-only changes, cloud-only changes, converged identical edits, divergent concurrent edits and legacy records that still require byte verification.
- This is preparatory groundwork only: live cover sync still uses the existing byte-comparison guard. Revision metadata is not yet persisted or used to skip downloads. A follow-up must implement immutable/versioned object writes and conditional metadata compare-and-swap before enabling the fast path.

### Cloud deletion and restore
- Account ownership/adoption guards, tombstones, versioned title states, conditional writes and single-title restore safeguards are implemented on the v1.15/v1.16 development branches.
- Complete paginated reads and malformed baselines fail closed.
- Legacy and new title-state records are reconciled conservatively.

### UI and accessibility
- Current navigation markup selectors are used for wide layout, focus and reduced-motion rules.
- A standalone navigation preview exists; it is not connected to production markup.
- Floating windows use visual-viewport offsets and reflow on resize/scroll, preserve preferred geometry during temporary viewport constraints, and share a recency-ordered stacking system.
- Resize grip target is reduced to 18px to reduce overlap with footer actions.
- Source-level regression tests cover pinch exclusions, drag suppression, viewport reflow and stacking.

### Offline application shell
- Essential shell assets must cache successfully before a new service worker calls `skipWaiting()`; optional images and CDN libraries use best-effort caching.
- Tests verify every numbered JS/CSS asset is listed in the shell.
- Cache version is bumped to `shelf-v37` for the v1.16 application asset changes.

## Remaining risks and release blockers

1. **Real-device UI validation:** iPad Safari checks remain outstanding for keyboard interaction, rotation, drag/tap, pinch, two-finger scrolling, resize/footer hit targets, navigation overflow, VoiceOver and reduced motion.
2. **Real cloud isolation and concurrency:** a second authenticated account and a second device are needed to validate account isolation, offline edits, concurrent title changes, delete/restore and reconnect behaviour. Current automated tests use isolated fixtures, not production accounts.
3. **Image conflict resolution:** the current same-key guard pauses safely but does not offer an in-app resolver. It downloads overlapping cloud images for comparison on each sync, which can be expensive for large libraries. A proposed immutable-object + per-user pointer + conditional-update protocol is documented in `docs/COVER-REVISION-PROTOCOL.md`. Unit-tested planning helpers exist, but active sync still uses byte comparison until migration, CAS, stale-client and recovery tests pass.
4. **Cross-table atomicity:** tombstone/title-state writes and the library row are not one database transaction. A narrow race can require a later sync pass to converge.
5. **Partial cloud image writes:** a failed multi-image upload can leave successfully uploaded but unreferenced objects. Automatic deletion remains unsafe without a complete reference audit across titles, backups and devices.
6. **Offline durability:** after all bounded cloud write retries fail, unsynced in-memory changes are not held in a durable offline queue. Export before reload when warned.
7. **Raw recovery limits:** raw exports preserve data only if the browser can still read it. They are preservation copies, not automatic repair files. Validate the export flow on iPad before release.
8. **Legacy clients:** older clients do not understand versioned title-state records. All devices need a compatible client before relying on the new restore protocol.
9. **Supabase configuration:** leaked-password protection remains disabled in Auth settings from the previous read-only audit. No production setting or schema change has been made.

## Evidence and release gate

The latest source/test milestone has **160 automated tests passing with zero failures** on both the development and clean review branches. See [development run 51139856820](https://github.com/remiuko/Manhwa-tracker/actions/runs/51139856820) and [clean review run 51139868687](https://github.com/remiuko/Manhwa-tracker/actions/runs/51139868687).

Use `RELEASE-CHECKLIST.md` before any release. A passing CI run does not authorise merging, deployment, production database changes or Supabase policy changes. Those actions require explicit user approval.


## Review-branch history hygiene

The original development branch accumulated 412 commits ahead of `main`, although its net change against `main` is limited to 30 files. To make later review easier, the same 30 changed file contents were copied onto `feature/v1-16-clean-review-base`, created directly from the current `main` head. Git blob hashes were checked for all 30 files and matched exactly. The clean review branch is 32 commits ahead of `main` (30 file snapshot commits, the CI trigger update and one status-document update); it has its own passing CI run. This is a review-friendly snapshot, not a merge or deployment. Continue to keep `main` untouched until explicit approval.
