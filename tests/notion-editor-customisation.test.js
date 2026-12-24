'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const source = fs.readFileSync(path.join(root, 'js/23-notion-editor.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css/10-notion-editor.css'), 'utf8');
const compactCss = css.replace(/\s+/g, '');
const hasCss = token => compactCss.includes(String(token).replace(/\s+/g, ''));
const uiFixes = fs.readFileSync(path.join(root, 'css/11-ui-fixes.css'), 'utf8');
const visibility = fs.readFileSync(path.join(root, 'js/13-visibility.js'), 'utf8');
const render = fs.readFileSync(path.join(root, 'js/03-library-render.js'), 'utf8');
const trackers = fs.readFileSync(path.join(root, 'js/14-studio-trackers.js'), 'utf8');
const windowManager = fs.readFileSync(path.join(root, 'js/22-window-manager.js'), 'utf8');
const windowCss = fs.readFileSync(path.join(root, 'css/09-windows.css'), 'utf8');
const compactWindowCss = windowCss.replace(/\s+/g, '');

test('deferred script order preserves the shared runtime API contract', () => {
  const modules = ['01-core','02-storage-sync','03-library-render','04-import-export','05-reviews-insights','06-showcase','07-settings-theme-data','26-cloud-sync','08-anilist-backup-reminder','09-edit-form','10-popup-behaviour','11-announce-undo-titlepage','12-arena','13-visibility','14-studio-trackers','15-covers-find-dialog','16-number-boxes','17-match-showcase','18-webgl-sky','19-glass-header','20-fx-controls','21-ui-pass','22-window-manager','23-notion-editor','24-scroll-flag','25-showcase-add-tap'];
  const positions = modules.map(name => index.indexOf('src="js/'+name+'.js"'));
  assert.ok(positions.every((position, i) => position >= 0 && (i === 0 || position > positions[i-1])),
    'all 26 numbered scripts keep their established deferred execution order');
  for (const name of modules) assert.ok(index.includes('<script defer src="js/'+name+'.js"></script>'), name+' remains deferred');
  assert.ok(trackers.includes("new CustomEvent('shelf:trackerchange'"), 'tracker switching publishes the shared tracker-change event');
  assert.ok(source.includes("addEventListener('shelf:trackerchange'"), 'Workspace consumes the tracker-change event');
});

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
  assert.match(source, /body\.dataset\.nxButtonShape=nxCfg\.buttonShape/);
  assert.match(source, /body\.dataset\.nxInsightColumns=nxCfg\.insightColumns/);
  for (const feature of ['coverFit','coverRatio','showBadges','showChapters','showTitle','titleLines','titleWeight','titleSpacing','titleLineHeight','hoverLift','coverSaturation','coverContrast','coverPosition']) assert.ok(source.includes(feature), 'missing workspace feature: '+feature);
  assert.ok(hasCss('#list .cv img{scale:var(--nx-cover-zoom,1)'));
  assert.match(source, /coverRatio:'portrait'/);
  assert.match(source, /hybrid:'5\/6'/);
  assert.match(compactCss, /html\[data-nx-cover-fit="contain"\]/);
  assert.match(compactCss, /html\[data-nx-show-badges="false"\]/);
  assert.match(compactCss, /html\[data-nx-density="spacious"\]/);
  assert.match(compactCss, /--nx-content-width/);
  assert.match(compactCss, /--nx-card-gap/);
  assert.match(compactCss, /--nx-hover-lift/);
  assert.match(compactCss, /data-nx-show-title="false"/);
});

