# Manhwa Shelf — UI design-system inventory

**Status:** active stylesheet architecture inventory for the v1.16 development branch. Consolidation is authorised on this branch; production remains untouched.

## Stylesheet order and ownership

`index.html` loads the numbered stylesheets in this order. Later files intentionally override earlier rules, so order is part of the design system.

| File | Primary responsibility |
|---|---|
| `01-base.css` | Base document/layout rules, shared structural defaults and legacy theme fallbacks |
| `02-design-system.css` | Core dark editorial palette, components, cards, controls and Showcase layout |
| `03-arena-visibility-titlepage.css` | Arena, visibility controls and title-page presentation |
| `04-settings-nav.css` | Settings, navigation and related account/profile surfaces |
| `05-dialogs-anilist-auth.css` | Dialogs, AniList and authentication surfaces |
| `06-studio-trackers.css` | Studio and tracker components |
| `07-glass.css` | Glass/effect layer and many high-specificity visual overrides |
| `08-fx-layout-polish.css` | Full-width layout, effects and final spacing polish |
| `09-windows.css` | Floating-window grip, resize and interaction affordances |
| `10-notion-editor.css` | Notion-style editor and the single authoritative Workspace shell and control styles |
| `11-ui-fixes.css` | Final compatibility, contrast, focus, reduced-motion and targeted UI corrections; no Workspace component styles |

The 11-file order must remain unchanged unless every affected component and theme is checked. The final two visual layers are especially override-heavy: a source scan found 120 `!important` declarations in `07-glass.css` and 277 in `11-ui-fixes.css` (comments excluded). These are tracing targets, not a reason to remove declarations indiscriminately.

## Core palette and runtime theme contract

The default design-system palette in `02-design-system.css` defines:

| Token | Default value | Role |
|---|---|---|
| `--bg` | `#0F131A` | Main page background |
| `--surf` | `#161B24` | Surface/card background |
| `--well` | `#11151C` | Recessed surface |
| `--line` / `--ln` | `#242C3A` | Borders and separators |
| `--t1` / `--tx` | `#F1F5F9` | Primary text |
| `--t2` | `#94A3B8` | Secondary text |
| `--t3` | `#64748B` | Subtle text |
| `--g` / `--gd` | `#22C55E` / `#16A34A` | Positive/success accents |
| `--am` / `--rd` | `#F59E0B` / `#EF4444` | Warning/error accents |
| `--r` | `6px` | Base radius |
| `--font` | Inter/Geist/system stack | Main type stack |

The Settings theme engine in `js/07-settings-theme-data.js` applies the saved palette by injecting `#um_theme` into the document head. It overrides the shared variables with `!important`, so later visual work must account for these runtime theme overrides rather than relying only on stylesheet declarations.  The applied variable contract is `--bg`, `--surf`, `--well`, `--line`, `--ln`, `--acc`, `--t1`, `--tx`, `--t2`, `--t3` and `--acc2`; it also sets `color-scheme` and the page/nav background.

### Theme presets

The theme engine contains 11 named presets, each with light and dark palettes:

- Main
- Comick
- MangaDex
- Bato.to
- Tappytoon
- Ink / Paper Sepia
- GitHub
- Notion
- Letterboxd
- Spotify
- Twitter / X (Dim)

There is also a Custom palette. Most presets provide six base colours; the theme builder derives the recessed surface and border colours, and maps primary/secondary text and accent colours. Main dark supplies the full eight-value palette directly. The Custom palette supplies fewer values and relies on the theme engine's luminance-based text fallbacks. Preserve this derivation and both colour schemes when changing components.

The contrast guard in `11-ui-fixes.css` defines `--guard-surface`, `--guard-surface-strong`, `--guard-border`, `--guard-text`, `--guard-text-muted` and `--guard-text-subtle`. A `prefers-contrast: more` block deliberately overrides several of these values. Those repeated definitions are intentional accessibility variants.

## Responsive and viewport contract

The current CSS stack contains these distinct width breakpoints:

`480, 520, 560, 600, 700, 701, 760, 900, 1280, 2000px`.

The 700px/701px boundary is especially important: the navigation's wide single-row layout begins at 701px. Future changes must test both sides of that exact boundary and the iPad widths separately; do not collapse breakpoints just because they are close.

The UI also has runtime viewport variables:

- `--vvh` and `--vvt` are written by `js/10-popup-behaviour.js` from `window.visualViewport` to help dialogs respond to the on-screen keyboard.
- `--scm-ah` and `--scm-sh` are written by Settings/Showcase logic to size the Showcase area from the available viewport.
- `--fw-pad` controls the full-width layout's responsive side padding.

