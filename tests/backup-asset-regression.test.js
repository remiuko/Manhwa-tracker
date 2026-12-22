'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const storageSource = fs.readFileSync(path.join(root, 'js/02-storage-sync.js'), 'utf8');
const editorSource = fs.readFileSync(path.join(root, 'js/03-library-render.js'), 'utf8');
const importSource = fs.readFileSync(path.join(root, 'js/04-import-export.js'), 'utf8');
const htmlSource = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function loadPutCover({ initial = {}, storageWrite, cloudWrite } = {}) {
  const covers = { ...initial };
  const saved = [];
  const warnings = [];
  let draws = 0;
  const context = {
    covers,
    covRef: cloudWrite ? { doc: key => ({ set: value => cloudWrite(key, value) }) } : null,
    KEY: 'manhwaShelf.v1',
    localStorage: {
      setItem(key, value) {
        if (storageWrite) return storageWrite(key, value);
        saved.push([key, value]);
      }
    },
    warn: message => warnings.push(message),
    invalidateThumbnails: () => {},
    queueDraw: () => { draws++; }
  };
  const match = storageSource.match(/async function putCover\(k,d\)\s*\{[\s\S]*?\n\}/);
  assert.ok(match, 'putCover implementation is present');
  const failureHelper = storageSource.match(/function storageFailureMessage\\(e,action='save'\\) \\[\\s\\S\\]*?\\n\\}/);\n  assert.ok(failureHelper, 'storage failure message helper is present');\n  vm.runInNewContext(failureHelper[0] + '\\n' + match[0] + '\\nglobalThis.testPutCover=putCover;', context);
  return { putCover: context.testPutCover, covers, saved, warnings, get draws() { return draws; } };
}

test('local cover persistence reports success only after storage completes', async () => {
  const state = loadPutCover();
  assert.equal(await state.putCover('cover-a', 'data:image/png;base64,AA=='), true);
  assert.equal(state.covers['cover-a'], 'data:image/png;base64,AA==');
  assert.equal(state.saved.length, 1);
  assert.equal(state.saved[0][0], 'manhwaShelf.v1.c');
  assert.equal(JSON.parse(state.saved[0][1])['cover-a'], 'data:image/png;base64,AA==');
  assert.equal(state.draws, 1);
  assert.equal(state.warnings.length, 0);
});

test('quota and storage permission failures receive actionable warnings', () => {
  const helper=storageSource.match(/function storageFailureMessage\(e,action='save'\) \{[\s\S]*?\n\}/);
  assert.ok(helper);
  const context={};
  vm.runInNewContext(helper[0],context);
  assert.match(context.storageFailureMessage({name:'QuotaExceededError'}),/storage is full/i);
  assert.match(context.storageFailureMessage({name:'SecurityError'}),/permissions/i);
  assert.match(context.storageFailureMessage(new Error(),'import'),/library was not replaced/i);
});

test('failed local cover persistence restores the previous in-memory image and reports failure', async () => {
  const state = loadPutCover({
    initial: { 'cover-a': 'old-image' },
    storageWrite: () => { throw new Error('quota exceeded'); }
  });
  assert.equal(await state.putCover('cover-a', 'new-image'), false);
  assert.equal(state.covers['cover-a'], 'old-image');
  assert.equal(state.draws, 0);
  assert.equal(state.warnings.length, 1);
});

test('cloud cover persistence is awaited before putCover reports success', async () => {
  let finish, completed = false;
  const state = loadPutCover({
    cloudWrite: () => new Promise(resolve => {
      finish = () => { completed = true; resolve(); };
    })
  });
  const pending = state.putCover('cover-a', 'image-data');
  await Promise.resolve();
  assert.equal(completed, false);
  finish();
  assert.equal(await pending, true);
  assert.equal(completed, true);
  assert.equal(state.draws, 1);
});

test('failed cloud cover persistence rolls back the in-memory replacement', async () => {
  const state = loadPutCover({
    initial: { 'cover-a': 'old-image' },
    cloudWrite: async () => { throw new Error('offline'); }
  });
  assert.equal(await state.putCover('cover-a', 'new-image'), false);
  assert.equal(state.covers['cover-a'], 'old-image');
  assert.equal(state.draws, 0);
  assert.equal(state.warnings.length, 1);
});

