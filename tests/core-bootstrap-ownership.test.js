'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');

test('the application entry point delegates storage and offline bootstrap to the core module', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const core = fs.readFileSync(path.join(root, 'js', '01-core.js'), 'utf8');
  const storage = fs.readFileSync(path.join(root, 'js', '02-storage-sync.js'), 'utf8');
  const covers = fs.readFileSync(path.join(root, 'js', '03-library-render.js'), 'utf8');
  const domain = fs.readFileSync(path.join(root, 'js', '04-import-export.js'), 'utf8');
  const editForm = fs.readFileSync(path.join(root, 'js', '09-edit-form.js'), 'utf8');
  const importExport = domain;
  const inlineScripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]);

  assert.equal(inlineScripts.length, 1, 'the entry point keeps its small global error-reporting fallback');
  assert.match(inlineScripts[0], /unhandledrejection/, 'runtime errors remain visible even if the core module fails');
  assert.doesNotMatch(inlineScripts[0], /indexedDB\.open|window\.claude|serviceWorker\.register/,
    'application storage and offline services do not live in inline HTML');

  assert.match(core, /indexedDB\.open\('manhwa-shelf'/, 'the core module owns IndexedDB initialisation');
  assert.match(core, /const run=async/, 'the core module owns the shared IndexedDB transaction helper');
  assert.ok(core.includes('(() => {\n/* Local-first storage and offline app bootstrap.'), 'storage internals are encapsulated inside the core module');
  assert.ok(core.indexOf('})();', core.indexOf('/* Local-first storage and offline app bootstrap.')) < core.indexOf('const SEED=[]'),
    'only the public ShelfStorage API escapes the bootstrap scope');
  assert.match(core, /window\.ShelfStorage=/, 'the explicit local storage API is available to feature modules');
  assert.doesNotMatch(core, /\bcanSave\b|\bediting\b/, 'the core bootstrap does not own feature lifecycle state');
  assert.match(core, /window\.ShelfLibraryState=Object\.freeze\(\{/, 'the core module exposes the library-state owner');
  assert.match(core, /const libraryState=\{items:Object\.freeze\(SEED\.slice\(\)\)\};/, 'the library collection is held inside the state owner as a frozen snapshot');
  assert.match(core, /replace\(items\)\{\s*if\(!Array\.isArray\(items\)\)/, 'library replacement rejects non-array values');
  assert.doesNotMatch(core, /Object\.defineProperty\(window,'list'/, 'the legacy global collection bridge has been removed');
  assert.ok(importExport.includes('window.ShelfLibraryState.replace(imp.items)'), 'backup import replaces the library through its state owner');
  assert.ok(importExport.includes("window.ShelfLibraryState.replace(window.ShelfLibraryState.items.filter(m => !m.title.startsWith('Demo · ')))"), 'demo cleanup replaces the library through its state owner');
  assert.match(storage, /let ready=false,canSave=true,/, 'storage orchestration owns the local-save safety gate');
  assert.match(editForm, /const editorState=\{index:null\};/, 'the edit-form module privately owns its active title index');
  assert.match(editForm, /window\.ShelfEditorState=Object\.freeze\(\{/, 'the edit form exposes a narrow editor-state service');
  assert.match(editForm, /get index\(\)\{return editorState\.index\}/, 'editor index reads are mediated by the service');
  assert.match(editForm, /set index\(value\)/, 'editor index writes are mediated by the service');
  for (const [file, source] of [['03-library-render.js', covers], ['08-anilist-backup-reminder.js', fs.readFileSync(path.join(root, 'js', '08-anilist-backup-reminder.js'), 'utf8')], ['09-edit-form.js', editForm]]) {
    assert.doesNotMatch(source, /\bediting\b/, file + ' no longer depends on the shared editing binding');
    if (file !== '09-edit-form.js') assert.ok(source.includes('window.ShelfEditorState.index'), file + ' consumes the editor-state service');
  }
  assert.doesNotMatch(storage, /\bediting\b/, 'storage does not own title-editor state');

  const libraryStateStart = core.indexOf('const libraryState={items:Object.freeze(SEED.slice())};');
  const libraryStateEnd = core.indexOf('const esc=', libraryStateStart);
  assert.ok(libraryStateStart >= 0 && libraryStateEnd > libraryStateStart, 'the library state service has a bounded bootstrap section');
  const libraryContext = vm.createContext({});
  libraryContext.window = libraryContext;
  vm.runInContext('const SEED=[];\n' + core.slice(libraryStateStart, libraryStateEnd), libraryContext);
  vm.runInContext("window.ShelfLibraryState.replace([{title:'Example'}])", libraryContext);
  assert.equal(libraryContext.ShelfLibraryState.items[0].title, 'Example', 'the library-state owner exposes its current collection snapshot');
  assert.equal(vm.runInContext('Object.isFrozen(window.ShelfLibraryState.items)', libraryContext), true, 'the library collection cannot be mutated outside its owner');
  assert.equal(vm.runInContext('typeof window.list', libraryContext), 'undefined', 'the legacy global collection name is no longer published');
  const beforeInsert = libraryContext.ShelfLibraryState.items;
  vm.runInContext("window.ShelfLibraryState.insert({title:'Second'})", libraryContext);
  assert.notEqual(libraryContext.ShelfLibraryState.items, beforeInsert, 'each library mutation publishes a new immutable collection snapshot');
  assert.throws(() => vm.runInContext('window.ShelfLibraryState.replace({})', libraryContext), /The library must be an array/,
    'the library service rejects malformed replacements at runtime');
  vm.runInContext("window.ShelfLibraryState.insert({title:'Second'}); window.ShelfLibraryState.update(0,{title:'Updated'});", libraryContext);
  assert.equal(libraryContext.ShelfLibraryState.items[0].title, 'Updated', 'the library service owns indexed title updates');
  vm.runInContext("window.ShelfLibraryState.removeMany([0,1,2]);", libraryContext);
  assert.equal(libraryContext.ShelfLibraryState.items.length, 0, 'the library service removes multiple indexes safely');
  assert.throws(() => vm.runInContext("window.ShelfLibraryState.insert(null)", libraryContext), /A library title must be an object/,
    'the library service rejects invalid inserted titles');
  assert.throws(() => vm.runInContext("window.ShelfLibraryState.removeAt(0)", libraryContext), /library removal index is invalid/,
    'the library service rejects invalid removal indexes');
  const storageSource = fs.readFileSync(path.join(root, 'js', '02-storage-sync.js'), 'utf8');
  assert.ok(storageSource.includes('window.ShelfLibraryState.replace(parseLocalLibrary(s))'), 'local recovery restores library data through its owner');
  assert.ok(storageSource.includes('window.ShelfLibraryState.replace(sn.data().items.map'), 'remote snapshots replace library data through its owner');
  assert.ok(core.includes('window.ShelfLibraryState.replace(next)'), 'manual reordering publishes a new collection through its owner');
  assert.ok(covers.includes("window.ShelfLibraryState.update(i,{...window.ShelfLibraryState.items[i],bm:on? 1:''})"), 'bulk bookmark updates use the library-state owner');
  for (const file of ['02-storage-sync.js','04-import-export.js','05-reviews-insights.js','08-anilist-backup-reminder.js','09-edit-form.js','11-announce-undo-titlepage.js','12-arena.js','14-studio-trackers.js','15-covers-find-dialog.js','23-notion-editor.js']) {
    const source = fs.readFileSync(path.join(root, 'js', file), 'utf8');
    assert.doesNotMatch(source, /\blist\s*(?:\[[^\]]*\]|\.(?:length|map|filter|some|find|indexOf|reduce|forEach|slice)\b)|(?:JSON\.stringify|annualTitleMetrics)\(\s*list\b/,
      file + ' reads the library through ShelfLibraryState instead of the legacy global');
  }
  const renderer = covers;
  assert.doesNotMatch(renderer, /function scopedList\(\) \{ return window\.TRK\? list\.filter/);
  assert.doesNotMatch(renderer, /libraryRows\(list,/);
  assert.doesNotMatch(renderer, /searchNamesSource!==list/);
  assert.doesNotMatch(renderer, /\blist\[(?:i|cur\(\)|window\.ShelfEditorState\.index)\]/);
  assert.doesNotMatch(renderer, /for\(const m of list\)/);
  const settings = fs.readFileSync(path.join(root, 'js', '07-settings-theme-data.js'), 'utf8');
  assert.doesNotMatch(settings, /list\.forEach\(\(m,i\)|R=list\.map\(\(m,i\)|rd_=list\.reduce|list\.some\(m=>m\.bm\)|list\.filter\(m=>!c\.t\.includes|list\.find\(x=>x\.title===t\)/);
  assert.doesNotMatch(settings, /\[\[list\.length/);
  const notion = fs.readFileSync(path.join(root, 'js', '23-notion-editor.js'), 'utf8');
  assert.ok(notion.includes('window.ShelfLibraryState.insert(c,i+1)'), 'title duplication inserts through the library-state owner');
  for (const [file, source] of [['02-storage-sync.js', storageSource], ['03-library-render.js', covers], ['04-import-export.js', importExport], ['08-anilist-backup-reminder.js', fs.readFileSync(path.join(root, 'js', '08-anilist-backup-reminder.js'), 'utf8')], ['15-covers-find-dialog.js', fs.readFileSync(path.join(root, 'js', '15-covers-find-dialog.js'), 'utf8')], ['23-notion-editor.js', notion]]) {
    assert.doesNotMatch(source, /\blist\.(?:push|pop|splice|sort|reverse|shift|unshift)\s*\(/, file + ' no longer mutates the shared collection directly');
  }

  const editorContext = vm.createContext({});
  editorContext.window = editorContext;
  const editorServiceEnd = editForm.indexOf('/* Manhwa shelf');
  assert.ok(editorServiceEnd > 0, 'the editor-state service is isolated before form behaviour');
  vm.runInContext(editForm.slice(0, editorServiceEnd), editorContext);
  assert.equal(editorContext.ShelfEditorState.index, null, 'the editor starts with no active title');
  vm.runInContext('window.ShelfEditorState.index=3', editorContext);
  assert.equal(editorContext.ShelfEditorState.index, 3, 'the editor service stores the active title index');
  assert.throws(() => vm.runInContext('window.ShelfEditorState.index=-1', editorContext), /non-negative integer or null/,
    'the editor service rejects invalid title indexes');
  assert.ok(core.includes('library:shelfLibrary'), 'the storage API owns library reads and writes');
  assert.ok(core.includes('covers:shelfCovers'), 'the storage API owns cover reads, listings and safe writes');
  assert.ok(core.includes('writeMissing:entries=>'), 'cover downloads do not overwrite newer local images');
  assert.ok(core.includes("if(stored===undefined)return null"), 'a missing library is distinct from a malformed saved record');
  assert.ok(core.includes("!Array.isArray(stored.items)"), 'malformed library records fail closed');
  assert.ok(core.includes("if(!Array.isArray(items))return Promise.reject"), 'library writes accept only title arrays');
  assert.ok(core.includes("typeof x[1]!=='string'"), 'cover writes accept only string image payloads');
  assert.ok(core.includes("new Set(entries.map(x=>x[0])).size!==entries.length"), 'duplicate cover keys are rejected before writing');
  assert.ok(core.includes("STORAGE_COVER_PREFIX+'\\uffff'"), 'cover-key listing uses the full IndexedDB key range');
  assert.match(core, /serviceWorker\.register\('sw\.js'/, 'the core module owns service-worker registration');

  const coreScript = html.indexOf('js/01-core.js');
  assert.ok(domain.includes('window.ShelfDomain=Object.freeze({'), 'title normalisation is exposed through an explicit domain API');
  assert.ok(domain.includes('cleanTitle(o)'), 'the domain API owns title normalisation');
  assert.ok(domain.indexOf('window.ShelfDomain=Object.freeze({') > domain.indexOf('function normalDraft(x)'), 'domain normalisation follows the review normalisers it depends on');
  assert.ok(domain.indexOf('window.ShelfDomain=Object.freeze({') > domain.indexOf('function revs(r)'), 'domain normalisation follows the review parser it depends on');
  assert.ok(storage.includes('window.ShelfDomain.cleanTitle('), 'storage uses the domain API rather than owning a duplicate normaliser');
  assert.doesNotMatch(storage, /function clean\s*\(/, 'the old global clean function is removed');
  assert.ok(storage.includes('window.ShelfRecovery=Object.freeze({'), 'raw recovery data is exposed through a dedicated service');
  assert.ok(storage.includes('window.ShelfSyncState=Object.freeze({'), 'sync status is owned by an explicit state service');
  assert.ok(storage.includes('const syncState={ p: 0,pe: false,al: 0,ae: false };'), 'sync status remains private to storage orchestration');
  assert.doesNotMatch(storage, /const SYNC=/, 'the mutable sync object is no longer a shared global lexical binding');
  for (const file of ['03-library-render.js','08-anilist-backup-reminder.js','15-covers-find-dialog.js']) {
    const source = fs.readFileSync(path.join(root, 'js', file), 'utf8');
    assert.doesNotMatch(source, /\bSYNC\./, file + ' uses the explicit sync state service');
    assert.ok(source.includes('window.ShelfSyncState.'), file + ' accesses sync state through its service');
  }
  assert.ok(importExport.includes('window.ShelfRecovery?.libraryRaw?.()') && importExport.includes('window.ShelfRecovery?.coversRaw?.()'),
    'backup export reads preserved raw data through the recovery service');
  assert.doesNotMatch(storage, /window\.getCorrupt(?:Library|Covers)Raw/, 'legacy raw recovery globals are removed');
  for (const file of ['03-library-render.js','04-import-export.js','08-anilist-backup-reminder.js','15-covers-find-dialog.js','23-notion-editor.js']) {
    const source = fs.readFileSync(path.join(root, 'js', file), 'utf8');
    assert.ok(source.includes('window.ShelfDomain.cleanTitle('), file + ' uses the explicit title normalisation API');
    assert.doesNotMatch(source, /\bclean\s*\(/, file + ' does not depend on a global clean function');
  }

  const storageScript = html.indexOf('js/02-storage-sync.js');
  const renderScript = html.indexOf('js/03-library-render.js');
  const domainScript = html.indexOf('js/04-import-export.js');
  assert.ok(coreScript >= 0 && storageScript > coreScript,
    'the storage bootstrap loads before modules that consume it');
  assert.ok(renderScript > storageScript && domainScript > renderScript,
    'the domain normaliser loads after the score and note helpers it depends on');
  const aniListScript = html.indexOf('js/08-anilist-backup-reminder.js');
  const editFormScript = html.indexOf('js/09-edit-form.js');
  assert.ok(editFormScript > aniListScript, 'the edit-state service loads before AniList event callbacks can run');
  assert.ok(storage.includes('window.ShelfCovers=Object.freeze({'), 'storage owns the shared cover service');
  assert.equal(covers.includes('window.ShelfCovers=Object.freeze('), false, 'the Library renderer does not own cover persistence');
  for (const method of ['put:','putBatch:','thumbnail:','source:','get:','keys:','remove:','restore:']) {
    assert.ok(storage.includes(method), 'cover service exposes ' + method);
  }
  assert.ok(storage.includes('const coverSource=') && storage.includes('const removeCoverEntries='),
    'cover reads and reversible removal live with storage-owned cover state');
  assert.ok(storage.includes('async function putCoverLocal(') && storage.includes('async function putCoversLocal('),
    'storage owns the cover write implementations');
  assert.doesNotMatch(storage, /function (?:putCover|putCovers|thumb)\s*\(/,
    'cover implementation functions are no longer globals');
  assert.ok(fs.readFileSync(path.join(root, 'js', '06-showcase.js'), 'utf8').includes('window.ShelfCovers.remove(gone)'), 'showcase cover deletion uses the cover service');
  assert.ok(fs.readFileSync(path.join(root, 'js', '06-showcase.js'), 'utf8').includes('window.ShelfCovers.restore(removed)'), 'showcase rollback uses the cover service');
  assert.ok(fs.readFileSync(path.join(root, 'js', '06-showcase.js'), 'utf8').includes('window.ShelfCovers.get(m.id)'), 'showcase cover comparisons read through the cover service');
  assert.ok(fs.readFileSync(path.join(root, 'js', '08-anilist-backup-reminder.js'), 'utf8').includes('window.ShelfCovers.keys().filter'), 'AniList undo enumerates covers through the cover service');
  for (const file of ['02-storage-sync.js','03-library-render.js','04-import-export.js','05-reviews-insights.js','06-showcase.js','07-settings-theme-data.js','08-anilist-backup-reminder.js','12-arena.js','15-covers-find-dialog.js']) {
    const source = fs.readFileSync(path.join(root, 'js', file), 'utf8');
    assert.ok(source.includes('window.ShelfCovers.'), file + ' uses the shared cover service');
    assert.doesNotMatch(source, /\b(?:putCover|putCovers|thumb|src)\s*\(/, file + ' does not depend on legacy cover globals');
  }
});
