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
| Main title collection (`list`) | `js/01-core.js` declares the shared binding; storage and import flows replace or mutate it | Storage, library rendering, reviews, settings/profile, AniList, backup/import, arena and other feature modules | A library-state service should own validated replacement and mutation operations. Rendering and feature modules should receive read access or use focused commands rather than silently replacing the collection. |
| Cover map (`covers`) | `js/01-core.js` declares the shared binding; `js/02-storage-sync.js` owns persistence and cover writes | Library rendering, showcase, backup/import, AniList, novel cover search and thumbnail generation | Keep cover persistence in storage; route cross-module access through the cover service, then remove direct shared-map access in staged, tested groups. |
| Save eligibility (`canSave`) | `js/01-core.js` shared binding; storage recovery and save paths update it | Primarily `js/02-storage-sync.js`, with startup and import interactions | Storage lifecycle should own this state and expose explicit read-only status / save commands. |
| Current edit context (`editing`) | `js/01-core.js` shared binding | Library render/edit form and related event handlers | Edit-form lifecycle should own the active edit identity; other modules should not mutate it. |
| Current page / rendering | `page()` is defined in `js/03-library-render.js`; `js/07-settings-theme-data.js` wraps it to add route-specific visibility behaviour | Navigation, review handlers, title interactions, settings and profile/data pages | One navigation/render coordinator should own route changes. Feature modules should register page renderers or request navigation rather than replace the global function. |
| Showcase rendering and data | `js/06-showcase.js` | Library, settings, visual effects, cloud/backup flows and showcase dialogs | Showcase module owns showcase state and rendering; consumers use narrow methods/events. |
| Theme and settings | `js/07-settings-theme-data.js` | UI, showcase, effects and workspace modules | Settings service owns persistence and validation; visual modules consume a stable settings snapshot/API. |
| Cloud sync state and orchestration | `js/02-storage-sync.js` plus `js/26-cloud-sync.js` | Library UI, cover search and sync controls | Preserve the current separation: local persistence/orchestration versus remote protocol. Continue to expose narrow status and operation APIs. |

## Dependency findings

1. The classic-script loading order is significant. Several modules use shared lexical bindings and helper functions created by earlier scripts; changing load order or wrapping whole files in closures would break those dependencies.
2. `list` and `covers` remain the largest shared mutable-state surfaces. They are read and mutated by several feature modules, so they must be migrated incrementally with regression coverage rather than renamed globally.
3. Navigation has a concrete ownership leak: `js/07-settings-theme-data.js` wraps the `page` function defined in `js/03-library-render.js`. This makes route composition dependent on script order and mutation of a global function.
4. The storage, domain, recovery, sync-status and cover APIs provide patterns to extend. They should not be replaced with one oversized global service.
5. Some similarly named variables are local parameters or locals (for example, a local `list` in analytics helpers). A text-wide replacement would be unsafe; future migrations must be syntax-aware or narrowly scoped.

## Five-milestone architecture sequence

1. **State ownership and dependency map — this milestone.** Record actual owners, consumers, risks and safe migration boundaries. Establish the migration order and prevent unsafe blanket rewrites.
2. **Core application state.** Introduce a focused library-state boundary and migrate the highest-risk writes to `list` and `covers` in coherent groups. Keep compatibility only while consumers are migrated; add tests for replacement, mutation, and persistence behaviour.
3. **Navigation and rendering coordination.** Remove the `page()` wrapper dependency. Establish one route coordinator and explicit feature renderer registration or dispatch. Preserve deep links and title navigation.
4. **Feature-service boundaries.** Consolidate settings/theme, showcase, visual effects and tracker interactions behind narrow APIs. Remove obsolete globals and duplicated cross-module helpers where tests demonstrate safe replacement.
5. **Consolidation and release verification.** Remove transitional compatibility paths, update ownership checks and documentation, run full regression/integration CI, obtain a fresh development deployment, and visually verify the affected interfaces. Production remains untouched until separately authorised.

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