test('title editor waits for all selected images before saving the title', () => {
  assert.match(editorSource, /\$\('#dlg'\)\.onclose=async\(\) => \{/);
  assert.match(editorSource, /if\(!await putCover\(k,pic\[n\]\)\)/);
  assert.ok(editorSource.indexOf('if(!await putCover(k,pic[n]))') < editorSource.indexOf('editing===null? list.push(m):list[editing]=m'));
});

test('JSON backup parser retains per-title images for single-title recovery', () => {
  assert.match(importSource, /restoreItems=\[\]/);
  assert.match(importSource, /restoreItems\.push\(\{item:m,pics:titlePics\}\)/);
  assert.match(importSource, /\$\('#ir'\)\.onclick=async\(\)=>\{/);
  assert.match(importSource, /window\.restoreCloudTitle\(item\)/);
  assert.match(importSource, /for\(const \[k,d\] of selected\.pics\)/);
  assert.match(htmlSource, /Restore one title/);
});

test('backup import batches image writes and leaves the library untouched on failure', () => {
  assert.match(importSource, /\$\('#im'\)\.onclick=async\(\) => \{/);
  assert.match(importSource, /if\(imp\.pics\.length&&!await putCovers\(imp\.pics\)\)/);
  assert.ok(importSource.indexOf('if(imp.pics.length&&!await putCovers(imp.pics))') < importSource.indexOf('list=imp.items'));
  assert.match(importSource, /Your library was not replaced/);
});

test('application JavaScript files parse before regression tests run', () => {
  const dir = path.join(root, 'js');
  for (const name of fs.readdirSync(dir).filter(name => name.endsWith('.js'))) {
    const source = fs.readFileSync(path.join(dir, name), 'utf8');
    assert.doesNotThrow(() => new vm.Script(source, { filename: name }), name + ' must parse');
  }
});

test('full JSON backup serializes one expanded title record at a time into a Blob', () => {
  assert.match(importSource, /function titleBackupRecord\(m\) \{/);
  assert.match(importSource, /const parts=\['\['\];\s*for\(let i=0;i<list\.length;i\+\+\) \{[\s\S]*?parts\.push\(JSON\.stringify\(titleBackupRecord\(list\[i\]\)\)\)/);
  assert.match(importSource, /new Blob\(parts,\{type:'application\/json'\}\)/);
  assert.doesNotMatch(importSource, /JSON\.stringify\(list\.map\(m => \(\{ \.\.\.m,coverData:/);
});


test('JSON backup stores a shared image payload once per title while preserving every reference', () => {
  const start = importSource.indexOf('function titleBackupRecord(m) {');
  const end = importSource.indexOf('/* A backup can repeat', start);
  assert.ok(start >= 0 && end > start, 'title backup record builder is present');
  const helper = importSource.slice(start, end);
  const context = {
    covers: {
      cover: 'data:image/png;base64,COVER',
      gallery: 'data:image/png;base64,GALLERY',
      review: 'data:image/png;base64,REVIEW'
    },
    extra: m => String(m.gallery || '').split(',')
  };
  vm.runInNewContext(helper, context);
  const record = context.titleBackupRecord({
    title: 'Example',
    cover: 'cover',
    gallery: 'cover,gallery,gallery,review',
    reviews: [{ attachments: ['cover', 'review'] }],
    reviewDraft: { attachments: ['gallery', 'review'] }
  });
  assert.equal(record.coverData, 'data:image/png;base64,COVER');
  assert.deepEqual(Array.from(record.galleryData, x => x[0]), ['gallery', 'review']);
  assert.deepEqual(Array.from(record.reviewImageData, x => x[0]), []);
  assert.equal(record.galleryData.length + record.reviewImageData.length + 1, 3);
  assert.equal(record.galleryData[0][1], 'data:image/png;base64,GALLERY');
  assert.equal(record.galleryData[1][1], 'data:image/png;base64,REVIEW');
  assert.equal(record.title, 'Example');
});

test('download adapter reuses Blob payloads and releases object URLs', () => {
  assert.match(htmlSource, /data instanceof Blob\?data:new Blob\(\[data\]\)/);
  assert.match(htmlSource, /URL\.revokeObjectURL\(url\)/);
});

test('backup import persists each unique image key once', () => {
  assert.match(importSource, /const raw=rawj,pics=\[\],restoreItems=\[\],seenPics=new Map\(\)/);
  assert.match(importSource, /addBackupPicture\(pics,seenPics,k,d\)/);
  assert.match(importSource, /addBackupPicture\(titlePics,titleSeen,k,d\)/);
  const helper = importSource.match(/function addBackupPicture\(entries,seen,k,d\) \{[\s\S]*?\n\}/);
  assert.ok(helper);
  const context = {};
  vm.runInNewContext(helper[0] + '\nglobalThis.addBackupPicture=addBackupPicture;', context);
  const entries = [], seen = new Map();
  assert.equal(context.addBackupPicture(entries, seen, 'cover-1', 'data:image/png;base64,AA=='), true);
  assert.equal(context.addBackupPicture(entries, seen, 'cover-1', 'data:image/png;base64,AA=='), false);
  assert.equal(entries.length, 1);
  assert.throws(() => context.addBackupPicture(entries, seen, 'cover-1', 'data:image/png;base64,BB=='), /conflicting image data/);
  assert.equal(context.addBackupPicture(entries, seen, 'bad/key', 'data:image/png;base64,AA=='), false);
  assert.equal(context.addBackupPicture(entries, seen, 'cover-2', 'not-an-image'), false);
});

test('IndexedDB transaction failures preserve the request error for quota diagnostics', () => {
  assert.match(htmlSource, /const fail=\(\) => no\(t\.error\|\|q\?\.error\|\|new DOMException\('IndexedDB transaction failed','UnknownError'\)\)/);
  assert.match(htmlSource, /t\.onerror=t\.onabort=fail/);
  assert.match(htmlSource, /if\(q\) q\.onerror=fail/);
});

test('persistent-storage permission denial is handled as a normal browser outcome', () => {
  assert.match(htmlSource, /Promise\.resolve\(navigator\.storage\?\.persist\?\.\(\)\)\.catch\(\(\) => \{\}\)/);
});
