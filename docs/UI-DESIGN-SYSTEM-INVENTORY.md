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
| `12-panel-parity.css` | Settings glass parity and landscape-card presentation; Workspace shell remains owned by `10-notion-editor.css` |

The 12-file order must remain unchanged unless every affected component and theme is checked. The final two visual layers are especially override-heavy: a source scan found 110 `!important` declarations in `07-glass.css` and 110 in `11-ui-fixes.css` (comments excluded). These are tracing targets, not a reason to remove declarations indiscriminately.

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


## CSS consolidation and ownership (2026-12-24)

### Architecture rules

- Keep the 11 numbered CSS files and their existing load order. Do not add more stylesheet files just to move code around.
- Put component rules in the closest owning stylesheet. Keep `11-ui-fixes.css` for genuinely cross-cutting compatibility, theme guards, accessibility, and cases where the existing cascade requires a final override.
- Before moving a rule earlier in the load order, compare its computed styles at desktop and mobile widths. If the move changes a real appearance or control, either adjust specificity safely or keep the rule in the final layer.
- Do not remove `!important` declarations solely to improve a count. Retain them where theme/runtime styles or specificity require them.

### Consolidation completed

The final compatibility stylesheet currently contains 13,441 characters across 432 lines and 110 non-comment `!important` declarations. Against the earlier 42,471-character / 277-declaration baseline, that is about 68.4% fewer characters and 60.3% fewer `!important` declarations. This is primarily ownership migration, not deletion of working features. The glass layer retains 132 `!important` declarations; the final compatibility layer now has 110 in `11-ui-fixes.css`.

| Component | Owning stylesheet |
|---|---|
| Library overview and toolbar layout | `01-base.css` |
| Library cards and cover presentation | `02-design-system.css` |
| Settings controls and Data Insights layout/navigation | `04-settings-nav.css` |
| Reviewed-at chapter strip | `05-dialogs-anilist-auth.css` |
| Studio dialog controls | `06-studio-trackers.css` |
| Tracker-switcher theme treatment | `07-glass.css` |
| Managed-window drag/resize affordances | `09-windows.css` |
| Workspace and Edit Title dialog styling | `10-notion-editor.css` |
| Cross-component final corrections, contrast guards and accessibility rules | `11-ui-fixes.css` |

The tracker-switcher theme treatment belongs after the shared glass palette, so it is in `07-glass.css`, not the earlier navigation foundation. Title Page release/status pills and responsive header refinements now live in `03-arena-visibility-titlepage.css`; Quick Properties mobile layout rules live in `10-notion-editor.css`. The shared contrast and accessibility rules remain in the final layer because they intentionally span components.

The unused legacy `wx-ready` / `wx-rz` floating-window styling was removed after checking the 26 JavaScript modules and `index.html`: the live implementation uses the shared `wmx` manager instead. The high-contrast palette and keyboard-focus rules were retained.

### Workspace and Reviewed-at verification

- Fixed the shared window manager in `js/22-window-manager.js`: when a centred dialog is first dragged, resized or reflowed, it now clears the initial `translateX(-50%)` centring transform before writing viewport coordinates. Previously the transform was applied twice and could send the Workspace partly off-screen.
- Browser interaction checks now confirm Workspace drag, resize, minimise and restore. At a 1280×800 viewport, the panel moved from x=190 to x=270 without leaving the viewport; resizing changed it from 900×740 to 960×748; minimising reduced it to a compact 360px-wide header; restoring recovered the resized geometry.
- The Reviewed-at strip is now content-sized in both dimensions. With five chapter markers, its measured height fell from 168px to about 56.6px (about **66% shorter**); its width remains about 287px rather than stretching across the title header. At a 390px mobile viewport, the document had no horizontal overflow.
- Workspace retains live autosave, independent tracker settings, Reset, minimise, close, drag and resize. No Done/Apply button was introduced.

### Browser and regression verification

The Vercel desktop sandbox was used as authorised. The Vercel preview itself is protected by Deployment Protection, so the browser was not given a bypass secret and protection was not changed. Instead, the exact development branch was cloned into the sandbox and opened locally for actual browser inspection. Computed-style comparisons were run at 1280px and 390px for Library, Settings, Data Insights, tracker controls, Studio dialog/window chrome and Edit Title. The migrations above preserved the measured styles; the Title Page trial that did not preserve them was reverted.

The full local Node regression suite currently contains 338 tests. The one failure encountered during this pass was a stale stylesheet-count expectation; the source count was refreshed in the inventory test. GitHub Actions and a fresh Vercel preview must still complete for the final current commit. No production deployment or changes to `main` were made.

### Current source snapshot (2026-12-24)

| Stylesheet | Characters | Lines | `!important` |
|---|---:|---:|---:|
| `01-base.css` | 25,665 | 1,800 | 6 |
| `02-design-system.css` | 29,533 | 1,880 | 7 |
| `03-arena-visibility-titlepage.css` | 12,822 | 725 | 55 |
| `04-settings-nav.css` | 25,288 | 1,316 | 21 |
| `05-dialogs-anilist-auth.css` | 16,914 | 974 | 2 |
| `06-studio-trackers.css` | 5,986 | 293 | 26 |
| `07-glass.css` | 10,725 | 329 | 132 |
| `08-fx-layout-polish.css` | 11,323 | 487 | 52 |
| `09-windows.css` | 3,399 | 155 | 16 |
| `10-notion-editor.css` | 46,198 | 1,814 | 413 |
| `11-ui-fixes.css` | 13,441 | 432 | 110 |
| **Total** | **206,306** | **10,384** | **850** |

Counts are source-level measurements taken from the development branch; comments are excluded from `!important` counts. These numbers describe source organisation, not browser rendering speed. The total CSS source is only about 1.4% smaller than the previous snapshot because most declarations were moved into their owning files rather than deleted. The substantial improvement is that the final override layer is much smaller and each component family is easier to locate and change.

### Remaining final-layer contents

`11-ui-fixes.css` now contains the cross-component `ui_fix_pass`, `contrast_guard`, `accessibility_final_v1`, first visual-refresh rules and shared corrections. Title Page-specific header/status rules and Quick Properties mobile rules have been moved to their owning component stylesheets. The next architecture phase is a focused audit of JavaScript module boundaries and shared utilities, while preserving the numbered 01–26 module structure and the current runtime behaviour.
