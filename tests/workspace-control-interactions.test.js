'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const workspace = fs.readFileSync(path.join(root, 'js/23-notion-editor.js'), 'utf8');
const studio = fs.readFileSync(path.join(root, 'js/14-studio-trackers.js'), 'utf8');
const windowManager = fs.readFileSync(path.join(root, 'js/22-window-manager.js'), 'utf8');
const windowCss = fs.readFileSync(path.join(root, 'css/09-windows.css'), 'utf8');
const compactWindowCss = windowCss.replace(/\s+/g, '');
const css = fs.readFileSync(path.join(root, 'css/10-notion-editor.css'), 'utf8');
const panelParityCss = fs.readFileSync(path.join(root, 'css/12-panel-parity.css'), 'utf8');
const compactCss = css.replace(/\s+/g, '');
const hasCss = token => compactCss.includes(String(token).replace(/\s+/g, ''));
const uiFixes = fs.readFileSync(path.join(root, 'css/11-ui-fixes.css'), 'utf8');
const titlePageCss = fs.readFileSync(path.join(root, 'css/05-dialogs-anilist-auth.css'), 'utf8');
const compactTitlePageCss = titlePageCss.replace(/\s+/g, '');

test('Workspace renders separate Library and Title Page control sets', () => {
  assert.ok(workspace.includes('<h3 id="nx_c_title">Workspace<small>Customise your Library and Title Page</small></h3>'));
  assert.ok(workspace.includes('<button type="button" data-nx-reset>Reset</button>'));
  assert.ok(workspace.includes('data-nx-close aria-label="Close workspace" title="Close">×</button>'));
  assert.ok(workspace.includes('data-nx-minimize aria-label="Minimise workspace"'));
  assert.ok(workspace.includes('<header class="nx-c-head"><div class="nx-c-heading">'));
  assert.ok(windowManager.includes("const h = el.querySelector(':scope>header')"));
  assert.ok(windowManager.includes("z.className = 'wmx-rz'"));
  assert.ok(windowManager.includes('bringToFront(d)'));
  assert.ok(compactWindowCss.includes('.wmx-rz{'));
  assert.match(workspace, /p\.classList\.toggle\('is-minimized'\)/);
  assert.equal(workspace.includes('data-nx-close>Done</button>'), false);
  assert.ok(hasCss("#nx_customizer .nx-c-head h3 small"));
  assert.ok(hasCss('#nx_customizer .nx-c-head [data-nx-reset]'));
  assert.equal(hasCss('.nx-c-foot'), false, 'live-saving Workspace has no footer');
  assert.ok(hasCss('#nx_customizer .nx-c-head h3 small'));
  assert.ok(hasCss('#nx_customizer .nx-c-head [data-nx-reset]'));
  assert.ok(hasCss('color-mix(in srgb,var(--surf) 54%,transparent)'));
  assert.equal(uiFixes.includes('workspace_window_chrome_v2'), false);
  assert.equal((css.match(/workspace_pages_parity_v1/g)||[]).length, 1);
  assert.equal((uiFixes.match(/workspace_pages_parity_v1/g)||[]).length, 0);
  assert.ok(hasCss('backdrop-filter:blur(26px) saturate(145%)'));
  assert.ok(panelParityCss.includes('#um_dlg#um_dlg,#nx_customizer#nx_customizer{'),
    'Workspace shares the Settings glass surface treatment');
  const panelParityRules=panelParityCss.replace(/\/\*[\s\S]*?\*\//g,'');
  assert.equal((panelParityRules.match(/#nx_customizer/g)||[]).length,1,
    'Settings parity may override only the Workspace outer glass surface, not its layout or controls');
  assert.ok(hasCss('#nx_customizer>.nx-c-head'));
  assert.ok(hasCss('#nx_customizer.is-minimized'));

  const pagesParity = compactCss.slice(compactCss.lastIndexOf('workspace_pages_parity_v1'));
  const hasPages = token => pagesParity.includes(String(token).replace(/\s+/g, ''));
  assert.ok(hasPages('#nx_customizer.is-minimized>.wmx-rz{display:none!important;}'));
  assert.ok(hasPages('@media(prefers-reduced-motion:reduce)'));
  assert.ok(hasPages('width:min(900px,calc(100vw - 28px))!important'));
  assert.ok(hasPages('#nx_customizer>.nx-c-head{'));
  assert.ok(hasPages('display:flex!important'));
  assert.ok(hasPages('#nx_customizer .nx-c-window>.nx-c-content'));
  assert.ok(hasPages('#nx_customizer.is-minimized .nx-c-window,'));
  assert.ok(hasPages('@media(max-width:700px)'));
  assert.equal(workspace.includes('data-nx-close>Done</button>'), false,
    'Workspace remains live-saving without a Done button');

  assert.ok(workspace.includes('const nxOnTitlePage=()=>'));
  assert.match(workspace, /if\(nxOnTitlePage\(\)\)/);
  assert.ok(workspace.includes('<h3>Title Page</h3>'));
  assert.ok(workspace.includes('<h3>Library</h3>'));
  for (const key of ['pageWidth', 'pageAside', 'pageColumnGap', 'pageCoverWidth', 'pageSectionGap'])
    assert.ok(workspace.includes("['" + key + "'"), 'missing Title Page slider ' + key);
  assert.ok(workspace.includes("tiles('pageLayout'"));
  assert.ok(workspace.includes('data-nx-action="page-layout"'));
  assert.ok(workspace.includes("window.STUDIO.openLayout()"));
});

test('Title Page sliders write to real page CSS properties', () => {
  const bindings = {
    pageWidth: '--nx-page-width',
    pageAside: '--nx-page-aside-width',
    pageColumnGap: '--nx-page-column-gap',
    pageCoverWidth: '--nx-page-cover-width',
    pageSectionGap: '--nx-page-section-gap'
  };
  for (const [key, property] of Object.entries(bindings)) {
    assert.ok(workspace.includes("['" + property + "',nxCfg." + key + "+'px']"), key + ' must be applied');
    assert.ok(hasCss('var(' + property), property + ' must affect the Title Page');
    assert.ok(workspace.includes(key + ":'px'"), key + ' must display its unit');
  }
  assert.ok(hasCss('#page[data-nx-page-layout="stacked"] .cols'));
  assert.ok(hasCss('#page .hd .cv{width:var(--nx-page-cover-width,112px)!important;}'));
});

test('Workspace slider, choice, toggle, select, reset, close and page-layout actions have handlers', () => {
  for (const selector of [
    "[data-nx-value]", "[data-nx-choice]", "[data-nx-toggle]",
    "[data-nx-select]", "[data-nx-reset]", "[data-nx-close]",
    '[data-nx-action="page-layout"]'
  ]) assert.ok(workspace.includes(selector), 'missing handler selector ' + selector);
  assert.match(workspace, /nxCfg\[k\]=Number\(i\.value\)/);
  assert.match(workspace, /nxCfg\[choice\.dataset\.nxChoice\]=choice\.dataset\.nxOption/);
  assert.match(workspace, /nxCfg\[i\.dataset\.nxToggle\]=i\.checked/);
  assert.match(workspace, /nxCfg\[i\.dataset\.nxSelect\]=Number\(i\.value\)/);
  assert.match(workspace, /p\.addEventListener\('change',e=>\{const i=e\.target;if\(i\.matches\('\[data-nx-select\]'\)\)/);
  assert.match(workspace, /const keys=nxOnTitlePage\(\)\?NX_PAGE_KEYS:NX_LIBRARY_KEYS/);
  assert.match(workspace, /keys\.forEach\(k=>nxCfg\[k\]=NX_DEFAULT\[k\]\)/);
  assert.match(workspace, /nxSave\(\);nxApply\(\)/);
});

test('nxApply selects the correct content width and applies Title Page settings in each route', () => {
  const start = workspace.indexOf('function nxApply(){');
  const end = workspace.indexOf('\n  const nxOnTitlePage', start);
  assert.ok(start >= 0 && end > start);
  const snippet = workspace.slice(start, end) + '\nglobalThis.runApply=nxApply;';
  function run(hash) {
    const values = {};
    const page = { hidden: false, dataset: {} };
    const context = {
      nxCfg: {
        width: 1180, card: 160, gap: 14, rowGap: 24, radius: 8, font: 100,
        pageGap: 18, coverZoom: 100, coverBrightness: 100, coverSaturation: 100,
        coverContrast: 100, coverPosition: 50, border: 35, shadow: 55,
        pageWidth: 1460, pageAside: 360, pageColumnGap: 24, pageCoverWidth: 180,
        pageSectionGap: 20, navScale: 100, titleScale: 100, titleLines: 2,
        titleWeight: 600, titleSpacing: 0, titleLineHeight: 125, hoverLift: 4,
        density: 'comfortable', columns: 'auto', accent: '', buttonShape: 'rounded', buttonSize: 'comfortable', buttonStyle: 'balanced', insightColumns: 'auto', insightDensity: 'comfortable', coverFit: 'cover', coverRatio: 'hybrid',
        showBadges: true, showChapters: true, showTitle: true, pageLayout: 'stacked'
      },
      document: { body: { dataset: {}, style: { setProperty(k, v) { values['body:'+k] = v; } } }, documentElement: { style: { setProperty(k, v) { values[k] = v; }, removeProperty(k) { delete values[k]; } }, dataset: {} } },
      location: { hash },
      $: () => page
    };
    vm.runInNewContext(snippet, context);
    context.runApply();
    return { values, page };
  }
  const title = run('#t-12');
  assert.equal(title.values['--nx-content-width'], '1460px');
  assert.equal(title.values['--nx-page-aside-width'], '360px');
  assert.equal(title.values['--nx-page-cover-width'], '180px');
  assert.equal(title.page.dataset.nxPageLayout, 'stacked');
  const library = run('#library');
  assert.equal(library.values['--nx-content-width'], '1180px');
});

test('Title Page layout editor exposes handlers for every generated button and slider', () => {
  const actions = ['layout', 'toggle', 'reset', 'resetlay', 'up', 'down', 'hide', 'cfg', 'trackers', 'trclose', 'tradd', 'trdel'];
  for (const action of actions) {
    assert.ok(studio.includes("act==='" + action + "'"), 'missing Title Page action: ' + action);
  }
  for (const action of ['style', 'open', 'h', 'w', 'color', 'reset', 'close'])
    assert.ok(studio.includes("'" + action + "'"), 'missing block editor action: ' + action);
  assert.match(studio, /if\(r\) \{ setB\('h',r\.value\); return \}/);
  assert.match(studio, /setB\('color',e\.target\.value\)/);
  assert.match(studio, /if\(lc\) \{/);
  assert.match(studio, /if\(tb\) \{ curT=tb\.dataset\.trk/);
  assert.match(studio, /if\(!x\|\|TR\.length<2\) return/);
});

test('Title Page block sliders and buttons update and persist the selected block', () => {
  const applyStart = studio.indexOf('function applyBlock(el) {');
  const applyEnd = studio.indexOf('\nfunction decorate()', applyStart);
  const setStart = studio.indexOf('function setB(k,v) {');
  const setEnd = studio.indexOf('\n}', setStart) + 2;
  assert.ok(applyStart >= 0 && applyEnd > applyStart && setStart >= 0 && setEnd > setStart);
  const snippet = studio.slice(applyStart, applyEnd) + '\n' + studio.slice(setStart, setEnd) + '\nglobalThis.applySetting=setB;';
  let saved = false;
  const block = {
    dataset: { blk: 'journey' },
    matches() { return false; },
    style: { maxHeight: '', overflowY: '', width: '', setProperty(k, v) { this[k] = v; }, removeProperty(k) { delete this[k]; } },
    classList: { toggle() {}, remove() {}, add() {} }
  };
  const context = {
    LAY: { blocks: {} }, cfgId: 'journey',
    saveLay() { saved = true; },
    pg() { return { querySelector() { return block; } }; }
  };
  vm.runInNewContext(snippet, context);
  context.applySetting('h', 240);
  assert.equal(context.LAY.blocks.journey.h, 240);
  assert.equal(block.style.maxHeight, '240px');
  assert.equal(block.style.overflowY, 'auto');
  context.applySetting('w', 75);
  assert.equal(context.LAY.blocks.journey.w, 75);
  assert.equal(block.style.width, '75%');
  context.applySetting('color', '#123456');
  assert.equal(context.LAY.blocks.journey.style, 'colour');
  assert.equal(block.style['--lc'], '#123456');
  context.applySetting('style', 'plain');
  assert.equal(context.LAY.blocks.journey.style, 'plain');
  context.applySetting('open', 'always');
  assert.equal(context.LAY.blocks.journey.open, 'always');
  context.applySetting('padding', 14);
  assert.equal(context.LAY.blocks.journey.padding, 14);
  assert.equal(block.style.padding, '14px');
  context.applySetting('radius', 18);
  assert.equal(block.style.borderRadius, '18px');
  context.applySetting('spacing', 12);
  assert.equal(block.style.marginBottom, '12px');
  context.applySetting('scale', 110);
  assert.equal(block.style.fontSize, '110%');
  context.applySetting('align', 'center');
  assert.equal(block.style.textAlign, 'center');
  assert.equal(saved, true);
});

function workspaceHandler(eventName, isTitlePage = true) {
  const marker = "p.addEventListener('" + eventName + "',e=>{";
  const start = workspace.indexOf(marker);
  assert.ok(start >= 0, 'missing ' + eventName + ' event listener');
  const bodyStart = start + marker.indexOf('e=>{');
  const endMarker = eventName === 'change' ? '\n      p.addEventListener(\'keydown\'' : '\n      });';
  const end = workspace.indexOf(endMarker, bodyStart);
  assert.ok(end > bodyStart, 'could not isolate ' + eventName + ' handler');
  let snippet = workspace.slice(bodyStart, end);
  if (eventName === 'change') snippet = snippet.replace(/\);\s*$/, '');
  else snippet += '}';
  let saved = 0, applied = 0, drawn = 0, closed = false, toastMessage = '', openedLayout = false;
  const context = {
    nxCfg: { pageWidth: 1180, width: 1180, showTitle: true, titleLines: 2, pageLayout: 'columns' },
    nxFormat: (key, value) => String(value),
    nxSave() { saved++; },
    nxApply() { applied++; },
    nxDraw() { drawn++; },
    nxClose() { closed = true; },
    nxOnTitlePage() { return isTitlePage; },
    NX_PAGE_KEYS: ['pageWidth', 'pageLayout'],
    NX_LIBRARY_KEYS: ['width', 'showTitle', 'titleLines'],
    NX_DEFAULT: { pageWidth: 1180, pageLayout: 'columns', width: 1180, showTitle: true, titleLines: 2 },
    toast(message) { toastMessage = message; },
    window: { STUDIO: { openLayout() { openedLayout = true; } } }
  };
  Object.defineProperties(context, {
    saved: { get: () => saved }, applied: { get: () => applied }, drawn: { get: () => drawn },
    closed: { get: () => closed }, toastMessage: { get: () => toastMessage },
    openedLayout: { get: () => openedLayout }
  });
  vm.runInNewContext('globalThis.handle=('+snippet+');', context);
  return context;
}

test('Every Library and Title Page slider updates its value, output, storage and live styling', () => {
  const keys = [
    'width','card','gap','rowGap','pageGap','radius','font','titleScale','titleWeight',
    'titleSpacing','titleLineHeight','coverZoom','coverBrightness','coverSaturation',
    'coverContrast','coverPosition','border','shadow','hoverLift','navScale',
    'pageWidth','pageAside','pageColumnGap','pageCoverWidth','pageSectionGap'
  ];
  for (const key of keys) {
    const slider = workspaceHandler('input');
    const value = key === 'titleSpacing' ? '0.05' : '123';
    const output = { textContent: '' };
    slider.nxCfg[key] = 0;
    const range = {
      dataset: { nxValue: key }, value,
      matches(selector) { return selector === '[data-nx-value]'; },
      parentElement: { querySelector() { return output; } }
    };
    slider.handle({ target: range });
    assert.equal(slider.nxCfg[key], Number(value), key + ' updates state');
    assert.equal(output.textContent, value, key + ' updates its displayed value');
    assert.equal(slider.saved, 1, key + ' persists');
    assert.equal(slider.applied, 1, key + ' reapplies the live layout');
  }

  const toggle = workspaceHandler('input');
  const checkbox = { dataset: { nxToggle: 'showTitle' }, checked: false, matches(selector) { return selector === '[data-nx-toggle]'; } };
  toggle.handle({ target: checkbox });
  assert.equal(toggle.nxCfg.showTitle, false);
  assert.equal(toggle.saved, 1);
  assert.equal(toggle.applied, 1);

  const select = workspaceHandler('input');
  const dropdown = { dataset: { nxSelect: 'titleLines' }, value: '4', matches(selector) { return selector === '[data-nx-select]'; } };
  select.handle({ target: dropdown });
  assert.equal(select.nxCfg.titleLines, 4);
  assert.equal(select.saved, 1);
  assert.equal(select.applied, 1);
});
test('Workspace buttons select layouts, reset only the active view, and launch the page editor', () => {
  const choice = workspaceHandler('click');
  choice.handle({ target: { closest(selector) {
    if (selector === '[data-nx-choice]') return { dataset: { nxChoice: 'pageLayout', nxOption: 'stacked' } };
    return null;
  } } });
  assert.equal(choice.nxCfg.pageLayout, 'stacked');
  assert.equal(choice.saved, 1);
  assert.equal(choice.drawn, 1);

  const reset = workspaceHandler('click');
  reset.nxCfg.pageWidth = 1500;
  reset.nxCfg.width = 1400;
  reset.handle({ target: { closest(selector) { return selector === '[data-nx-reset]' ? {} : null; } } });
  assert.equal(reset.nxCfg.pageWidth, 1180);
  assert.equal(reset.nxCfg.width, 1400, 'Title Page reset must preserve Library preferences');
  assert.equal(reset.saved, 1);
  assert.equal(reset.applied, 1);

  const libraryReset = workspaceHandler('click', false);
  libraryReset.nxCfg.width = 1500;
  libraryReset.nxCfg.pageWidth = 1600;
  libraryReset.handle({ target: { closest(selector) { return selector === '[data-nx-reset]' ? {} : null; } } });
  assert.equal(libraryReset.nxCfg.width, 1180);
  assert.equal(libraryReset.nxCfg.pageWidth, 1600, 'Library reset must preserve Title Page preferences');

  const action = workspaceHandler('click');
  action.handle({ target: { closest(selector) { return selector === '[data-nx-action="page-layout"]' ? {} : null; } } });
  assert.equal(action.openedLayout, true);

  const close = workspaceHandler('click');
  close.handle({ target: { closest(selector) { return selector === '[data-nx-close]' ? {} : null; } } });
  assert.equal(close.closed, true);
});

test('Reviewed-at chapter marker is compact in its title-page stylesheet', () => {
  const rule = titlePageCss.slice(titlePageCss.indexOf('/* Reviewed-at chapter strip'));
  assert.match(rule, /#page\s+\.hd\s+\.rvch\s*\{/);
  assert.match(rule, /flex:\s*0\s+1\s+auto/);
  assert.match(rule, /width:\s*fit-content/);
  assert.match(rule, /max-width:\s*100%/);
  assert.match(rule, /\.rvch\s+\.rvl\s*\{[^}]*flex-wrap:\s*wrap/);
  const base = titlePageCss.slice(titlePageCss.indexOf('.rvch {'), titlePageCss.indexOf('.rvch b {'));
  const list = titlePageCss.slice(titlePageCss.indexOf('.rvl {'), titlePageCss.indexOf('.rvl span {'));
  assert.match(base, /height:\s*auto;/);
  assert.match(base, /max-height:\s*112px;/);
  assert.match(list, /flex:\s*0 1 auto;/);
  assert.match(list, /max-height:\s*82px;/);
  const responsive = uiFixes.slice(
    uiFixes.indexOf('/* ---- title_header_responsive_v2 ---- */'),
    uiFixes.indexOf('/* ---- title_properties_mobile_v1 ---- */')
  );
  assert.equal(responsive.includes('.rvch'), false, 'reviewed-at sizing has one authoritative owner');
  assert.doesNotMatch(rule, /flex:\s*1\s+1\s+100%/);
});


test('Title Page block editor exposes per-component spacing, typography and alignment controls', () => {
  for (const key of ['padding','radius','spacing','scale','align']) assert.match(studio, new RegExp("seg\\('"+key+"'"), 'missing block control '+key);
  assert.ok(studio.includes('el.style.padding='));
  assert.ok(studio.includes('el.style.borderRadius='));
  assert.ok(studio.includes('el.style.marginBottom='));
  assert.ok(studio.includes('el.style.fontSize='));
  assert.ok(studio.includes('el.style.textAlign='));
});