The floating-window manager in `js/22-window-manager.js` separately uses visual-viewport offsets and clamps window geometry. Its executable regression tests cover offset-aware clamping and very small visible viewports. Keep these JS/CSS responsibilities coordinated; changing only one side can reintroduce keyboard, rotation or overflow problems.

## Existing accessibility baseline

The v1.16 branch already contains source-level foundations for:

- keyboard-visible focus on current navigation controls and dialog close controls;
- Settings Escape dismissal and focus restoration to its opener;
- reduced-motion handling in the navigation/effect layer;
- increased-contrast guard tokens;
- floating-window pinch exclusions for controls and scrollable content;
- viewport reflow without overwriting remembered preferred geometry;
- compact resize-grip hit area to reduce footer overlap.

These are not substitutes for manual Safari/iPad and VoiceOver validation. The preview prototype is standalone and is not linked into `index.html`.

## Required workflow for visual changes

1. Trace the target component through all 11 stylesheets, its current markup and its runtime theme rules.
2. Record the relevant theme variants, responsive breakpoints, focus/hover/disabled states and reduced-motion/contrast behaviour before changing CSS.
3. Make visual work in the preview branch only; do not merge or deploy directly to `main`.
4. Compare screenshots at 390×844, 700×900, 768×1024, 1024×768 and 1366×900, including both sides of the 701px breakpoint.
5. Run the complete regression suite and manually verify keyboard, touch, VoiceOver, rotation and data-preservation workflows before release.

This inventory is a static source audit. It does not claim computed-style inspection, pixel-perfect reproduction or real-device rendering validation. Source-level consolidation is approved on the development branch; browser visual comparison and theme-specific checks remain release gates.


## Consolidation baseline (2026-12-23)

The first consolidation pass removed the superseded `workspace_window_chrome_v2` block from `11-ui-fixes.css`. The active `workspace_pages_parity_v1` block is now the single authoritative Workspace chrome definition. The shared window manager remains responsible for dragging, resizing, stacking and geometry persistence; the Workspace block retains minimise/restore presentation, hides the resize grip while minimised, and preserves reduced-motion behaviour. The no-Done-button/live-autosave behaviour is unchanged.

This pass reduced `11-ui-fixes.css` from 57,852 to 42,471 characters and its non-comment `!important` count from 584 to 277. Workspace styles were moved into `10-notion-editor.css`, whose size fell from 64,756 to 39,609 characters. Together, those two files shrank from 122,608 to 82,080 characters (about 33%), and their combined non-comment `!important` count fell from 1,185 to 603 (about 49%). These are source-size and declaration-count improvements, not browser-rendering performance claims.


## CSS ownership consolidation (2026-12-23)

Workspace ownership is now in `10-notion-editor.css`, beside its markup and editor controls. The previous Workspace shell rules were removed from `11-ui-fixes.css`; the latter no longer contains `#nx_customizer` or `.nx-c-*` selectors. Obsolete Workspace selectors for the former tab/sidebar/footer, demo preview, colour picker, ordering controls and density tiles were removed after checking all 26 JavaScript files and `index.html` for runtime use. The current live markup classes remain styled: header/actions, window/content, groups, range controls, options, switches, density and selects. Drag/resize/stacking remain in the shared window manager and `09-windows.css`.

The compact Settings dialog in `04-settings-nav.css` now has its final compact values in its primary rules rather than a second override block. Arena ranking rows in `03-arena-visibility-titlepage.css` now have one consolidated rule while preserving their required cascade priority. The Reviewed-at strip's content-sized layout now lives in `05-dialogs-anilist-auth.css`, not in the global fixes layer.




The Showcase foundation in `02-design-system.css` has also been consolidated: the final responsive panel sizes, image placement, caption treatment, card overlay and background wash now live in their base component rules rather than being repeatedly redefined later. The Arena row styling in `03-arena-visibility-titlepage.css`, compact Settings row styling in `04-settings-nav.css`, and find-panel rules in `08-fx-layout-polish.css` likewise have fewer competing definitions. The current cloud-sync regression workflow passed, including PostgreSQL and isolated Supabase Storage integration. Browser visual comparison remains pending.


## Current source snapshot (2026-12-23)

