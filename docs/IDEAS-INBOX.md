# Manhwa Shelf — Ideas Inbox

A durable backlog for ideas raised by the user and proposals the user accepted during the Manhwa Shelf project.

## How this inbox works

- Add new ideas here promptly, preserving the user's intent.
- Distinguish **Done** from **Implemented — verification outstanding** and **Partially done**. A passing source test is not proof of real-device or live multi-device behaviour.
- Capture ideas without interrupting the active development batch. During reviews, group duplicates, rank by user value/impact/effort/dependencies/risk, then move selected work into the active plan.
- Recheck existing entries against source, tests, CI, docs and user confirmation before changing their status.
- Keep history: update status and notes rather than deleting entries.
- Work on the authorised development branch. The user's standing production-deployment authorisation does not authorise unrelated production data, Supabase, security-setting or `main` changes.

## Status key

- **🟩** — done for the scope described in the entry.
- **🟦** — implemented in part, or implementation exists but verification/work remains.
- **🟥** — not implemented / no integrated feature found.
- The coloured box appears before each idea title. Expand an idea to read its full status, notes and next steps.

## Historical ideas and recheck

<details>
<summary><img alt="– In progress" src="https://img.shields.io/badge/%E2%80%93- IN%20PROGRESS-2878C8?style=flat-square" /> 1. Improve the overall UI/UX across Library, navigation, title pages, Showcase and floating windows</summary>

### 1. Improve the overall UI/UX across Library, navigation, title pages, Showcase and floating windows

- **Status:** Implemented — verification outstanding
- **Added:** 2026-12-24 (historical requests consolidated)
- **Area:** UI / UX / Accessibility
- **Idea:** Improve information hierarchy, header density, search/filter discoverability, stats prominence, title-page alignment, image sizing, score controls, gallery/review access, editor navigation, Showcase control grouping, and floating-window usability without losing the existing visual identity or compact layouts.
- **Notes:** A UI/UX refinement plan and isolated navigation prototype exist. The development branch contains focus-visible improvements, content-sized Reviewed-at chapter strip, shared window-manager geometry/stacking/viewport handling, and related regression tests. This is not a fully verified redesign. The release checklist still requires real iPad Safari and desktop checks for keyboard, drag/resize, footer controls, pinch/scroll, rotation, navigation overflow, reduced motion and VoiceOver. Preserve the compact GitHub Pages Workspace baseline.


</details>

<details>
<summary><img alt="– In progress" src="https://img.shields.io/badge/%E2%80%93- IN%20PROGRESS-2878C8?style=flat-square" /> 2. Make the app work reliably on iPad Safari and different screen sizes</summary>

### 2. Make the app work reliably on iPad Safari and different screen sizes

- **Status:** Implemented — verification outstanding
- **Added:** 2026-12-24 (historical requests consolidated)
- **Area:** UI / Mobile / Compatibility
- **Idea:** Address iPad Safari-specific rendering, viewport, scrolling, rotation, keyboard and touch-gesture problems; keep layouts usable on phone, tablet portrait/landscape and desktop.
- **Notes:** The Showcase sky background black-flash/scroll movement issue was fixed in development commit `e0b9e95`; the user confirmed the fix on 2026-12-22. Other work includes visual-viewport-aware floating windows, resize/scroll reflow, preferred geometry preservation, compact resize grips and regression coverage. Real-device checks remain outstanding; don't mark all iPad compatibility done based only on automated tests.


</details>

<details>
<summary><img alt="✗ Not implemented" src="https://img.shields.io/badge/%E2%9C%97- NOT%20IMPLEMENTED-DA3633?style=flat-square" /> 3. Saved Library views / reusable filters</summary>

### 3. Saved Library views / reusable filters

- **Status:** Not implemented (prototype only)
- **Added:** 2026-12-24 (historical assistant proposal)
- **Area:** Product / Library
- **Idea:** Let users save useful Library views or filter combinations and return to them quickly.
- **Notes:** A saved-library-views prototype was previously reported, but it is not integrated into the application. No integrated feature was identified in the current source audit. Keep parked until its desired interaction and persistence model are prioritised.


</details>

<details>
<summary><img alt="– In progress" src="https://img.shields.io/badge/%E2%80%93- IN%20PROGRESS-2878C8?style=flat-square" /> 4. Reduce image memory use and improve image/thumbnail performance</summary>

### 4. Reduce image memory use and improve image/thumbnail performance

