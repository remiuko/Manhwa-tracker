'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'js/23-notion-editor.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css/10-notion-editor.css'), 'utf8');
const uiFixes = fs.readFileSync(path.join(root, 'css/11-ui-fixes.css'), 'utf8');
const visibility = fs.readFileSync(path.join(root, 'js/13-visibility.js'), 'utf8');
const render = fs.readFileSync(path.join(root, 'js/03-library-render.js'), 'utf8');
const trackers = fs.readFileSync(path.join(root, 'js/14-studio-trackers.js'), 'utf8');
const windowManager = fs.readFileSync(path.join(root, 'js/22-window-manager.js'), 'utf8');
const windowCss = fs.readFileSync(path.join(root, 'css/09-windows.css'), 'utf8');

test('workspace preferences persist bounded slider values and a supported density', () => {
  assert.match(source, /const NX_DEFAULT=\{width:1180,card:160,gap:14,rowGap:24,density:'comfortable'/);
  assert.match(source, /localStorage\.setItem\(nxStorageKey\(nxActiveTracker\),JSON\.stringify\(nxCfg\)\)/);
  assert.match(source, /nxClamp\(v\.width,760,1800,NX_DEFAULT\.width\)/);
  assert.match(source, /\['compact','comfortable','spacious'\]\.includes\(v\.density\)/);
  assert.match(source, /r\.dataset\.nxDensity=nxCfg\.density/);
});

test('customise workspace exposes working sliders and compact appearance choices', () => {
  for (const label of ['Content width','Minimum cover width','Column spacing','Row spacing','Section spacing','Cover corner rounding','Interface text scale','Card title size','Title weight','Title letter spacing','Title line height','Cover zoom','Cover brightness','Cover saturation','Cover contrast','Cover vertical position','Border strength','Shadow depth','Hover lift','Navigation scale']) {
    assert.ok(source.includes(label), 'missing slider: ' + label);
  }
  assert.match(source, /data-nx-value=/);
  assert.doesNotMatch(source, /data-nx-tab=/);
  assert.doesNotMatch(source, /data-nx-visible=/);
  assert.doesNotMatch(source, /data-nx-order=/);
  assert.doesNotMatch(source, /data-nx-button-shape=/);
  assert.doesNotMatch(source, /data-nx-insight-columns=/);
  for (const feature of ['coverFit','coverRatio','showBadges','showChapters','showTitle','titleLines','titleWeight','titleSpacing','titleLineHeight','hoverLift','coverSaturation','coverContrast','coverPosition']) assert.ok(source.includes(feature), 'missing workspace feature: '+feature);
  assert.match(css, /#list \.cv img\{scale:var\(--nx-cover-zoom,1\)/);
  assert.match(source, /coverRatio:'hybrid'/);
  assert.match(source, /hybrid:'5\/6'/);
  assert.match(css, /html\[data-nx-cover-fit="contain"\]/);
  assert.match(css, /html\[data-nx-show-badges="false"\]/);
  assert.match(css, /html\[data-nx-density="spacious"\]/);
  assert.match(css, /--nx-content-width/);
  assert.match(css, /--nx-card-gap/);
  assert.match(css, /--nx-hover-lift/);
  assert.match(css, /data-nx-show-title="false"/);
});

test('Workspace is a small translucent window matching Settings header and upper/lower borders', () => {
  assert.ok(source.includes("document.createElement('dialog')"));
  assert.ok(source.includes('p.show()'));
  assert.ok(source.includes('<header class="nx-c-head"><div class="nx-c-heading"><h3 id="nx_c_title">Workspace<small>Customise your Library and Title Page</small></h3><button type="button" data-nx-reset>Reset</button></div><div class="nx-c-actions"><button type="button" data-nx-minimize aria-label="Minimise workspace" aria-expanded="true" title="Minimise">—</button><button type="button" data-nx-close aria-label="Close workspace" title="Close">×</button></div></header>'));
  assert.ok(source.includes('<button type="button" data-nx-reset>Reset</button>'));
  assert.ok(source.includes('<div id="nx_c_content" class="nx-c-content"></div>'));
  assert.equal(source.includes('data-nx-close>Done</button>'), false);
  assert.doesNotMatch(source, /nx-c-nav/);
  assert.match(css, /#nx_customizer\[open\]\{display:flex!important\}/);
  assert.match(css, /#nx_customizer\[open\]\{pointer-events:auto!important\}/, 'open customiser must accept taps and clicks');
  assert.match(css, /width:min\(390px,calc\(100vw - 24px\)\)/);
  assert.ok(!source.includes("p.classList.add('wx-ready')"));
  assert.ok(css.includes('background:var(--surf)!important;'));
  assert.ok(css.includes('backdrop-filter:blur(12px) saturate(120%)!important;'));
  assert.ok(css.includes('border-radius:16px!important;'));
  assert.ok(css.includes('#nx_customizer>.nx-c-head'));
  assert.ok(css.includes('#nx_customizer .nx-c-head h3 small'));
  assert.ok(css.includes('#nx_customizer>.nx-c-foot'));
  assert.ok(css.includes('#nx_customizer .nx-c-foot{display:none!important}'));
  assert.ok(css.includes('justify-content:space-between!important;'));
  assert.ok(css.includes('color-mix(in srgb,var(--acc)'));
  assert.ok(css.includes('button.main'));
  assert.match(css, /#nx_customizer::backdrop\{background:transparent!important;backdrop-filter:none!important/);
});

test('density choices are selectable tiles with a distinct active state', () => {
  assert.ok(source.includes("tiles('density'"));
  assert.match(source, /aria-pressed=/);
  assert.match(source, /nxCfg\[choice\.dataset\.nxChoice\]=choice\.dataset\.nxOption/);
  assert.match(css, /\.nx-c-options button\[aria-pressed=true\]/);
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

test('every displayed slider has a live CSS property binding', () => {
  const bindings = {width:'--nx-content-width',card:'--nx-card-min',gap:'--nx-card-gap',rowGap:'--nx-row-gap',pageGap:'--nx-page-gap',radius:'--nx-radius',font:'--nx-font-scale',titleScale:'--nx-title-scale',titleWeight:'--nx-title-weight',titleSpacing:'--nx-title-spacing',titleLineHeight:'--nx-title-line-height',coverZoom:'--nx-cover-zoom',coverBrightness:'--nx-cover-brightness',coverSaturation:'--nx-cover-saturation',coverContrast:'--nx-cover-contrast',coverPosition:'--nx-cover-position',border:'--nx-border-opacity',shadow:'--nx-shadow-strength',hoverLift:'--nx-hover-lift',navScale:'--nx-nav-font'};
  for (const [key, variable] of Object.entries(bindings)) {
    const applied = key === 'navScale'
      ? source.includes("['--nx-nav-font',(13*nxCfg.navScale/100)+'px']")
      : source.includes("['"+variable+"',nxCfg."+key);
    assert.ok(applied, key+' must be applied');
    assert.ok(css.includes('var('+variable), variable+' must affect the interface');
  }
});


test('workspace header and lower action bar mirror Settings layout and accents', () => {
  assert.ok(source.includes('<h3 id="nx_c_title">Workspace<small>Customise your Library and Title Page</small></h3>'));
  assert.ok(source.includes('<button type="button" data-nx-reset>Reset</button>'));
  assert.equal(source.includes('data-nx-close>Done</button>'), false);
  assert.ok(css.includes('#nx_customizer>.nx-c-head'));
  assert.ok(css.includes('#nx_customizer>.nx-c-foot'));
  assert.ok(css.includes('color-mix(in srgb,var(--acc)'));
  assert.ok(css.includes('backdrop-filter:blur(12px) saturate(120%)'));
});


test('landscape cover cards use the full card surface for artwork without title or metadata text', () => {
  assert.ok(css.includes('html[data-nx-cover-ratio="landscape"] #list:not(.rows) article{'));
  assert.ok(css.includes("aspect-ratio:4/3!important;"));
  assert.ok(css.includes('html[data-nx-cover-ratio=\"landscape\"] #list:not(.rows) article>.cv{'));
  assert.ok(css.includes('html[data-nx-cover-ratio=\"landscape\"] #list:not(.rows) article>.cv img{'));
  assert.ok(css.includes('html[data-nx-cover-ratio=\"landscape\"] #list:not(.rows) article>.meta'));
  assert.ok(css.includes('html[data-nx-cover-ratio=\"landscape\"] #list:not(.rows) article>h2'));
  assert.ok(css.includes('#list:not(.rows) article>.cv'));
  assert.ok(css.includes('#list:not(.rows) article>h2'));
  assert.ok(css.includes('#list:not(.rows) article>.meta'));
  assert.equal(css.includes('html[data-nx-cover-ratio=\"landscape\"] #list article{'), false);
  assert.match(source, /dataset\.nxCoverRatio=nxCfg\.coverRatio/);
});


test('workspace preferences are isolated by active tracker tab', () => {
  assert.match(source, /nxStorageKey=id=>NX_KEY\+'\.'\+encodeURIComponent\(String\(id\|\|'all'\)\)/);
  assert.match(source, /nxTrackerId=\(\)=>String\(window\.TRK/);
  assert.match(source, /localStorage\.setItem\(nxStorageKey\(nxActiveTracker\),JSON\.stringify\(nxCfg\)\)/);
  assert.match(source, /shelf:trackerchange/);
  assert.match(trackers, /dispatchEvent\(new CustomEvent\('shelf:trackerchange'/);
  assert.match(source, /NX_MIGRATION_KEY/);
});

test('Workspace uses the Settings glass surface and complete floating-window controls', () => {
  assert.ok(source.includes('<header class="nx-c-head"><div class="nx-c-heading">'));
  for (const token of [
    '#nx_customizer>.nx-c-head', '#nx_customizer .nx-c-window>.nx-c-content', '.nx-c-heading', '.nx-c-actions',
    'background:transparent!important;', 'color-mix(in srgb,var(--surf) 78%,transparent)',
    'backdrop-filter:blur(22px) saturate(135%)',
    '#nx_customizer.is-minimized', 'cursor:grab', 'touch-action:none'
  ]) assert.ok(uiFixes.includes(token), 'missing Workspace window styling: '+token);
  for (const token of ["data-nx-minimize", "nx_customizer", "if (d.tagName === 'DIALOG')", "z.className = 'wmx-rz'"])
    assert.ok((source+windowManager).includes(token), 'missing Workspace window interaction: '+token);
  assert.ok(windowCss.includes('.wmx-rz{'));
});


test('Reviewed-at chapter strip is content-sized in its owning title-header stylesheet', () => {
  const titleCss = fs.readFileSync(path.join(root, 'css/05-dialogs-anilist-auth.css'), 'utf8');
  const fixesCss = fs.readFileSync(path.join(root, 'css/11-ui-fixes.css'), 'utf8');
  const rule = titleCss.slice(titleCss.indexOf('/* Reviewed-at chapter strip'));
  assert.match(rule, /#page \.hd \.rvch\{[\s\S]*?width:fit-content;[\s\S]*?max-width:100%/);
  assert.match(rule, /\.rvch \.rvl\{[\s\S]*?flex-wrap:wrap/);
  const responsive = fixesCss.slice(fixesCss.indexOf('/* ---- title_header_responsive_v2 ---- */'), fixesCss.indexOf('/* ---- title_properties_mobile_v1 ---- */'));
  assert.equal(responsive.includes('.rvch'), false, 'reviewed-at sizing has one authoritative owner');
});
