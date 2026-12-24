'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(root, 'js/23-notion-editor.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css/10-notion-editor.css'), 'utf8');
const compactCss = css.replace(/\s+/g, '');
const hasCss = token => compactCss.includes(String(token).replace(/\s+/g, ''));
const settingsCss = fs.readFileSync(path.join(root, 'css/04-settings-nav.css'), 'utf8');
const uiFixes = fs.readFileSync(path.join(root, 'css/11-ui-fixes.css'), 'utf8');

test('global Workspace customisation entry point is available from every app page', () => {
  for (const token of ['nx_customize', 'nx_customizer', 'Workspace', 'Ctrl/⌘ + Shift + E', 'Customise workspace'])
    assert.ok(js.includes(token), 'missing Workspace entry point: ' + token);
  assert.match(js, /document\.body\.append\(nxButton\)/);
});

test('Workspace preferences persist and update the live library layout', () => {
  for (const token of ['shelf.customizer.v1', 'nxSave', 'nxApply', '--nx-content-width', '--nx-card-min', '--nx-card-gap', '--nx-radius', '--nx-font-scale', '--nx-nav-font', '--nx-cover-ratio', 'nxCoverFit', 'nxDensity'])
    assert.ok(js.includes(token), 'missing Workspace behaviour: ' + token);
  assert.match(compactCss, /var\(--nx-grid-template/);
});

test('Workspace controls use compact responsive styling without a legacy tab rail', () => {
  for (const token of ['#nx_customizer', '.nx-c-options', '.nx-c-switches', '@media(max-width:620px)'])
    assert.ok(hasCss(token), 'missing Workspace style: ' + token);
  assert.doesNotMatch(js, /data-nx-tab=/);
});

test('Workspace editor script passes the Node syntax parser', () => {
  const result = spawnSync(process.execPath, ['--check', path.join(root, 'js/23-notion-editor.js')], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout);
});

test('cover shape presets update the Library through the shared ratio variable', () => {
  for (const token of ["coverRatio:'hybrid'", "hybrid:'5/6'", '--nx-cover-ratio', 'nxCoverFit'])
    assert.ok(js.includes(token), 'missing cover shape behaviour: ' + token);
  assert.ok(hasCss('#list .cv{overflow:hidden;aspect-ratio:var(--nx-cover-ratio,5/6)!important;'));
  assert.match(compactCss, /html\[data-nx-cover-fit="contain"\]/);
});

test('Workspace keeps the page modeless and traps then restores keyboard focus', () => {
  for (const token of ['nxReturnFocus=document.activeElement', 'if(!p.open)p.show()', "e.key!=='Tab'", 'e.shiftKey', 'nxReturnFocus.focus({preventScroll:true})'])
    assert.ok(js.includes(token), 'missing Workspace accessibility behaviour: ' + token);
  assert.doesNotMatch(js, /document\.body\.style\.overflow\s*=\s*['"]hidden/);
  assert.match(js, /const focusable=\$\$\(/);
  assert.match(js, /\.filter\(el=>!el\.hidden&&el\.getClientRects\(\)\.length\)/);
});

test('Library grid stays responsive and consumes the minimum card-width preference', () => {
  assert.match(js, /card:160/);
  assert.match(js, /--nx-grid-template/);
  assert.ok(hasCss('#list:not(.rows){grid-template-columns:var(--nx-grid-template'));
  assert.ok(hasCss('@media(max-width:620px){#list:not(.rows)'));
});


test('Workspace preferences are isolated by the selected tracker tab', () => {
  assert.match(js, /const nxTrackerId=\(\)=>String\(window\.TRK&&typeof TRK\.cur==='function'\?\(TRK\.cur\(\)\|\|'all'\):'all'\)/);
  assert.match(js, /const nxStorageKey=id=>NX_KEY\+'\.'\+encodeURIComponent\(String\(id\|\|'all'\)\)/);
  assert.match(js, /let nxActiveTracker=nxTrackerId\(\)/);
  assert.match(js, /localStorage\.setItem\(nxStorageKey\(nxActiveTracker\),JSON\.stringify\(nxCfg\)\)/);
  assert.match(js, /addEventListener\('shelf:trackerchange',e=>/);
  assert.match(js, /nxActiveTracker=next;nxCfg=nxRead\(nxActiveTracker\);nxApply\(\);nxDraw\(\)/);
  assert.match(js, /shelf:trackerchange/);
  assert.match(js, /nxActiveTracker=next;nxCfg=nxRead\(nxActiveTracker\)/);
});

test('Workspace shell has one translucent Settings-aligned owner and no obsolete sidebar/footer', () => {
  for (const token of [
    'color-mix(in srgb,var(--surf) 78%,transparent)!important',
    'blur(22px) saturate(135%)!important',
    'border:1px solid color-mix(in srgb,var(--line) 76%,transparent)!important',
    'border-bottom:1px solid color-mix(in srgb,var(--line) 78%,transparent)!important',
    'width:min(900px,calc(100vw - 28px))!important;',
    '#nx_customizer .nx-c-window>.nx-c-content',
    '#nx_customizer .nx-c-head [data-nx-reset]'
  ]) assert.ok(hasCss(token), 'missing Workspace surface treatment: ' + token);
  for (const token of ['rgba(6,8,12,.35)', 'blur(4px)', 'background:var(--surf)', 'border:1px solid var(--line)', 'border-top:1px solid var(--line)'])
    assert.ok(settingsCss.includes(token), 'Settings baseline changed: ' + token);
  assert.equal(hasCss('.nx-c-nav'), false, 'obsolete Workspace navigation must not return');
  assert.equal(hasCss('.nx-c-foot'), false, 'live-saving Workspace has no footer action bar');
  assert.equal(uiFixes.includes('#nx_customizer'), false, 'Workspace styling belongs to the editor stylesheet');
});


test('Title Page and Quick Properties styles live with their owning components', () => {
  const titlePageCss = fs.readFileSync(path.join(root, 'css/03-arena-visibility-titlepage.css'), 'utf8');
  const notionCss = fs.readFileSync(path.join(root, 'css/10-notion-editor.css'), 'utf8');
  for (const token of ['#page .rj-pill', '#page .rj-status-pill', '#page .hd .step button', '@media(max-width:600px)'])
    assert.ok(titlePageCss.includes(token), 'Title Page stylesheet must own ' + token);
  for (const token of ['#page .props label{grid-template-columns:minmax(96px,34%)', '@media(max-width:420px)'])
    assert.ok(notionCss.replace(/\\s+/g, '').includes(token.replace(/\\s+/g, '')), 'Notion editor stylesheet must own ' + token);
  assert.doesNotMatch(uiFixes, /#page \\.hd|#page \\.rj-|title_properties_mobile_v1/,
    'the final compatibility layer must not own Title Page component styling');
});

test('Match Showcase largest-viewport override keeps valid CSS declarations', () => {
  assert.match(uiFixes, /bottom:auto!important;\\s*height:100vh!important;\\s*height:100lvh!important;/);
});