- **Status:** Partially done
- **Added:** 2026-12-24 (historical assistant proposal and performance audit)
- **Area:** Performance / Images
- **Idea:** Reduce unnecessary image memory and duplicate image processing while keeping cover quality and responsive loading.
- **Notes:** Implemented work includes asynchronous thumbnail encoding with `canvas.toBlob()`, thumbnail invalidation and stale-write guards, batch title-editor image persistence, Set-based cover reconciliation, and Blob-part CSV export. An earlier specific image-memory reduction proposal was explicitly not applied. Reassess with measured evidence before adding more work; don't assume the whole memory-reduction idea is complete.


</details>

<details>
<summary><img alt="✓ Done" src="https://img.shields.io/badge/%E2%9C%93- DONE-238636?style=flat-square" /> 5. Strengthen import/export and backup reliability</summary>

### 5. Strengthen import/export and backup reliability

- **Status:** Done for the identified CSV/recovery improvements; broader format UX not re-audited
- **Added:** 2026-12-24 (historical v1.1 work and audit)
- **Area:** Data safety / Import-export
- **Idea:** Preserve all canonical title fields and review drafts through CSV/JSON operations, parse CSV robustly, and make recovery exports safe when local storage is corrupt.
- **Notes:** v1.1 work restored canonical fields such as `readAt`, `doneAt` and `reviewDraft`, preserved JSON review drafts, and hardened CSV parsing with valid/rejection tests. Current technical audit also records raw recovery export preservation for corrupt library/image-store strings and pauses unsafe writes. The specific known reliability scope is complete; this entry does not claim every possible import/export format or workflow has been exhaustively reviewed.


</details>

<details>
<summary><img alt="– In progress" src="https://img.shields.io/badge/%E2%80%93- IN%20PROGRESS-2878C8?style=flat-square" /> 6. Make Cloud Sync safer across accounts, devices, offline edits and concurrent changes</summary>

### 6. Make Cloud Sync safer across accounts, devices, offline edits and concurrent changes

- **Status:** Partially done — real-device validation outstanding
- **Added:** 2026-12-24 (historical user goal and assistant audit proposals)
- **Area:** Data safety / Cloud Sync
- **Idea:** Protect account isolation, deletion/restore, offline edits, reconnects, concurrent title changes and multi-device consistency.
- **Notes:** Development source includes account ownership/adoption guards, tombstones, versioned title states, conditional writes, paginated reads, malformed-baseline fail-closed behaviour and same-key image divergence checks. Automated Cloud Sync, PostgreSQL concurrency and local Supabase Storage integration jobs have passed. Still outstanding: two distinct authenticated accounts, two real devices, offline/concurrent/delete-restore/reconnect scenarios, cross-table atomicity and some convergence/recovery edge cases. Keep Cloud Sync maintenance-only unless a real blocker or regression appears.


</details>

<details>
<summary><img alt="– In progress" src="https://img.shields.io/badge/%E2%80%93- IN%20PROGRESS-2878C8?style=flat-square" /> 7. Add reliable cover upload/download integrity and conflict protection</summary>

### 7. Add reliable cover upload/download integrity and conflict protection

- **Status:** Partially done — active versioned protocol is not enabled
- **Added:** 2026-12-24 (historical assistant proposals accepted for investigation)
- **Area:** Data safety / Images / Cloud Sync
- **Idea:** Verify cover bytes, prevent stale overwrites, make retries safe, detect divergent same-key images, and recover safely from interrupted uploads.
- **Notes:** SHA-256 fingerprints, immutable-object upload/read-back verification, pointer validation, compare-and-swap (CAS), pagination, retry/idempotency and orphan-safety helpers have tests. The active `covers()` sync path still uses legacy object keys and byte-comparison guards; it does not yet use pointer reconciliation or persist an acknowledged version baseline. Migration activation, old-client compatibility, orphan recovery and real two-device verification remain open. Do not enable the fast path or garbage-collect orphan objects without the compatibility/reference gates.


</details>

<details>
<summary><img alt="✓ Done" src="https://img.shields.io/badge/%E2%9C%93- DONE-238636?style=flat-square" /> 8. Make local data recovery safer when storage is corrupt or writes fail</summary>

### 8. Make local data recovery safer when storage is corrupt or writes fail

- **Status:** Done for current documented safeguards; manual recovery check outstanding
- **Added:** 2026-12-24 (historical assistant audit)
- **Area:** Data safety / Recovery
- **Idea:** Never overwrite corrupt local data silently; preserve raw records so the user can export and recover them.
- **Notes:** Current source audit records malformed local data detection, raw recovery export preservation, paused unsafe writes, local cover-batch rollback on persistence failure and a `ShelfRecovery` API. Release checklist still asks for a manual check that recovery exports can be opened and preserved on iPad.