| Stylesheet | Characters | Lines | `!important` |
|---|---:|---:|---:|
| `01-base.css` | 23,386 | 1,673 | 5 |
| `02-design-system.css` | 26,859 | 1,767 | 6 |
| `03-arena-visibility-titlepage.css` | 12,822 | 725 | 55 |
| `04-settings-nav.css` | 19,487 | 1,113 | 3 |
| `05-dialogs-anilist-auth.css` | 16,853 | 971 | 2 |
| `06-studio-trackers.css` | 4,340 | 239 | 8 |
| `07-glass.css` | 9,294 | 285 | 120 |
| `08-fx-layout-polish.css` | 11,323 | 487 | 52 |
| `09-windows.css` | 2,747 | 125 | 16 |
| `10-notion-editor.css` | 39,609 | 1,588 | 326 |
| `11-ui-fixes.css` | 42,471 | 1,527 | 277 |
| **Total** | **209,191** | **10,500** | **870** |

Counts are source-level measurements taken from the development branch; comments are excluded from `!important` counts. Formatting has intentionally increased line count in several files to make rules readable. Do not use character count alone as a quality or performance metric.

### Additional consolidation completed

- `01-base.css`: merged final base rules for stats, segmented controls, Library cards, chapter controls, title metadata and badges. Desktop-only metrics alignment and mobile-specific rules remain scoped to their original breakpoints.
- `02-design-system.css`: consolidated Showcase sizing, card image placement, caption, overlay, track and image-layer rules while retaining responsive dimensions and active-state behaviour.
- `03-arena-visibility-titlepage.css`: consolidated review metadata and ranking rows; retained the required text-wrapping priority.
- `04-settings-nav.css`: consolidated Settings account shortcut rows and image-picker stage rules.
- `05-dialogs-anilist-auth.css`: consolidated Rated/New chapter chip sizing.
- `08-fx-layout-polish.css`: consolidated the find-panel container and its narrow-screen breakpoint.
- `10-notion-editor.css`: consolidated design tokens and Library customisation rules. The card grid now applies only to `#list:not(.rows)`; mobile two-column rules also exclude row view, so the base row layout is not overridden. Cover zoom now uses the single CSS `scale` property rather than applying both `transform:scale()` and `scale`.
- `03` through `11` have been brought into consistent readable formatting where they previously contained heavily compressed rules. CSS assertions were updated to tolerate formatting without erasing meaningful descendant-selector relationships.

### Quality gates

The Workspace interaction suite passed (run `51465767231`), and the development deployment record passed (run `51465767207`). The full cloud-sync workflow passed on the current branch (run `51465895554`), including cloud-sync regression tests, real PostgreSQL cover-reservation concurrency tests, and isolated local Supabase Storage API integration. A fresh browser visual comparison has not been completed, and no production deployment has been made.


### Remaining cascade policy

Not every repeated selector is a defect. Some repeated entries are intentionally scoped to responsive breakpoints, active states, alternate theme palettes, or more-specific child controls. In particular, `07-glass.css` is the theme-contrast layer and retains a higher `!important` count by design. Do not flatten those rules or remove priority flags solely to lower a count; consolidate only when the computed outcome is preserved and a focused regression test covers it. Keep `11-ui-fixes.css` for genuinely cross-component final corrections until a move into an owning stylesheet can be shown not to lose the intended cascade order.


## Remaining ownership migrations

The component-specific sections below still live in the final override layer. They are candidates for migration into their owning stylesheet, but should not be moved mechanically: their current position is after older rules and theme guards, so moving them earlier can change the cascade even if the CSS text is unchanged.

| Current section in 11-ui-fixes.css | Intended owner | Why it remains in the final layer for now |
|---|---|---|
| library_overview_v1, library_cards_v1 | 01-base.css / 02-design-system.css | Must preserve the interaction between Library cards, theme contrast, row view and Workspace cover customisation. |
| data_workspace_v1, settings_controls_v1 | 04-settings-nav.css | Must preserve the contrast guard and runtime theme treatment for Settings and Data Insights. |
| app_controls_v1 | 04-settings-nav.css, 06-studio-trackers.css, 09-windows.css | It spans tracker navigation, Studio dialogs and shared floating-window affordances; moving it requires a cascade-aware split. |
| title_header_refinement_v1, title_header_responsive_v2, title_properties_mobile_v1 | 03-arena-visibility-titlepage.css | Must preserve the relationship with the earlier title-page fixes and the compact Reviewed-at strip. |
| edit_title_settings_parity_v1 | 10-notion-editor.css | Must preserve editor-dialog contrast, focus, responsive sizing and existing live-save behaviour. |

The truly cross-cutting ui_fix_pass, contrast_guard, window_ux_v2 and first visual-refresh rules remain in 11-ui-fixes.css by design. The next migration pass should take one component family at a time, compare computed styles at the supported breakpoints and themes, move only the rules whose final cascade can be preserved, and keep a focused regression test. Until a fresh browser preview is available, do not claim these remaining migrations are visually verified.
