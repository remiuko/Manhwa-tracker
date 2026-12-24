# Manhwa Shelf — impact-led architecture roadmap

**Branch:** `feature/performance-architecture-v1-16`  
**Created:** 2026-12-24  
**Status:** Development-only roadmap. This replaces numerical milestone order as the prioritisation method; it does not authorise production, `main`, or Supabase changes.

## How work is prioritised

Work is selected by architectural impact, reduction in coupling, future change safety, user-visible benefit, risk and dependency readiness—not by the order of the previous milestones. Related changes should be delivered together. Avoid splitting cohesive work into test-only or cosmetic batches. Tests should be focused and proportionate to the change.

The existing numbered JavaScript and CSS files and classic-script loading order are compatibility constraints, not a target for wholesale conversion. A new runtime module is justified only when it creates a genuinely clearer ownership boundary. File size alone is not a reason to split a module.

## New impact-led milestones

### 1. Make Showcase a cohesive feature with clear internal ownership — highest priority

**Why:** `js/06-showcase.js` is one of the largest feature modules (about 59 KB / 1,484 lines) and currently combines Showcase rendering/lifecycle, palette and image analysis, and a canvas-based mask/editor workflow. These are distinct responsibilities with different state and change patterns. The goal is to reduce the cost and risk of changing Showcase—not merely reduce line count.

**Work:**
- Map the boundaries and state shared between the main Showcase experience, palette/image processing, and the mask/editor workflow.
- Identify the smallest cohesive extraction or service boundary that materially reduces cross-feature coupling.
- Keep the public Showcase behaviour and existing event contract stable.
- Avoid moving code solely to make files smaller; preserve current script ordering and numbered-file conventions unless a real dependency requires otherwise.

**Done when:** Showcase responsibilities have explicit owners, consumers use narrow contracts, and the affected flows retain their current behaviour under focused regression checks and browser verification where available.

**Status: Complete — 2026-12-24.** The pixel analysis, colour derivation and image-to-palette pipeline have been extracted into `js/06-showcase-color-engine.js`, with a frozen `ShelfShowcaseColor` API. The main Showcase module now consumes that service rather than owning the analysis implementation. The existing `window.scPaletteFromUrl` compatibility entry point is preserved, and the service loads before the Showcase UI. The tightly coupled region-mask and colour-role editor remains with Showcase because it directly owns that interface and its interaction state; extracting it separately would add another boundary without a demonstrated independent consumer. Focused service and integration-boundary tests were added, and the Workspace GitHub Actions test job passed on commit `974f6bae5bcbd95c81127a1f595c237a2b552164`. No visible UI behaviour was intentionally changed; live browser verification was not available in this workflow.

### 2. Remove the remaining high-impact cross-feature hooks and hidden dependencies

**Why:** The application still uses classic scripts and shared browser globals. Some boundaries are now explicit (`ShelfNavigation`, `ShelfSettings`, `shelf:showcasechange`), but any remaining function wrapping, cross-module mutation, or broad global dependency can make changes unexpectedly affect unrelated features.

**Work:**
- Audit the remaining cross-module function replacements, direct internal calls and shared mutable state.
- Prioritise dependencies that cause lifecycle ordering problems or force one feature to know another feature's implementation.
- Extend existing event/service contracts only where a real consumer needs them.
- Do not introduce a universal event bus or oversized global service.

**Done when:** The important feature-to-feature interactions have clear ownership and documented contracts, with transitional hooks removed only where all consumers have been verified.

**Status: Complete — 2026-12-24.** Removed the high-impact Library/Arena coupling: Arena no longer wraps the global `draw` function. Library owns the `shelf:libraryrendered` event after genuine Library redraws, and Arena listens to refresh its rankings panel. Arena duel/undo actions refresh only Arena's own `topPanel()` and do not trigger a full Library redraw. The now-unnecessary `ShelfLibraryView.refresh()` bridge was removed. Focused regression coverage and Workspace GitHub Actions passed on commit `1d1b5823a82bb222e6c5a891e8ab8588f2b6a83c`.