</details>

<details>
<summary><img alt="✓ Done" src="https://img.shields.io/badge/%E2%9C%93- DONE-238636?style=flat-square" /> 9. Improve rendering performance and avoid unrelated feature redraws</summary>

### 9. Improve rendering performance and avoid unrelated feature redraws

- **Status:** Done for identified high-impact paths; continue only when profiling/source evidence finds more
- **Added:** 2026-12-24 (historical assistant proposal and architecture work)
- **Area:** Performance / Architecture
- **Idea:** Avoid recomputing unrelated Library, Insights, Showcase or Arena content when one feature changes; cache derived search/statistics data with safe invalidation.
- **Notes:** Presentation-only redraws skip Insights aggregation and Showcase refresh; Fuse search index, parsed genres and title averages are cached with invalidation. Arena no longer wraps global `draw()`; Library emits `shelf:libraryrendered` after real redraws and Arena listens for that event. Arena duel/undo refreshes only its own panel. Focused regression checks and Workspace CI passed. Future work must be evidence-led, not speculative.


</details>

<details>
<summary><img alt="✓ Done" src="https://img.shields.io/badge/%E2%9C%93- DONE-238636?style=flat-square" /> 10. Simplify the CSS system and make component styling easier and safer to change</summary>

### 10. Simplify the CSS system and make component styling easier and safer to change

- **Status:** Done for the current ownership-consolidation batch; visual verification outstanding
- **Added:** 2026-12-24 (user-approved architecture goal)
- **Area:** Architecture / CSS / Maintainability
- **Idea:** Consolidate duplicated/conflicting CSS, move component rules into the stylesheets that own those components, reduce dependence on a catch-all overrides file, and preserve theme/responsive/accessibility behaviour.
- **Notes:** Workspace, Library, Showcase, Arena, Settings, dialogs, title-page and editor ownership has been consolidated. Latest tracked `css/11-ui-fixes.css` is 13,441 characters / 432 lines / 110 non-comment `!important` declarations, down from the earlier baseline of 42,471 characters / 277 declarations (about 68.4% fewer characters and 60.3% fewer declarations). The stylesheet inventory is updated. Real-browser visual comparison is still outstanding.


</details>

<details>
<summary><img alt="– In progress" src="https://img.shields.io/badge/%E2%80%93- IN%20PROGRESS-2878C8?style=flat-square" /> 11. Improve JavaScript architecture and make future changes less fragile</summary>

### 11. Improve JavaScript architecture and make future changes less fragile

- **Status:** Partially done — ongoing architecture programme
- **Added:** 2026-12-24 (user-approved goal)
- **Area:** Architecture / Maintainability
- **Idea:** Clarify state and module ownership, remove fragile global/function wrapping, reduce cross-feature coupling, and make changes easier and safer. Prioritise meaningful boundaries, not file splitting for its own sake.
- **Notes:** The main library collection has an explicit `ShelfLibraryState` owner; navigation has a route lifecycle; Showcase palette/image analysis is extracted into `js/06-showcase-color-engine.js`; Arena/Library coupling was replaced with an event contract. The frozen `ShelfShowcase` API now provides navigation, palette snapshots, template selection, colour mixing and contrast calculation. Glass Header, Match Showcase, visual-effects controls and WebGL sky consume that API rather than reading Showcase's private `SCP` state or calling its private colour helpers. A stale regression assertion from the earlier API shape was corrected; the latest Workspace architecture/interaction workflow passed on commit `c9ba7e6dd778f0726b5fcce0f803541821a675e7`. Cloud Sync's Node regression job passed on the preceding test-fix commit; the latest full integration workflow is still pending. Browser verification remains outstanding. The wider ownership/coupling audit remains ongoing. Keep numbered script identities and load order stable; avoid wholesale ES-module conversion or low-value refactors.


</details>

<details>
<summary><img alt="– In progress" src="https://img.shields.io/badge/%E2%80%93- IN%20PROGRESS-2878C8?style=flat-square" /> 12. Use Grok alongside ChatGPT for independent code review</summary>

### 12. Use Grok alongside ChatGPT for independent code review

