# Architecture milestone 1 — state ownership and dependency map

**Status:** Complete as an inventory and migration contract. This document does not claim that the state migration itself is complete.

**Scope:** `feature/performance-architecture-v1-16` only. The production branch and production Supabase project are outside this milestone.

## What is already established

The application has several explicit service boundaries:

- `ShelfStorage` in `js/01-core.js` owns IndexedDB access and the typed local library/cover storage operations.
- `ShelfDomain.cleanTitle` in `js/04-import-export.js` owns title normalisation.
- `ShelfCovers` in `js/03-library-render.js` is the public cover-operation API; its write implementations remain in the storage module.
- `ShelfRecovery` in `js/02-storage-sync.js` exposes preserved raw records for recovery exports.
- `ShelfSyncState` in `js/02-storage-sync.js` exposes sync status without exposing the mutable sync object.
- `js/26-cloud-sync.js` consumes `ShelfStorage` rather than reaching into IndexedDB directly.

These are real boundaries already enforced in part by `tests/core-bootstrap-ownership.test.js`.

## Current shared-state map

| State or responsibility | Current owner / definition | Current consumers and coupling | Intended boundary |
| --- | --- | --- | --- |
| Main title collection | `js/01-core.js` privately owns the collection and exposes `window.ShelfLibraryState` (`items`, validated `replace`, `insert`, `update`, `removeAt`, `removeMany`). The legacy `window.list` bridge has been removed after migrating all application script readers. | Core rendering/editing, storage, import/export, reviews, AniList, trackers, undo/share, Arena, cover lookup, Notion and feature routes read through the state service; collection mutations publish replacement snapshots through the owner. | Keep all future reads and writes on the state service; do not reintroduce a global collection alias. |
| Cover map (`covers`) | The map remains declared in `js/01-core.js`; `js/02-storage-sync.js` owns persistence and writes. `ShelfCovers` in `js/03-library-render.js` now also exposes `remove` and `restore`. | Showcase comparison and deletion/rollback plus AniList undo cleanup use the service; cover-map storage and internal writes remain encapsulated in the storage/render implementation modules. | Continue migrating direct map access and persistence through the cover service in tested groups. |
| Save eligibility (`canSave`) | `js/02-storage-sync.js` declares and owns the save-safety gate. | Storage recovery and save paths only. | Keep the gate private to storage orchestration; expose only status or save operations if another module needs them. |
| Current edit context | `js/09-edit-form.js` privately owns `editorState.index` and exposes `window.ShelfEditorState`. | `js/03-library-render.js` and `js/08-anilist-backup-reminder.js` consume the service; the old shared `editing` binding is gone. | Keep the index owned by the edit form and expose only validated access. |
| Current page / rendering | `page()` and `ShelfNavigation` are owned by `js/03-library-render.js`; `js/07-settings-theme-data.js` registers the Profile/Data route lifecycle | Library/title rendering plus feature-owned Profile and Data rendering | Keep one hash-change dispatch point. Feature modules register matchers, preparation hooks and renderers; the library renderer yields to a matching route. |
| Showcase rendering and data | `js/06-showcase.js` | Library, settings, visual effects, cloud/backup flows and showcase dialogs | Showcase module owns showcase state and rendering; consumers use narrow methods/events. |
| Theme and settings | `js/07-settings-theme-data.js` | UI, showcase, effects and workspace modules | Settings service owns persistence and validation; visual modules consume a stable settings snapshot/API. |
| Cloud sync state and orchestration | `js/02-storage-sync.js` plus `js/26-cloud-sync.js` | Library UI, cover search and sync controls | Preserve the current separation: local persistence/orchestration versus remote protocol. Continue to expose narrow status and operation APIs. |

## Dependency findings

1. The classic-script loading order is significant. Several modules use shared lexical bindings and helper functions created by earlier scripts; changing load order or wrapping whole files in closures would break those dependencies.
2. `covers` remains the main shared-state surface. The title collection now has a single explicit owner and no legacy global alias; consumers read immutable collection snapshots and route updates through validated state operations. Covers are read and mutated by feature modules through `ShelfCovers`; direct map access remains only inside its implementation modules.
3. Navigation previously had an ownership leak: `js/07-settings-theme-data.js` wrapped the `page` function defined in `js/03-library-render.js`. The development branch now replaces that wrapper with a registered route lifecycle and a single hash-change dispatch point; future feature routes should use the same contract.
4. The storage, domain, recovery, sync-status and cover APIs provide patterns to extend. They should not be replaced with one oversized global service.
5. Some similarly named variables are local parameters or locals (for example, a local `list` in analytics helpers). A text-wide replacement would be unsafe; future migrations must be syntax-aware or narrowly scoped.