test('Workspace is a small translucent window matching Settings header and upper/lower borders', () => {
  assert.ok(source.includes("document.createElement('dialog')"));
  assert.ok(source.includes('p.show()'));
  assert.ok(source.includes('<header class="nx-c-head"><div class="nx-c-heading"><h3 id="nx_c_title">Workspace<small>Customise your Library and Title Page</small></h3><button type="button" data-nx-reset>Reset</button></div><div class="nx-c-actions"><button type="button" data-nx-minimize aria-label="Minimise workspace" aria-expanded="true" title="Minimise">—</button><button type="button" data-nx-close aria-label="Close workspace" title="Close">×</button></div></header>'));
  assert.ok(source.includes('<button type="button" data-nx-reset>Reset</button>'));
  assert.ok(source.includes('<div id="nx_c_content" class="nx-c-content"></div>'));
  assert.equal(source.includes('data-nx-close>Done</button>'), false);
  assert.doesNotMatch(source, /nx-c-nav/);
  assert.ok(hasCss('#nx_customizer[open]{') && hasCss('display:flex!important;'));
  assert.ok(hasCss('pointer-events:auto!important;'), 'open customiser must accept taps and clicks');
  assert.ok(hasCss('width:min(900px,calc(100vw - 28px))'));
  assert.ok(hasCss('inset:8vh auto auto 24px!important;'));
  assert.ok(hasCss('transform:none!important;'));
  assert.ok(hasCss('background:color-mix(in srgb,var(--surf) 54%,transparent)!important;'));
  assert.ok(hasCss('backdrop-filter:blur(26px) saturate(145%)!important;'));
  assert.ok(hasCss('inset:12px auto auto 12px!important;'));
  assert.doesNotMatch(css.slice(css.indexOf('#nx_customizer[open]'),css.indexOf('#nx_customizer>.nx-c-head')),/50%|translateX\(-50%\)/);
  assert.ok(!source.includes("p.classList.add('wx-ready')"));
  assert.ok(hasCss('background:color-mix(in srgb,var(--surf) 54%,transparent)!important;'));
  assert.ok(hasCss('backdrop-filter:blur(26px) saturate(145%)!important;'));
  assert.ok(hasCss('border-radius:16px!important;'));
  assert.ok(hasCss('#nx_customizer>.nx-c-head'));
  assert.ok(hasCss('#nx_customizer .nx-c-head h3 small'));
  assert.equal(hasCss('.nx-c-foot'), false, 'live-saving Workspace has no footer action bar');
  assert.ok(hasCss('justify-content:space-between!important;'));
  assert.ok(hasCss('color-mix(in srgb,var(--acc)'));
  assert.ok(hasCss('button.main'));
  
});

test('density choices are selectable tiles with a distinct active state', () => {
  assert.ok(source.includes("tiles('density'"));
  assert.match(source, /aria-pressed=/);
  assert.match(source, /nxCfg\[choice\.dataset\.nxChoice\]=choice\.dataset\.nxOption/);
  assert.ok(hasCss('.nx-c-options button[aria-pressed=true]'));
});

test('Buttons and features settings provide per-group ordering beside visibility eyes', () => {
  assert.match(visibility, /ORDER_KEY='shelf\.ui\.vis\.order'/);
  assert.match(visibility, /data-vis-mv=/);
  assert.match(visibility, /aria-label="Move .* up"/);
  assert.match(visibility, /aria-label="Move .* down"/);
  assert.match(visibility, /Eye icons show or hide items/);
  assert.ok(hasCss('.vis .vis-actions'));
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
  assert.ok(hasCss('#page .props{display:grid;grid-template-columns:repeat(2'));
});

test('every displayed slider has a live CSS property binding', () => {
  const bindings = {width:'--nx-content-width',card:'--nx-card-min',gap:'--nx-card-gap',rowGap:'--nx-row-gap',pageGap:'--nx-page-gap',radius:'--nx-radius',font:'--nx-font-scale',titleScale:'--nx-title-scale',titleWeight:'--nx-title-weight',titleSpacing:'--nx-title-spacing',titleLineHeight:'--nx-title-line-height',coverZoom:'--nx-cover-zoom',coverBrightness:'--nx-cover-brightness',coverSaturation:'--nx-cover-saturation',coverContrast:'--nx-cover-contrast',coverPosition:'--nx-cover-position',border:'--nx-border-opacity',shadow:'--nx-shadow-strength',hoverLift:'--nx-hover-lift',navScale:'--nx-nav-font'};
  for (const [key, variable] of Object.entries(bindings)) {
    const applied = key === 'navScale'
      ? source.includes("['--nx-nav-font',(13*nxCfg.navScale/100)+'px']")
      : source.includes("['"+variable+"',nxCfg."+key);
    assert.ok(applied, key+' must be applied');
    assert.ok(hasCss('var('+variable), variable+' must affect the interface');
  }
});