**Follow-up boundary work — 2026-12-24.** The `ShelfShowcase` public API was extended with read-only template/palette access and shared colour utilities. Match Showcase, visual-effects controls and WebGL sky no longer inspect `SCP` or call private Showcase colour helpers. The WebGL sky retains the same template-5 gate and palette fallback through the API. A regression test now guards all three consumers. The Workspace interaction workflow passed on commit `c9ba7e6dd778f0726b5fcce0f803541821a675e7`; Cloud Sync's latest run remains pending. This is a boundary improvement, not browser-level proof of unchanged visuals.

### 3. Make rendering and application updates more independently owned

**Why:** Rendering coordination has improved, and Library redraws already avoid some unnecessary Insights and Showcase work. The next gains should come from remaining cases where one feature's update causes unrelated rendering, duplicated computation, or fragile invalidation.

**Work:**
- Trace the highest-cost redraw and update paths in Library, Showcase, Profile/Data and title pages.
- Fix only demonstrated unnecessary work or stale-cache risks.
- Keep data ownership separate from presentation and avoid broad renderer rewrites.
- Preserve the existing navigation route lifecycle and deep-link behaviour.

**Done when:** Major user actions update the views they affect without triggering unrelated feature work, and focused performance/regression checks cover the changed paths.

**Status: Complete — 2026-12-24.** Arena duel and undo actions previously called the full Library renderer solely to refresh the Top Rankings panel. That unnecessarily rebuilt Library content and recalculated Library/Insights data even though no Library title data had changed. Arena now calls its own `topPanel()` after updating its duel dialog; the existing `shelf:libraryrendered` event remains the route for genuine Library redraws. The now-unused `ShelfLibraryView.refresh()` bridge was removed. A focused regression test protects this separation. JavaScript syntax checks and the Workspace GitHub Actions test job passed on commit `1d1b5823a82bb222e6c5a891e8ab8588f2b6a83c`. Cloud Sync was not changed; its separate workflow was left outside this rendering-only change.

### 4. Finish the UI-system architecture where it still creates change risk

**Why:** CSS ownership consolidation has already substantially reduced the final compatibility layer. Remaining work should target genuine duplication, conflicting ownership or brittle theme/responsive overrides—not declaration counts.

**Work:**
- Trace remaining high-impact CSS/JS ownership conflicts, especially where runtime theme values, responsive rules and final overrides interact.
- Consolidate only rules with a verified owning component and unchanged computed appearance.
- Preserve the 11-file cascade, theme presets, accessibility and responsive contracts unless a tested improvement requires otherwise.

**Done when:** Remaining cross-component overrides have clear reasons and ownership, with representative desktop/mobile/theme checks for every moved rule.

**Status: Complete — 2026-12-24.** Moved Title Page release/reading status pills and responsive header refinements from the final compatibility layer into `css/03-arena-visibility-titlepage.css`. Moved Quick Properties mobile layout rules into `css/10-notion-editor.css`, which owns that editor's styling. This removes 78 lines of component-specific rules from `css/11-ui-fixes.css`, leaving its shared contrast and intentional cross-component overrides in place. The audit also caught and corrected a missing semicolon in the Match Showcase largest-viewport rule. Focused CSS ownership and syntax assertions were added/updated; the Workspace GitHub Actions job passed on commit `d65ec3e1285dc4249a3a44e38368f2b8520784c7`. No production or `main` changes were made. Browser-level visual comparison remains outstanding; this batch preserves the declarations and their effective cascade relationships by placing them at the end of the owning stylesheets.

### 5. Complete integrated verification and release-readiness evidence

**Why:** Source tests cannot prove real iPad interaction, multi-device sync or the deployed experience. These are separate from architectural refactoring and must not be mistaken for code-completion.

