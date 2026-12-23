'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'js/23-notion-editor.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css/10-notion-editor.css'), 'utf8');
const visibility = fs.readFileSync(path.join(root, 'js/13-visibility.js'), 'utf8');
const render = fs.readFileSync(path.join(root, 'js/03-library-render.js'), 'utf8');

test('workspace preferences persist bounded slider values and a supported density', () => {
  assert.match(source, /const NX_DEFAULT=\{width:1180,card:160,gap:14,rowGap:24,density:'comfortable'/);
  assert.match(source, /localStorage\.setItem\(NX_KEY,JSON\.stringify\(nxCfg\)\)/);
  assert.match(source, /Math\.max\(760,Math\.min\(1800,Number\(v\.width\)/);
  assert.match(source, /\['compact','comfortable','spacious'\]\.includes\(v\.density\)/);
  assert.match(source, /r\.dataset\.nxDensity=nxCfg\.density/);
});

test('customise workspace exposes layout and appearance sliders only', () => {
  for (const label of ['Content width','Minimum cover width','Column spacing','Row spacing','Section spacing','Corner rounding','Interface text scale','Card title size','Cover zoom','Cover brightness','Border strength','Shadow depth','Navigation scale']) {
    assert.ok(source.includes(label), 'missing slider: ' + label);
  }
  assert.match(source, /data-nx-value=/);
  assert.doesNotMatch(source, /data-nx-tab=/);
  assert.doesNotMatch(source, /data-nx-visible=/);
  assert.doesNotMatch(source, /data-nx-order=/);
  assert.doesNotMatch(source, /data-nx-button-shape=/);
  assert.doesNotMatch(source, /data-nx-insight-columns=/);\n  for (const feature of ['coverFit','coverRatio','showBadges','showChapters','titleLines']) assert.ok(source.includes(feature), 'missing workspace feature: '+feature);\n  assert.match(css, /#list \.cv img\{scale:var\(--nx-cover-zoom,1\)/);\n  assert.match(css, /html\[data-nx-cover-fit="contain"\]/);\n  assert.match(css, /html\[data-nx-show-badges="false"\]/);\n  assert.match(css, /html\[data-nx-density="spacious"\]/);
});

test('workspace is a small modeless window with no blur and no left navigation', () => {
  assert.ok(source.includes("document.createElement('dialog')"));
  assert.ok(source.includes('p.show()'));
  assert.match(source, /Customise workspace/);
  assert.doesNotMatch(source, /nx-c-nav/);
  assert.match(css, /#nx_customizer\[open\]\{display:flex!important\}/);
  assert.match(css, /#nx_customizer\[open\]\{pointer-events:auto!important\}/, 'open customiser must accept taps and clicks');
  assert.match(css, /width:min\(370px,calc\(100vw - 24px\)\)/);
  assert.match(css, /#nx_customizer\{-webkit-backdrop-filter:none!important;backdrop-filter:none!important\}/);
  assert.match(css, /#nx_customizer::backdrop\{background:transparent!important;backdrop-filter:none!important/);
});

test('density choices are selectable tiles with a distinct active state', () => {
  assert.match(source, /data-nx-choice="density"/);
  assert.match(source, /aria-pressed=/);
  assert.match(source, /nxCfg\[choice\.dataset\.nxChoice\]=choice\.dataset\.nxOption/);
  assert.match(css, /\.nx-c-density-options button\[aria-pressed=true\]/);
});

test('Buttons and features settings provide per-group ordering beside visibility eyes', () => {
  assert.match(visibility, /ORDER_KEY='shelf\.ui\.vis\.order'/);
  assert.match(visibility, /data-vis-mv=/);
  assert.match(visibility, /aria-label="Move .* up"/);
  assert.match(visibility, /aria-label="Move .* down"/);
  assert.match(visibility, /Eye icons show or hide items/);
  assert.match(css, /\.vis \.vis-actions/);
});

test('customiser keyboard focus trap wraps in both directions', () => {
  assert.match(source, /const focusable=\$\$/);
  assert.match(source, /e\.shiftKey&&\(document\.activeElement===first\|\|!p\.contains\(document\.activeElement\)\)/);
  assert.match(source, /!e\.shiftKey&&\(document\.activeElement===last\|\|!p\.contains\(document\.activeElement\)\)/);
});

test('title page keeps compact inline properties and its full cover editor', () => {
  assert.ok(render.includes('props-head'));
  assert.ok(render.includes('Cover &amp; more'));
  assert.ok(render.includes("row('latest','Latest chapter')"));
  assert.ok(render.includes("row('total','Total chapters')"));
  assert.ok(css.includes('#page .props{display:grid;grid-template-columns:repeat(2'));
});