test('Workspace header and Reset control mirror Settings layout and accents', () => {
  assert.ok(source.includes('<h3 id="nx_c_title">Workspace<small>Customise your Library and Title Page</small></h3>'));
  assert.ok(source.includes('<button type="button" data-nx-reset>Reset</button>'));
  assert.equal(source.includes('data-nx-close>Done</button>'), false);
  assert.ok(hasCss('#nx_customizer>.nx-c-head'));
  assert.equal(hasCss('.nx-c-foot'), false);
  assert.ok(hasCss('color-mix(in srgb,var(--acc)'));
  assert.ok(hasCss('backdrop-filter:blur(26px) saturate(145%)!important;'));
});


test('landscape cover cards use the full card surface for artwork without title or metadata text', () => {
  assert.ok(hasCss('html[data-nx-cover-ratio="landscape"] #list:not(.rows) article{'));
  assert.ok(hasCss("aspect-ratio:4/3!important;"));
  assert.ok(hasCss('html[data-nx-cover-ratio=\"landscape\"] #list:not(.rows) article>.cv{'));
  assert.ok(hasCss('html[data-nx-cover-ratio=\"landscape\"] #list:not(.rows) article>.cv img{'));
  assert.ok(hasCss('html[data-nx-cover-ratio=\"landscape\"] #list:not(.rows) article>.meta'));
  assert.ok(hasCss('html[data-nx-cover-ratio=\"landscape\"] #list:not(.rows) article>h2'));
  assert.ok(hasCss('#list:not(.rows) article>.cv'));
  assert.ok(hasCss('#list:not(.rows) article>h2'));
  assert.ok(hasCss('#list:not(.rows) article>.meta'));
  assert.equal(hasCss('html[data-nx-cover-ratio=\"landscape\"] #list article{'), false);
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
    'background:transparent!important;', 'color-mix(in srgb,var(--surf) 54%,transparent)',
    'backdrop-filter:blur(26px) saturate(145%)',
    '#nx_customizer.is-minimized', 'cursor:grab', 'touch-action:none'
  ]) assert.ok(hasCss(token), 'missing Workspace window styling: '+token);
  for (const token of ["data-nx-minimize", "nx_customizer", "if (d.tagName === 'DIALOG')", "z.className = 'wmx-rz'"])
    assert.ok((source+windowManager).includes(token), 'missing Workspace window interaction: '+token);
  assert.ok(compactWindowCss.includes('.wmx-rz{'));
});


test('Reviewed-at chapter strip is content-sized in its owning title-header stylesheet', () => {
  const titleCss = fs.readFileSync(path.join(root, 'css/05-dialogs-anilist-auth.css'), 'utf8');
  const fixesCss = fs.readFileSync(path.join(root, 'css/11-ui-fixes.css'), 'utf8');
  const rule = titleCss.slice(titleCss.indexOf('/* Reviewed-at chapter strip'));

  assert.match(rule, /\.rvch\s+\.rvl\s*\{[^}]*flex-wrap:\s*wrap/);
  const base = titleCss.slice(titleCss.indexOf('.rvch {'), titleCss.indexOf('.rvch b {'));
  const list = titleCss.slice(titleCss.indexOf('.rvl {'), titleCss.indexOf('.rvl span {'));
  assert.match(base, /height:\s*auto;/);
  assert.match(base, /max-height:\s*112px;/);
  assert.match(list, /flex:\s*0 1 auto;/);
  assert.match(list, /max-height:\s*82px;/);
  const responsive = fixesCss.slice(fixesCss.indexOf('/* ---- title_header_responsive_v2 ---- */'), fixesCss.indexOf('/* ---- title_properties_mobile_v1 ---- */'));
  assert.equal(responsive.includes('.rvch'), false, 'reviewed-at sizing has one authoritative owner');
});


