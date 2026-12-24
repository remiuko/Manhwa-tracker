'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'js/03-library-render.js'), 'utf8');

test('Trends and Profile renderers live with the Data page rather than the Showcase module', () => {
  const showcase = fs.readFileSync(path.join(root, 'js/06-showcase.js'), 'utf8');
  const data = fs.readFileSync(path.join(root, 'js/07-settings-theme-data.js'), 'utf8');
  assert.doesNotMatch(showcase, /function renderTrends|function renderProfile|const MN=/);
  assert.match(data, /function renderTrends\(\)/);
  assert.match(data, /function renderProfile\(\)/);
  assert.match(data, /window\.ShelfSettingsPages=Object\.freeze\(\{renderTrends,renderProfile\}\)/);
  assert.doesNotMatch(data, /window\.renderTrends=|window\.renderProfile=/);
  assert.match(source, /window\.ShelfSettingsPages\?\.\[rt\[1\]==='trends'\? 'renderTrends':'renderProfile'\]\?\.\(\)/);
  assert.match(showcase, /window\.ICN=ICN/);
  assert.match(showcase, /window\.renderShowcase=renderShowcase/);
  assert.match(data, /const ICN=window\.ICN/);
  assert.match(data, /const MN=\['Jan','Feb','Mar'/);
  assert.match(data, /\$\('#trends'\)\.onclick=/);
  assert.match(data, /renderTrends\(\)/);
});

test('filter, search, sort and view redraws skip unchanged insight aggregates', () => {
  assert.match(source, /function draw\(refreshInsights=true\)/);
  assert.match(source, /if\(refreshInsights\) insights\(\)/);
  assert.match(source, /if\(refreshInsights\) \{[\s\S]*const all=FL\.map\(x => x\.a\)/);
  assert.match(source, /if\(refreshInsights\) \{[\s\S]*\$\('#stats'\)\.innerHTML=/);
  assert.match(source, /genres: cachedGenres\(m\)/);
  assert.match(source, /FL\.flatMap\(x => x\.genres\)/);
  assert.match(source, /x\.genres\.includes\(g\)/);
  assert.match(source, /if\(refreshInsights\|\|searchNamesSource!==window.ShelfLibraryState.items\)/);
  assert.match(source, /fuzzy\(q,\(\) => searchNames\)/);
  assert.match(source, /\['q','min','nc','fg'\]\.forEach\(id => \$\('#'\+id\)\.oninput=\(\) => draw\(false\)\)/);
  assert.match(source, /tab=e\.target\.value;\s*draw\(false\)/);
  assert.match(source, /onlyNew=!onlyNew;\s*draw\(false\)/);
  assert.match(source, /rated=!rated;\s*draw\(false\)/);
  assert.match(source, /so=b\.dataset\.s;\s*draw\(false\)/);
  assert.match(source, /view=b\.dataset\.v;[\s\S]{0,180}draw\(false\)/);
});

test('data-changing redraws retain the full insights refresh by default', () => {
  assert.match(source, /function draw\(refreshInsights=true\)/);
  assert.match(source, /window\.ShelfLibraryState\.update\(window\.ShelfEditorState\.index,m\);\s*save\(\)/);
  assert.match(source, /addEventListener\('hashchange',\(\)=>\{window\.ShelfNavigation\.dispatchPageRoutes\(location\.hash\);draw\(\)\}\)/);
});

test('genre parsing is reused until the title genre text changes', () => {
  const match = source.match(/const genreCache=new WeakMap\(\);\s*function cachedGenres\(m\)\s*\{[\s\S]*?\n\}/);
  assert.ok(match, 'genre cache helper is present');
  let parses = 0;
  const context = { GS(m) { parses++; return String(m.genre||'').split(',').map(x => x.trim()).filter(Boolean) } };
  require('node:vm').runInNewContext(match[0]+'\nglobalThis.cachedGenres=cachedGenres;', context);
  const title = { genre: 'Action, Fantasy' };
  assert.deepEqual(Array.from(context.cachedGenres(title)), ['Action','Fantasy']);
  assert.deepEqual(Array.from(context.cachedGenres(title)), ['Action','Fantasy']);
  assert.equal(parses, 1);
  title.genre = 'Romance';
  assert.deepEqual(Array.from(context.cachedGenres(title)), ['Romance']);
  assert.equal(parses, 2);
  assert.match(source, /genres: cachedGenres\(m\)/);
});

test('title and review averages are cached and invalidate when scores change', () => {
  const match = source.match(/const averageCache=new WeakMap\(\);\s*function cachedAverage\(m\)\s*\{[\s\S]*?\n\}/);
  assert.ok(match, 'average cache helper is present');
  let calculations = 0;
  const categories = ['characters','art','story','world'];
  const context = {
    CATS: categories,
    avg(m) {
      calculations++;
      const values = categories.map(k => m[k]).filter(v => v!==''&&v!=null).map(Number).filter(Number.isFinite);
      return values.length ? values.reduce((a,b) => a+b,0)/values.length : null;
    }
  };
  require('node:vm').runInNewContext(match[0]+'\nglobalThis.cachedAverage=cachedAverage;', context);
  const title = { characters: 8, art: 7, story: '', world: 9 };
  assert.equal(context.cachedAverage(title), 8);
  assert.equal(context.cachedAverage(title), 8);
  assert.equal(calculations, 1);
  title.story = 8;
  assert.equal(context.cachedAverage(title), 8);
  assert.equal(calculations, 2);
  assert.match(source, /a: cachedAverage\(m\)/);
  assert.match(source, /v: cachedAverage\(x\)/);
});

test('presentation-only redraws keep Library rendering independent from Showcase refreshes', () => {
  assert.match(source, /page\(refreshInsights\);/);
  assert.match(source, /function page\(\)/);
  const start = source.indexOf('function page() {');
  const end = source.indexOf('\nfunction split(', start);
  assert.ok(start >= 0 && end > start, 'Library page renderer is present');
  const pageRenderer = source.slice(start, end);
  assert.doesNotMatch(pageRenderer, /renderShowcase|refreshShowcase/);
  assert.match(source, /function draw\(refreshInsights=true\)/);
});

test('Insights and review journeys reuse cached averages', () => {
  assert.match(source, /sc=list\.map\(cachedAverage\)/);
  assert.match(source, /const o=P\.map\(cachedAverage\)/);
  assert.match(source, /best=list\.map\(\(m,i\) => \(\{ m,a: cachedAverage\(m\) \}\)\)/);
});


test('match-showcase sky remains pinned and is not paused by page scrolling', () => {
  const css = fs.readFileSync(path.join(root, 'css/11-ui-fixes.css'), 'utf8');
  assert.match(css, /html\.pgm\s+#pgbg\s*\{[\s\S]*?inset:\s*0!important/);
  assert.match(css, /html\.pgm\s+#pgbg\[data-gl\]\[data-t="5"\]\s*\{[\s\S]*?animation:none!important[\s\S]*?background-position:50% 50%!important/);
  assert.match(css, /html\.is-scrolling #pgbg:not\(\[data-t="5"\]\)/);
});

test('library cover quick actions no longer show a +1 chapter button', () => {
  const editor = fs.readFileSync(path.join(root, 'js/23-notion-editor.js'), 'utf8');
  assert.match(editor, /q\.innerHTML = '<button type="button" data-k="more"/);
  assert.doesNotMatch(editor, /data-k="plus"/);
  assert.doesNotMatch(editor, /Add a chapter/);
});

test('Profile and Data left navigation rails render without enclosing tiles', () => {
  const css = fs.readFileSync(path.join(root, 'css/11-ui-fixes.css'), 'utf8');
  assert.match(css, /#me\s+aside\.snav,\s*#dp_nav\.snav\s*\{[\s\S]*?background:\s*transparent!important[\s\S]*?border:\s*0!important[\s\S]*?box-shadow:\s*none!important/);
  assert.match(css, /#me\s+aside\.snav\s+button\.mi,\s*#dp_nav\.snav\s+button\.mi\s*\{[\s\S]*?background:\s*transparent!important[\s\S]*?border:\s*0!important/);
});


test('title-page release and reading statuses are informational pills', () => {
  const journey = fs.readFileSync(path.join(root, 'js/05-reviews-insights.js'), 'utf8');
  assert.match(journey, /class="rj-pill" data-release=/);
  assert.match(journey, /class="rj-status-pill" data-reading-status=/);
  assert.doesNotMatch(journey, /<select class="jsel" data-f="status"/);
  assert.match(journey, /aria-label="Reading status:/);
  assert.match(journey, /aria-label="Release status:/);
  const css = fs.readFileSync(path.join(root, 'css/03-arena-visibility-titlepage.css'), 'utf8');
  assert.match(css, /#page\s+\.rj-status-pill\s*\{/);
  assert.match(css, /data-reading-status="completed"/);
});

test('Settings text receives a solid contrast surface over matched showcase skies', () => {
  const css = fs.readFileSync(path.join(root, 'css/11-ui-fixes.css'), 'utf8');
  assert.match(css, /html\.pgm #um_dlg\[open\][\s\S]*?background:rgba\(12,16,23,\.97\)!important/);
  assert.match(css, /html\.pgm #um_dlg :is\(h3,\.opt h4,\.um-row b,\.um-sec b,\.um-body>p\)[\s\S]*?color:#f8fafc!important/);
});


test('live Sky redraws immediately after a canvas resize, including during scroll', () => {
  const fx = fs.readFileSync(path.join(root, 'js/20-fx-controls.js'), 'utf8');
  const fit = fx.match(/function fit\(\)\s*\{[\s\S]*?\n  \}/);
  assert.ok(fit, 'live effect canvas sizing function exists');
  assert.match(fit[0], /cv\.width=cw;\s*cv\.height=ch;\s*gl\.viewport\(0,0,cw,ch\);\s*if\(U&&cs\) draw\(cur\(\)\)/);
  assert.match(fx, /root\.classList\.contains\('is-scrolling'\)/);
});

test('live Sky keeps its static CSS background as a fallback beneath WebGL', () => {
  const css = fs.readFileSync(path.join(root, 'css/08-fx-layout-polish.css'), 'utf8');
  assert.match(css, /\.sctb\[data-live\]\s*\{\s*isolation:\s*isolate/);
  assert.doesNotMatch(css, /data-live[^{}]*\{[^}]*background-image\s*:\s*none/i);
  assert.doesNotMatch(css, /\.sctb\[data-live\]\{[^}]*background-image\s*:\s*none/i);
});


test('matched Showcase background uses a stable large viewport height on mobile Safari', () => {
  const css = fs.readFileSync(path.join(root, 'css/11-ui-fixes.css'), 'utf8');
  const rule = css.match(/html\.pgm\s+#pgbg\s*\{[\s\S]*?\n\}/);
  assert.ok(rule, 'matched Showcase background rule exists');
  assert.match(rule[0], /bottom:auto!important/);
  assert.match(rule[0], /height:\s*100vh!important;\s*height:\s*100lvh!important/);
  assert.match(rule[0], /min-height:100lvh!important/);
});


test('Library navigation and search controls are owned by the library renderer, not Showcase', () => {
  const showcase = fs.readFileSync(path.join(root, 'js/06-showcase.js'), 'utf8');
  assert.match(source, /Search also needs to refresh the library when no title\/page hash is active\./);
  assert.match(source, /q\.addEventListener\('input'/);
  assert.match(source, /\$\('#nav'\)\.addEventListener\('click'/);
  assert.match(source, /\$\('#nav \.wm'\)\.addEventListener\('click'/);
  assert.doesNotMatch(showcase, /Search also needs to refresh the library|\$\('#nav'\)\.addEventListener|q\.addEventListener\('input'/);
});

test('external page routes use explicit ownership rather than wrapping the library page function', () => {
  const data = fs.readFileSync(path.join(root, 'js/07-settings-theme-data.js'), 'utf8');
  assert.ok(source.includes('window.ShelfNavigation=Object.freeze({'));
  assert.ok(source.includes('registerPageRoute(id,matches,render,prepare)'));
  assert.ok(source.includes('ownsPageRoute(location.hash)'));
  assert.ok(data.includes("registerPageRoute('profile-data'"));
  assert.match(source, /dispatchPageRoutes\(location\.hash\);draw\(\)/);
  assert.match(data, /registerPageRoute\('profile-data',[\s\S]*?,show,prepareNavigation\)/);
  assert.doesNotMatch(data, /draw\(\);show\(\)/);
  assert.ok(data.includes("$('#lib').hidden=$('#page').hidden=true"));
  assert.doesNotMatch(data, /const orig=page;page=function/);
});

test('Showcase publishes palette and template changes without cross-module function wrapping', () => {
  const showcase = fs.readFileSync(path.join(root, 'js/06-showcase.js'), 'utf8');
  const matching = fs.readFileSync(path.join(root, 'js/17-match-showcase.js'), 'utf8');
  const glass = fs.readFileSync(path.join(root, 'js/19-glass-header.js'), 'utf8');
  const effects = fs.readFileSync(path.join(root, 'js/20-fx-controls.js'), 'utf8');
  assert.match(showcase, /function notifyShowcaseChange\(\)/);
  assert.match(showcase, /new CustomEvent\('shelf:showcasechange'/);
  assert.match(showcase, /rgSync\(\);\s*notifyShowcaseChange\(\)/);
  assert.match(showcase, /setAttribute\('aria-pressed',[\s\S]*?notifyShowcaseChange\(\)/);
  for (const consumer of [matching, glass, effects]) {
    assert.match(consumer, /addEventListener\('shelf:showcasechange'/);
    assert.doesNotMatch(consumer, /scApply\s*=\s*function|scSetTpl\s*=\s*function/);
  }
});


test('Showcase reads cover data through ShelfCovers instead of the shared covers map', () => {
  const showcase = fs.readFileSync(path.join(root, 'js/06-showcase.js'), 'utf8');
  assert.equal(showcase.includes('covers.'), false);
  assert.equal(showcase.includes('covers['), false);
  assert.ok(showcase.includes("window.ShelfCovers.get('showcase')"));
  assert.ok(showcase.includes("window.ShelfCovers.get(x.id+'t')"));
});

test('baked and live sky coordinate through an explicit lifecycle API', () => {
  const baked = fs.readFileSync(path.join(root, 'js/18-webgl-sky.js'), 'utf8');
  const effects = fs.readFileSync(path.join(root, 'js/20-fx-controls.js'), 'utf8');
  assert.match(baked, /function setEnabled\(value\)/);
  assert.match(baked, /return \{ sync,bake,setEnabled \}/);
  assert.match(baked, /addEventListener\('shelf:showcasechange',GLSKY\.sync\)/);
  assert.doesNotMatch(baked, /scApply\s*=\s*function|scSetTpl\s*=\s*function/);
  assert.match(effects, /GLSKY\.setEnabled\(false\)/);
  assert.match(effects, /GLSKY\.setEnabled\(true\)/);
  assert.doesNotMatch(effects, /GLSKY\.sync\s*=\s*function|origSync/);
});

test('theme and effects consumers use the shared settings service', () => {
  const settings = fs.readFileSync(path.join(root, 'js/07-settings-theme-data.js'), 'utf8');
  const matching = fs.readFileSync(path.join(root, 'js/17-match-showcase.js'), 'utf8');
  const effects = fs.readFileSync(path.join(root, 'js/20-fx-controls.js'), 'utf8');
  assert.match(settings, /window\.ShelfSettings=Object\.freeze\(\{get,set:put\}\)/);
  assert.match(settings, /shelf:settingchange/);
  assert.doesNotMatch(settings, /PGM\.sync\(\)|FX\.sync\(\)/);
  assert.match(matching, /window\.ShelfSettings\.get\('match'/);
  assert.doesNotMatch(matching, /localStorage\.getItem\('shelf\.ui\.match'/);
  assert.match(matching, /addEventListener\('shelf:settingchange'/);
  assert.match(effects, /window\.ShelfSettings\.get\('anim'/);
  assert.match(effects, /window\.ShelfSettings\.set\('anim'/);
  assert.doesNotMatch(effects, /localStorage\.(getItem|setItem)\('shelf\.ui\.anim'/);
});

test('navigation route registry dispatches route lifecycle hooks for every location change', () => {
  const vm = require('node:vm');
  const start = source.indexOf('const pageRoutes=new Map();');
  const end = source.indexOf('\n});', start) + 4;
  assert.ok(start >= 0 && end > start, 'navigation route registry is defined');
  const context = { window: {}, location: { hash: '#t-4' } };
  vm.runInNewContext(source.slice(start, end), context);
  const nav = context.window.ShelfNavigation;
  const prepared=[],rendered=[];
  nav.registerPageRoute('profile-data', hash => hash.startsWith('#me/') || hash.startsWith('#data/'), hash => rendered.push(hash), hash => prepared.push(hash));
  assert.equal(nav.ownsPageRoute('#me/profile'), true);
  assert.equal(nav.ownsPageRoute('#data/insights'), true);
  assert.equal(nav.ownsPageRoute('#t-4'), false);
  assert.equal(nav.dispatchPageRoutes('#me/profile'), true);
  assert.equal(nav.dispatchPageRoutes('#t-4'), false);
  assert.deepEqual(prepared, ['#me/profile','#t-4']);
  assert.deepEqual(rendered, ['#me/profile','#t-4']);
  assert.throws(() => nav.registerPageRoute('profile-data', () => true, () => {}), /already registered/);
  const dispose = nav.registerPageRoute('temporary', hash => hash === '#temporary', () => {});
  assert.equal(nav.ownsPageRoute('#temporary'), true);
  dispose();
  assert.equal(nav.ownsPageRoute('#temporary'), false);
});


test('Arena duel and undo refresh only Arena rankings, not the whole Library', () => {
  const library = fs.readFileSync(path.join(root, 'js/03-library-render.js'), 'utf8');
  const arena = fs.readFileSync(path.join(root, 'js/12-arena.js'), 'utf8');
  assert.match(library, /window\.dispatchEvent\(new CustomEvent\('shelf:libraryrendered'\)\)/);
  assert.match(arena, /window\.addEventListener\('shelf:libraryrendered',topPanel\)/);
  assert.equal((arena.match(/render\(\);topPanel\(\)/g) || []).length, 2,
    "duel and undo update Arena's own rankings panel directly");
  assert.doesNotMatch(arena, /ShelfLibraryView|window\.draw|draw=function\(/);
  assert.doesNotMatch(arena, /render\(\);\s*draw\(/);
});


test('Showcase consumers use a narrow public API instead of private carousel and palette bindings', () => {
  const showcase = fs.readFileSync(path.join(root, 'js/06-showcase.js'), 'utf8');
  const glass = fs.readFileSync(path.join(root, 'js/19-glass-header.js'), 'utf8');
  assert.ok(showcase.includes('window.ShelfShowcase=Object.freeze({'));
  assert.ok(showcase.includes('navigate: scGo'));
  assert.ok(showcase.includes('getPaletteTokens: () => {'));
  assert.ok(glass.includes('window.ShelfShowcase?.navigate(d)'));
  assert.ok(glass.includes('e=>tint(e.detail?.tokens)'));
  assert.doesNotMatch(glass, /\bscGo\b|\bSCP\b/);
});


test('Showcase consumers use its public palette and template API rather than private state', () => {
  const showcase = fs.readFileSync(path.join(root, 'js/06-showcase.js'), 'utf8');
  const matching = fs.readFileSync(path.join(root, 'js/17-match-showcase.js'), 'utf8');
  const effects = fs.readFileSync(path.join(root, 'js/20-fx-controls.js'), 'utf8');
  assert.match(showcase, /getTemplate: \(\) => SCP\.tpl/);
  assert.match(showcase, /getPaletteTokens: \(\) =>/);
  assert.match(showcase, /mixColors: scMix/);
  assert.match(showcase, /contrastRatio: scCr/);
  for (const consumer of [matching, effects]) {
    assert.doesNotMatch(consumer, /\bSCP\b|\bscTokens\b|\bscMix\s*\(|\bscCr\s*\(/);
    assert.match(consumer, /ShelfShowcase\?\.getPaletteTokens\(\)/);
    assert.match(consumer, /ShelfShowcase\?\.getTemplate\(\)/);
  }
});


test('WebGL sky consumes the public Showcase API instead of private template and palette state', () => {
  const sky = fs.readFileSync(path.join(root, 'js/18-webgl-sky.js'), 'utf8');
  assert.doesNotMatch(sky, /\bSCP\b|\bscTokens\s*\(/);
  assert.match(sky, /ShelfShowcase\?\.getTemplate\(\)/);
  assert.match(sky, /ShelfShowcase\?\.getPaletteTokens\(\)/);
});


test('Select mode and Select all target rendered Library cards', () => {
  assert.ok(source.includes("$('#list').querySelectorAll(':scope > [data-open]')"));
  assert.equal(source.includes("querySelectorAll('#window.ShelfLibraryState.items [data-open]')"), false);
  assert.match(source, /\$\('#sel_b'\)\.onclick=\(\) => \{\s*selOn=!selOn;\s*sel\.clear\(\);\s*onlySel=askDel=false;\s*draw\(\)\s*\}/);
  assert.match(source, /if\(selOn\) \{\s*const k=\+c\.dataset\.open,on=!sel\.has\(k\);\s*on\? sel\.add\(k\):sel\.delete\(k\)/);
});


test('Rankings hides Library filters and provides a Title-page-style Library return control', () => {
  const arena = fs.readFileSync(path.join(root, 'js/12-arena.js'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'css/03-arena-visibility-titlepage.css'), 'utf8');
  assert.match(arena, /const back='<button type="button" class="ar_back" data-rk-back>← Library<\\/button>'/);
  assert.match(arena, /data-rk-back[\\s\\S]*?\\$\\('#sorts \\[data-s="score"\\]'\\)\\?\\.click\\(\\)/);
  assert.match(css, /body\\.ar_rk #tabs,[\\s\\S]*?body\\.ar_rk main>\\.bar \\{\\s*display:none!important/);
  assert.match(css, /#ar_top \\.ar_back \\{[\\s\\S]*?background:none/);
});