## Five-milestone architecture sequence

1. **State ownership and dependency map — this milestone.** Record actual owners, consumers, risks and safe migration boundaries. Establish the migration order and prevent unsafe blanket rewrites.
2. **Core application state — complete.** Establish a focused library-state boundary, migrate high-risk replacement/deletion paths for `list` and `covers`, and test compatibility and rollback behaviour. Remove remaining direct shared-state access before marking this milestone complete.
3. **Navigation and rendering coordination — in progress.** Replace the `page()` wrapper dependency with one route coordinator and explicit feature lifecycle registration. Preserve deep links and title navigation.
4. **Feature-service boundaries — in progress.** Consolidate settings/theme, Showcase, visual effects and tracker interactions behind narrow APIs. The first Showcase lifecycle event now replaces cross-module scApply / scSetTpl monkey-patches in page matching, glass tint and effects consumers. Continue with settings/theme ownership and remaining shared-state dependencies.
5. **Consolidation and release verification — preparation in progress.** Remove transitional compatibility paths, update ownership checks and documentation, run full regression/integration CI, obtain a fresh development deployment, and visually verify the affected interfaces. The architecture-focused test suite is now part of the development Workspace CI workflow. Production remains untouched until separately authorised.

## Milestone 3 progress — navigation and rendering coordination

The development branch now uses an explicit route lifecycle contract rather than a cross-module wrapper around the library renderer:

- `ShelfNavigation.registerPageRoute(id, matches, render, prepare)` registers a feature-owned route matcher, renderer and optional pre-navigation preparation hook. Registration returns a disposer, and duplicate route IDs are rejected.
- The library renderer remains the owner of ordinary library/title-page rendering. It yields when a registered feature route owns the current hash.
- The library module owns the single hash-change dispatch point: registered route preparation and rendering run before the normal library redraw. The profile/data module no longer installs a second hash-change redraw or wraps `page()`.
- Profile and Data pages use the route lifecycle to close transient UI, update route-related view state, restore moved DOM sections when leaving, and render their own page. This keeps the URL/hash contract while avoiding duplicate library redraws.
- `tests/render-performance-regression.test.js` checks route ownership, registration disposal, lifecycle dispatch for both owned and ordinary routes, and the absence of the old page monkey-patch.

The route lifecycle implementation is committed in `a14f2b3` and `74d971f`; test alignment is in progress. The workflow for the combined batch must pass before this milestone is considered complete. A fresh visual deployment has not been verified; the development deployment record remains distinct from a live preview.

## Milestone 4 progress — feature-service boundaries

The first Showcase/visual-effects boundary is now implemented on the development branch:

- `js/06-showcase.js` publishes a `shelf:showcasechange` event after palette application and template selection. The event carries the current palette tokens and template identifier.
- `js/17-match-showcase.js` listens for the event and synchronises the matched page background.
- `js/19-glass-header.js` listens for the event and refreshes the glass tint.
- `js/20-fx-controls.js` listens for the event and refreshes effect styling and the live sky.
- The Showcase matching, glass tint, visual-effects and baked-sky consumers no longer replace the shared `scApply` or `scSetTpl` functions. Their reactions are explicit subscriptions rather than hidden function wrapping.
- `js/07-settings-theme-data.js` now exposes `ShelfSettings` as the owner-facing get/set API for UI preferences and publishes `shelf:settingchange` for animation and match-showcase changes.
- `js/17-match-showcase.js` and `js/20-fx-controls.js` read those preferences through `ShelfSettings` and subscribe to preference changes; settings no longer call their `sync()` functions directly.
- `js/18-webgl-sky.js` exposes `setEnabled()` so the live-effects renderer can suspend/resume the baked-sky fallback without replacing `GLSKY.sync` globally.
- `tests/render-performance-regression.test.js` checks the Showcase and settings event contracts, consumer subscriptions, explicit baked-sky lifecycle, and absence of the replaced monkey-patches.

The first UI-preference boundary now covers the shared `match` and `anim` settings. Other UI preferences remain private to the settings module unless another feature has a demonstrated need to consume them.

This is an architectural decoupling change, not a claim of a measurable frame-rate or load-time improvement. The event is emitted only when Showcase palette/template state changes; each consumer then performs its own relevant refresh. Runtime and CI verification is required before this boundary is considered complete.

## Milestone 2 progress — complete

The first core-state migration batch is committed on the development branch:

- `ShelfLibraryState` owns the current title array and validates replacement, insertion, indexed updates and single/bulk removals. It publishes frozen collection snapshots, so legacy readers cannot bypass the service by mutating the array directly. A read-only `window.list` bridge keeps unmigrated readers working and rejects legacy collection replacement.
- Core title editing/deletion, bulk deletion, manual reordering, bookmark updates, local recovery, remote snapshot hydration, import/demo, AniList addition/undo/duplicate merge, and cover-search additions now use explicit library-state operations.
- `ShelfEditorState` owns the active edit index. The library renderer and AniList helper consume it instead of a shared `editing` binding.
- `ShelfCovers.remove/restore` centralises cover deletion and rollback for Showcase deletion and AniList undo cleanup.
- `canSave` is owned by storage orchestration rather than the core bootstrap.
- `tests/core-bootstrap-ownership.test.js` includes isolated runtime checks for library replacement validation and editor-index validation, alongside source ownership checks.

The core-state milestone is complete and its CI run passed, including the Workspace interaction and Cloud Sync regression/integration jobs. The read-only library compatibility bridge and some in-place title-field updates remain intentionally transitional work for later feature-boundary and consolidation milestones. This consolidation batch removes direct legacy collection reads from storage, import/export, reviews, AniList, edit-form, Arena, cover lookup and Notion modules; the bridge remains for any unmigrated readers and is not removed until repository-wide usage is verified. Cloud Sync remains maintenance-only. No fresh visual preview is claimed.
## Milestone 5 progress — consolidation and verification preparation

Verification preparation has started without declaring the application release-ready:

- `.github/workflows/workspace-controls.yml` now syntax-checks the six JavaScript modules changed in the Showcase/settings/effects batch and runs `render-performance-regression.test.js` plus `core-bootstrap-ownership.test.js` alongside the existing Workspace interaction suites.
- The updated focused CI job passed on commit `7a1efecc84d83b11e1a5a97751924f35f65e176f`: 69 tests passed, 0 failed. This includes the route registry runtime test and the new Showcase, settings and baked/live-sky boundary assertions.
- The first execution exposed an obsolete render regression assertion that still expected the old `hashchange` listener and a `save(); draw()` sequence. The assertion was updated to check the central route dispatcher and current library-state update path; the subsequent focused CI run passed.
- PostgreSQL cover-reservation and Storage role-context integration jobs passed in the full Cloud Sync workflow for the preceding code batch. The full Cloud Sync workflow on that batch also exposed the same obsolete render assertion; a newer run for the corrected commit was pending with no jobs created at the last check.
- The development deployment record is not a live deployment. A fresh development site build and visual verification are still outstanding; Vercel build-rate limiting remains a constraint.

Remaining release-verification gates: complete the current full Cloud Sync/Supabase integration run; review and remove only demonstrably obsolete compatibility bridges; run final regression CI against the consolidated branch head; obtain a fresh development deployment; visually check the affected pages and interactions. No production or `main` changes are authorised by this work.

## Acceptance criteria for this milestone

- The map reflects inspected source rather than assumed module boundaries.
- Existing explicit services and their tests are identified.
- The highest-risk shared state and function-wrapper dependencies are recorded.
- The next migration order is explicit and avoids global search/replace.
- No runtime behaviour, database schema, production data or deployed site is changed by this documentation milestone.

## Guardrails for subsequent milestones

- Keep the existing 26 numbered JavaScript and 11 numbered CSS files; do not add numbered runtime modules casually.
- Preserve the local-first storage model and the tested cloud-sync safety behaviour.
- Do not change production, `main`, or production Supabase.
- Do not treat a green test run or commit alone as proof of visual completion.
- Make focused, user-visible progress in each milestone; do not split a coherent migration into a long series of test-only commits.


### Library read-boundary consolidation

- Migrated eight non-owner modules to read the current immutable collection through `window.ShelfLibraryState.items` rather than the legacy `list` global.
- Extended `core-bootstrap-ownership.test.js` to reject direct collection reads in those modules, alongside its existing mutation-ownership checks.
- The compatibility getter is retained for now: this batch does not claim that every script has been audited or that the bridge is safe to remove yet.


### Legacy library bridge removal

- Migrated the final application-script readers in the library renderer, settings/profile/data routes, undo/share actions and tracker layout module to `ShelfLibraryState.items`.
- Tracker reassignment now uses `ShelfLibraryState.update` rather than mutating title records in place.
- Removed the `window.list` compatibility getter after auditing all 26 numbered JavaScript modules; no application module now reads or writes the library through the old global name.
- Updated the ownership regression suite to enforce bridge removal and the remaining reader boundaries. The library-state owner remains the sole collection publication and mutation API.