- **Status:** Partially done — API access tested, PR review automation not implemented
- **Added:** 2026-12-24 (user-approved collaboration idea)
- **Area:** Workflow / Code quality / AI collaboration
- **Idea:** Use Grok as a second reviewer in a cohesive ChatGPT + Grok workflow, with automated reviews on development pull-request commits and evidence-based inline findings. Grok should review only; it must not modify files, merge, deploy, access Supabase or production secrets.
- **Notes:** The user preferred and accepted a shared GitHub PR review workflow. xAI/Grok API smoke-test workflows exist, including a minimal generation request, but an automatic PR-triggered review/comment workflow has not been identified. Need design and implement the read-only review pipeline, secret scoping, safe diff/context limits and clear failure behaviour before calling this done.


</details>

<details>
<summary><img alt="✓ Done" src="https://img.shields.io/badge/%E2%9C%93- DONE-238636?style=flat-square" /> 13. Improve development workflow: capture ideas, prioritise them, then execute in coherent batches</summary>

### 13. Improve development workflow: capture ideas, prioritise them, then execute in coherent batches

- **Status:** Done (inbox created; ongoing operating practice)
- **Added:** 2026-12-24
- **Area:** Workflow / Planning
- **Idea:** Let the user send ideas at any time, store them durably, then review and execute the strongest ideas when appropriate without interrupting current high-impact work.
- **Notes:** This file is the durable inbox. New ideas should be added here and periodically ranked by impact, effort, dependency and risk. This operating process is now established.


</details>

<details>
<summary><img alt="✓ Done" src="https://img.shields.io/badge/%E2%9C%93- DONE-238636?style=flat-square" /> 14. Preserve the compact Workspace visual baseline and avoid oversized UI</summary>

### 14. Preserve the compact Workspace visual baseline and avoid oversized UI

- **Status:** Done as a design constraint; continue to enforce in future UI work
- **Added:** 2026-12-24 (historical user preference)
- **Area:** UI / Design system
- **Idea:** Keep the GitHub Pages Workspace appearance as the visual baseline; use compact, content-sized controls and layouts, avoid excessive padding/full-width rows/oversized panels, and preserve readability and responsiveness.
- **Notes:** This is a standing acceptance criterion rather than a standalone feature. Apply it to every future UI idea and compare actual rendered UI when device testing is available.


</details>

<details>
<summary><img alt="– In progress" src="https://img.shields.io/badge/%E2%80%93- IN%20PROGRESS-2878C8?style=flat-square" /> 15. Make navigation, dialogs and controls more accessible and predictable</summary>

### 15. Make navigation, dialogs and controls more accessible and predictable

- **Status:** Implemented — verification outstanding
- **Added:** 2026-12-24 (historical assistant proposal and accepted UI work)
- **Area:** Accessibility / UI
- **Idea:** Provide visible keyboard focus, reliable dialog focus entry/return, Escape behaviour, sensible touch targets, reduced-motion support, clear navigation and robust floating-window interaction.
- **Notes:** Source/tests cover focus-visible styles, Settings dialog focus management and Escape, window stacking/viewport reflow, pinch exclusions, drag suppression and navigation. Manual keyboard, VoiceOver, reduced-motion and real-device checks remain release gates.


</details>

<details>
<summary><img alt="– In progress" src="https://img.shields.io/badge/%E2%80%93- IN%20PROGRESS-2878C8?style=flat-square" /> 16. Finish the release and browser verification loop before publishing</summary>

### 16. Finish the release and browser verification loop before publishing

