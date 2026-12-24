# Manhwa shelf - how to add to it

## Add a feature
With Node: `node tools/new-feature.js reading-goals`

Without Node (e.g. on iPad):
1. Create `js/NN-name.js` (and `css/NN-name.css` if needed) with the next free number.
2. Add the `<script defer>` / `<link>` tag after the last one in `index.html`.
3. Add the path to `SHELL` in `sw.js` and raise `VER` by one.
4. Add the file name to the list below.

Then push. The checks fail if a file is missing from any of these places.

## Change a feature
- Edit the file that owns it. After changing any css/js file, raise `VER` in `sw.js`.
- Scripts are plain scripts that share globals. Load order is the order in `index.html`.
- Prefer the existing `window.Shelf...` APIs over reaching into another file's variables.

## Check your work
`node --test tests/*.test.js`

## css/
- 01-base.css
- 02-design-system.css
- 03-arena-visibility-titlepage.css
- 04-settings-nav.css
- 05-dialogs-anilist-auth.css
- 06-studio-trackers.css
- 07-glass.css
- 08-fx-layout-polish.css
- 09-windows.css
- 10-notion-editor.css
- 11-ui-fixes.css
- 12-panel-parity.css

## js/
- 01-core.js
- 02-storage-sync.js
- 03-library-render.js
- 04-import-export.js
- 05-reviews-insights.js
- 06-showcase-color-engine.js
- 06-showcase.js
- 07-settings-theme-data.js
- 08-anilist-backup-reminder.js
- 09-edit-form.js
- 10-popup-behaviour.js
- 11-announce-undo-titlepage.js
- 12-arena.js
- 13-visibility.js
- 14-studio-trackers.js
- 15-covers-find-dialog.js
- 16-number-boxes.js
- 17-match-showcase.js
- 18-webgl-sky.js
- 19-glass-header.js
- 20-fx-controls.js
- 21-ui-pass.js
- 22-window-manager.js
- 23-notion-editor.js
- 24-scroll-flag.js
- 25-showcase-add-tap.js
- 26-cloud-sync.js
- 27-panel-parity.js