test('Library customisation leaves row-view grid columns to the base row layout', () => {
  assert.ok(hasCss('#list:not(.rows){grid-template-columns:var(--nx-grid-template,repeat(auto-fill,minmax(var(--nx-card-min,160px),1fr)))!important;'));
  assert.ok(hasCss('@media(max-width:620px){#list:not(.rows)'));
  assert.ok(hasCss('#list.rows{row-gap:var(--nx-row-gap,24px)!important;}'));
  assert.doesNotMatch(css, /#list\s*\{\s*grid-template-columns/);
  assert.equal((css.match(/:root\s*\{/g)||[]).length, 1, 'Workspace design tokens have one root block');
  assert.equal((css.match(/#list \.cv img\s*\{/g)||[]).length, 3, 'one base image rule plus cover-fit variants');
});


test('Workspace exposes bounded Library columns and persists the selected layout', () => {
  assert.match(source, /columns:'auto'/);
  assert.match(source, /data-nx-choice=/);
  for (const value of ['auto','2','3','4','5','6']) assert.ok(source.includes("['"+value+"'"), 'missing column option '+value);
  assert.match(source, /r\.dataset\.nxColumns=nxCfg\.columns/);
  for (const value of ['2','3','4','5','6']) assert.ok(hasCss('html[data-nx-columns="'+value+'"] #list:not(.rows)'), 'missing CSS grid column rule '+value);
});

test('Workspace provides a safe theme accent override and button appearance controls', () => {
  assert.match(source, /data-nx-accent/);
  assert.match(source, /data-nx-accent-clear/);
  assert.match(source, /buttonShape:\['square','rounded','pill'\]/);
  assert.match(source, /buttonSize:\['compact','comfortable','large'\]/);
  assert.match(source, /buttonStyle:\['subtle','balanced','solid'\]/);
  assert.match(source, /r\.style\.setProperty\('--acc',nxCfg\.accent,'important'\)/);
  assert.match(source, /r\.style\.setProperty\('--nx-accent',nxCfg\.accent\)/);
  assert.match(source, /r\.style\.removeProperty\('--nx-accent'\)/);
});

test('Data Insights controls only change visual density and card columns', () => {
  assert.match(source, /insightColumns:'auto'/);
  assert.match(source, /insightDensity:\['compact','comfortable','spacious'\]/);
  assert.match(source, /body\.dataset\.nxInsightColumns=nxCfg\.insightColumns/);
  assert.match(source, /body\.dataset\.nxInsightDensity=nxCfg\.insightDensity/);
  assert.match(css, /body\[data-nx-insight-density="comfortable"\] \.vw \.vg/);
  assert.match(css, /body\[data-nx-insight-density="spacious"\] \.vw \.jd/);
  assert.match(css, /--nx-insight-columns/);
});


test('Library cover defaults restore the pre-Workspace appearance and migrate untouched old defaults', () => {
  assert.match(source, /radius:4/);
  assert.match(source, /border:100,shadow:0/);
  assert.match(source, /coverFit:'cover',coverRatio:'portrait'/);
  assert.match(source, /portrait:'2\\/3'/);
  assert.match(source, /NX_COVER_DEFAULT_VERSION=1/);
  assert.match(source, /v\\.coverRatio==='hybrid'\\)v\\.coverRatio='portrait'/);
  assert.match(source, /Number\\(v\\.radius\\)===8\\)v\\.radius=4/);
  assert.match(source, /Number\\(v\\.border\\)===35\\)v\\.border=100/);
  assert.match(source, /Number\\(v\\.shadow\\)===55\\)v\\.shadow=0/);
  assert.ok(hasCss('aspect-ratio:var(--nx-cover-ratio,2/3)!important;'));
  assert.ok(hasCss('border-radius:var(--nx-radius,4px)!important;'));
  assert.ok(hasCss('--nx-border-opacity,100%'));
  assert.ok(hasCss('--nx-shadow-strength,0%'));
});