- **Status:** Partially done — manual verification outstanding
- **Added:** 2026-12-24 (historical assistant proposal and user's agreement)
- **Area:** Workflow / Quality / Release
- **Idea:** Verify the final branch diff, current CI, service-worker shell/cache version, real development build and actual UI in iPad Safari and desktop before publishing.
- **Notes:** The integrated source/automated test workflow passed 354 regression tests plus PostgreSQL and Supabase Storage integration checks on the recorded commits. The service-worker shell was corrected to include `js/06-showcase-color-engine.js` and cache namespace advanced to `shelf-v40`. However, no fresh Vercel deployment was found for the latest branch commit, and real iPad Safari/desktop checks remain outstanding. User plans to complete device checks after returning home. Do not claim release-ready until those checks and the final diff review are complete.


</details>

## Review log

### 2026-12-24 — Historical backlog reconstruction and status recheck
- Consolidated user-raised goals and assistant proposals the user accepted from available prior conversation summaries, the current architecture roadmap, technical audit, UI/UX plan and release checklist.
- Confirmed completed source/CI work where supported by repository documentation and test inventory.
- Marked real-device, live two-device and integration work as outstanding rather than treating unit tests as proof.
- Identified saved Library views as prototype-only and Grok PR review automation as not yet implemented.
- This is a best-effort reconstruction of retrievable conversation history, not a claim that every idea from every past chat has been recovered.


<details>
<summary><img alt="– In progress" src="https://img.shields.io/badge/%E2%80%93- IN%20PROGRESS-2878C8?style=flat-square" /> 17. Complete the full website-wide visual Workspace customiser</summary>

### 17. Complete the full website-wide visual Workspace customiser

- **Status:** Implemented in source and regression tests — manual visual verification outstanding
- **Added:** 2026-12-24 (historical request and explicit acceptance)
- **Area:** Product / UI / UX / Customisation
- **Idea:** Make the Workspace feel like a visual editor for the whole website, not only a Library settings panel. Allow individual page/component layouts and spacing/sizing/positioning, button and interface styling beyond the Library, and visual-only Data Insights customisation. Preserve immediate local saving and avoid changing reading records or Cloud Sync data.
- **Implemented and source/test verified:**
  - Floating Workspace shell is translucent and Settings-aligned: 78% surface mix, 22px saturated blur, matching border/accent, 16px radius.
  - Reset is beneath and left-aligned with the Workspace heading; minimise and close are separate controls; no Done/footer button because changes save immediately.
  - Workspace window uses the shared draggable/resizable/pinch-aware window manager and has minimise/restore behaviour.
  - Library controls cover content width, card width, row/column/section spacing, density, cover shape/fit/zoom/brightness/saturation/contrast/position, borders, shadows, typography, navigation scale, hover lift and title/badge/chapter visibility.
  - **New:** explicit Automatic or 2–6 Library column layouts, saved with the other Workspace preferences and applied to grid view.
  - **New:** global accent-colour override applied to the app's primary `--acc` theme token; clearing the override restores the selected theme colour.
  - **New:** website button appearance controls for square/rounded/pill shapes, compact/comfortable/large sizing, and subtle/balanced/solid styles. Existing selectors deliberately protect compact navigation and icon controls from broad sizing changes.
  - **New:** Data Insights visual-only card columns (Automatic or 1–3) and compact/comfortable/spacious density. These settings only affect layout and spacing, not reading records or calculated statistics.
  - Landscape mode renders 4:3 image-only cards with full-cover artwork and hides title/metadata in grid view; list view is intentionally unaffected.
  - Webnovel/Manhwa and other tracker preferences remain scoped by tracker ID.
  - Title Page controls cover page width, sidebar width, cover width, column/section spacing and columns/stacked layout. The page-block editor supports block movement, hiding, height, width, colour/style and open behaviour.
  - **New:** per-block controls for inner padding, corner rounding, space below, text size and text alignment. Values are constrained to predefined safe options, saved in the existing local Title Page layout store, and applied immediately to the selected component.
  - Workspace interaction workflow passed on the latest implementation test run (commit `ff13d6df3d8087dd65826f28cd1f45a14de6369f`); the subsequent test-only commit is `12bf676e56462f69390731d6e01924e82fddc60c` and its Workspace test job also passed.
- **Still outstanding:**
  - Real browser screenshots and iPad Safari/desktop interaction verification. Automated source and interaction tests do not prove exact rendered appearance, touch ergonomics or visual harmony on the actual devices.
  - Manual check that the global accent override and button styles remain harmonious across the full set of pages/themes, and that the Insights layout behaves well at different widths.
- **Next action:** During the planned at-home device session, verify actual Workspace transparency against Settings, Reset placement, drag/resize/minimise, Library column counts, accent override/reset, button styles, Insights density/columns, landscape cards, tracker isolation and live persistence.



</details>

## Visual and functional recheck — 2026-12-24

The latest development branch was inspected directly, including `js/23-notion-editor.js`, `js/14-studio-trackers.js`, `css/10-notion-editor.css`, `css/06-studio-trackers.css` and focused tests. Since the initial audit, Library column-count, global accent, non-Library button appearance, Data Insights columns/density, and per-block Title Page padding/radius/spacing/text-size/alignment controls have been implemented in source. The Workspace interaction workflow passed on commit `abc76efc19b6636f03feec7a181b3304806f6564`; a subsequent docs-only commit records the result. This is source/automated verification only. The full website-wide customiser remains **partially complete** because the overall arbitrary component/page editor is not yet comprehensive, and real-browser/iPad Safari/desktop verification is outstanding.

## Adding new ideas

Use this compact template:

```md
### [Short idea title]
- **Status:** Captured
- **Added:** YYYY-MM-DD
- **Area:** Product / UI / UX / Performance / Architecture / Workflow / Other
- **Idea:** [Preserve the user's intent.]
- **Notes:** [Context, dependencies and later review outcome.]
```
