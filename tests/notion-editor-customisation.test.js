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
  assert.ok(source.includes("if(!p.open)p.show()"));
  assert.match(source, /nxTab==='advanced'/);
  assert.match(source, /data-nx-value="coverZoom"/);
  assert.match(source, /data-nx-value="border"/);
  assert.match(source, /data-nx-value="shadow"/);
  assert.match(source, /\[\x27navScale\x27,\x27Navigation scale\x27/);
  assert.match(css, /\.nx-c-range-grid\{display:grid;grid-template-columns:repeat\(2/);
  assert.match(css, /#nx_customizer \.nx-c-backdrop\{display:none\}/);
  assert.match(css, /--nx-page-gap/);
});


test('customiser is a modeless, draggable Settings-style window with no background scrim', () => {
  assert.ok(source.includes("document.createElement('dialog')"));
  assert.ok(source.includes("if(!p.open)p.show()"));
  assert.ok(css.includes("#nx_customizer::backdrop{background:transparent!important}"));
  assert.ok(css.includes("backdrop-filter:blur(4px) saturate(112%)!important"));
  assert.ok(css.includes("#dlg.nx{width:min(610px,94vw)!important"));
});

test('title page exposes compact inline properties and keeps the full editor for cover and metadata', () => {
  assert.ok(render.includes("props-head"));
  assert.ok(render.includes("Cover &amp; more"));
  assert.ok(render.includes("row('latest','Latest chapter')"));
  assert.ok(render.includes("row('total','Total chapters')"));
  assert.ok(css.includes("#page .props{display:grid;grid-template-columns:repeat(2"));
});


test('workspace customiser is a compact single-page window with sliders and selectable density tiles', () => {
  assert.match(source, /const NX_DEFAULT=\{width:1180,card:160,gap:14,density:'comfortable'/);
  assert.match(source, /Customise workspace/);
  assert.match(source, /\[\x27width\x27,\x27Content width\x27/);
  assert.match(source, /data-nx-value="navScale"/);
  assert.match(source, /data-nx-density=/);
  assert.doesNotMatch(source, /data-nx-tab=/);
  assert.doesNotMatch(source, /nxTab==='visibility'/);
  assert.match(css, /#nx_customizer\[open\]\{display:flex!important\}/);
  assert.match(css, /#nx_customizer::backdrop\{background:transparent!important;backdrop-filter:none!important/);
  assert.match(css, /\.nx-c-density-options button\[aria-pressed=true\]/);
});

test('Buttons and features panel supports per-group ordering beside visibility controls', () => {
  const visibility = fs.readFileSync(path.join(root, 'js/13-visibility.js'), 'utf8');
  assert.match(visibility, /data-vis-mv=/);
  assert.match(visibility, /ORDER_KEY='shelf\.ui\.vis\.order'/);
  assert.match(visibility, /aria-label="Move .* up"/);
  assert.match(visibility, /aria-label="Move .* down"/);
  assert.match(css, /\.vis \.vis-actions/);
});