**Work:**
- Keep Cloud Sync maintenance-only; intervene only for a real blocker or regression.
- Run proportionate full regression and relevant integration workflows after meaningful batches.
- Obtain a fresh development deployment and verify the actual affected experience when deployment access permits.
- Record the outstanding real-device, account-isolation and concurrency checks honestly.

**Done when:** The development branch has current passing CI, a verified development build and a clear list of any remaining manual or environment-dependent release gates. This does not itself authorise production release.

**Status: Source and automated integration checks passing; release verification remains open — 2026-12-24.** The integrated audit found that the extracted `js/06-showcase-color-engine.js` was loaded by `index.html` but missing from the service-worker app shell. Added it before `js/06-showcase.js`, bumped the offline cache namespace from `shelf-v39` to `shelf-v40`, and added a regression assertion for both shell inclusion and dependency order. Refreshed the UI design-system inventory to match the current compatibility stylesheet (110 non-comment `!important` declarations; 13,441 characters / 432 lines), and corrected the Arena refresh history in this roadmap.

The Workspace Actions job passed on commit `72a1184ae43d3c8b87921c33dc69910feefc9326`. The full Node regression workflow passed all 354 tests on that commit. PostgreSQL reservation concurrency and local Supabase Storage API/schema-capture integration jobs passed on commit `900b1be1d310af6a9a1b6bad6627c750ce4b4dc3`; the subsequent code change was limited to an additional service-worker test assertion. No production Supabase project or data was changed.

A Vercel lookup found no deployment for the current development-branch commit; the latest available branch deployment still points to older commit `05c0289a3c69518d4c42c4265e9552d903538722`. The GitHub workflow named "Development deployment record" only records a GitHub environment reference; it does not itself create a Vercel deployment. The Vercel project has SSO protection enabled, and no protection setting or bypass was changed. A fresh current-commit development build and browser-level visual verification therefore remain outstanding. Do not mark this milestone complete until those gates are genuinely met.


## Current evidence and starting point

The 2026-12-24 source audit records:
- Core application state ownership (including removal of the legacy `window.list` bridge) as complete.
- Navigation route registration and the first Showcase/settings/effects service boundaries as implemented; remaining work should be driven by current source evidence rather than old milestone labels.
- CSS component ownership consolidation as substantially complete, with the final compatibility stylesheet reduced by 56.6%.
- `js/06-showcase.js` at about 59 KB, `js/26-cloud-sync.js` at about 59 KB, `js/03-library-render.js` at about 38 KB, and `js/23-notion-editor.js` at about 33 KB. Size is a prompt to inspect boundaries, not proof of a problem.
- Cloud Sync versioned-cover migration, live multi-device behaviour and related hosted compatibility remain gated. Do not expand this into a broad refactor.

The first implementation batch should therefore start with the Showcase ownership map and one high-value boundary, not resume the old numbered sequence.

## Guardrails

- Work only on this development branch unless the user explicitly authorises another target.
- Do not change `main`, production deployments, production data or Supabase configuration without explicit approval.
- Preserve existing user data, local-first behaviour, tested cloud safety and public feature behaviour.
- Prefer a few substantial, coherent improvements over many tiny commits.
- Do not overcorrect small issues, chase cosmetic metrics, or add tests for low-risk details without a clear benefit.


### Follow-up boundary — Showcase public consumer API

**Completed in this batch:** Added a narrow `window.ShelfShowcase` API for carousel navigation and read-only palette-token access. The glass-header module now calls the public navigation method and consumes palette tokens from the `shelf:showcasechange` event (with the public getter for initial state), rather than reaching into the Showcase module's private `scGo` and `SCP` bindings. The palette getter returns a frozen snapshot so consumers cannot mutate Showcase state. A focused regression assertion protects this boundary. This is a small but concrete removal of hidden cross-module coupling; it does not claim the wider Showcase or JavaScript architecture programme is complete. Runtime/browser verification and the relevant CI workflow remain to be checked.
