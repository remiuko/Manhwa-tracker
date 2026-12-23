'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'js/23-notion-editor.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css/10-notion-editor.css'), 'utf8');
const render = fs.readFileSync(path.join(root, 'js/03-library-render.js'), 'utf8');

test('customiser persists validated website-wide button and insight preferences', () => {
  assert.match(source, /buttonShape:'rounded',buttonSize:'comfortable',buttonStyle:'balanced'/);
  assert.match(source, /insightColumns:'auto',insightDensity:'comfortable'/);
  assert.match(source, /\['square','rounded','pill'\]\.includes\(v\.buttonShape\)/);
  assert.match(source, /\['compact','comfortable','large'\]\.includes\(v\.buttonSize\)/);
  assert.match(source, /\['subtle','balanced','solid'\]\.includes\(v\.buttonStyle\)/);
  assert.match(source, /localStorage\.setItem\(NX_KEY,JSON\.stringify\(nxCfg\)\)/);
});

test('button controls expose shape, size and treatment choices and apply them to the app', () => {
  assert.match(source, /data-nx-tab="buttons"/);
  assert.match(source, /data-nx-button-shape=/);
  assert.match(source, /data-nx-button-size=/);
  assert.match(source, /data-nx-button-style=/);
  assert.match(source, /b\.dataset\.nxButtonShape=c\.buttonShape/);
  assert.match(source, /b\.dataset\.nxButtonSize=c\.buttonSize/);
  assert.match(source, /b\.dataset\.nxButtonStyle=c\.buttonStyle/);
  assert.match(css, /body\[data-nx-button-shape=pill\]/);
  assert.match(css, /body\[data-nx-button-size=large\]/);
  assert.match(css, /body\[data-nx-button-style=solid\]/);
});

test('insight controls alter card layout and density without changing reading metrics', () => {
  assert.match(source, /data-nx-tab="insights"/);
  assert.match(source, /data-nx-insight-columns=/);
  assert.match(source, /data-nx-insight-density=/);
  assert.match(source, /--nx-insight-columns/);
  assert.match(source, /presentation only, not your statistics or reading history/);
  assert.match(css, /\.vw \.vg\{grid-template-columns:var\(--nx-insight-columns/);
  assert.match(css, /body\[data-nx-insight-density=compact\] \.vw \.jd/);
});

test('customiser keyboard focus trap collects all focusable elements and wraps in both directions', () => {
  assert.match(source, /const focusable=\$\$\(/);
  assert.match(source, /e\.shiftKey&&\(document\.activeElement===first\|\|!p\.contains\(document\.activeElement\)\)/);
  assert.match(source, /!e\.shiftKey&&\(document\.activeElement===last\|\|!p\.contains\(document\.activeElement\)\)/);
  assert.match(source, /if\(e\.key==='Escape'\)\{e\.preventDefault\(\);nxClose\(\);return\}/);
});


test('customiser is a compact non-modal inspector with paired ranges and advanced styling controls', () => {
  assert.match(source, /aria-modal="false"/);
  assert.match(source, /nxTab==='advanced'/);
  assert.match(source, /data-nx-value="coverZoom"/);
  assert.match(source, /data-nx-value="border"/);
  assert.match(source, /data-nx-value="shadow"/);
  assert.match(source, /data-nx-value="navScale"/);
  assert.match(css, /\.nx-c-range-grid\{display:grid;grid-template-columns:repeat\(2/);
  assert.match(css, /#nx_customizer \.nx-c-backdrop\{display:none\}/);
  assert.match(css, /--nx-page-gap/);
});


test('customiser is a modeless, draggable Settings-style window with no background scrim', () => {
  assert.match(source, /document\\.createElement\\('dialog'\\)/);
  assert.match(source, /if\\(!p\\.open\\)p\\.show\\(\\)/);
  assert.match(css, /#nx_customizer::backdrop\\{background:transparent!important\\}/);
  assert.match(css, /backdrop-filter:blur\\(4px\\) saturate\\(112%\\)!important/);
  assert.match(css, /#dlg\\.nx\\{\\s*width:min\\(610px,94vw\\)!important/);
});

test('title page exposes compact inline properties and keeps the full editor for cover and metadata', () => {
  assert.match(render, /props-head/);
  assert.match(render, /Cover &amp; more/);
  assert.match(render, /row\\('latest','Latest chapter'\\)\\}\\$\\{row\\('total','Total chapters'\\)/);
  assert.match(css, /#page \\.props\\{display:grid;grid-template-columns:repeat\\(2/);
});
