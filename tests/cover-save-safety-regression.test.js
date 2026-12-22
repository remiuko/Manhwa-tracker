'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, 'js', name), 'utf8');
const anilist = read('08-anilist-backup-reminder.js');
const novelCovers = read('15-covers-find-dialog.js');
const showcase = read('06-showcase.js');

test('AniList add flow links a cover only after storage confirms success', () => {
  assert.match(anilist, /if\(await putCover\(k,d\)\) \{ m\.cover=k; cv=true \}/);
});

test('AniList batch update does not attach a cover when persistence fails', () => {
  assert.match(anilist, /if\(await putCover\(k,got\.get\(m\)\)\) \{[\s\S]*?\} else bad\+\+/);
});

test('novel search does not attach an unsaved cover', () => {
  assert.match(novelCovers, /if\(await putCover\(k,d\)\) \{ m\.cover=k; cv=true \}/);
});

test('novel cover sync counts a failed save instead of linking it', () => {
  assert.match(novelCovers, /if\(await putCover\(ck,cd\)\) \{ m\.cover=ck; c=true; cv\+\+ \} else miss\+\+/);
});

test('showcase requires all image variants to persist before publishing the item', () => {
  assert.match(showcase, /if\(!await putCover\(id\+'t',thumbOf\(im\)\)\) throw/);
  assert.match(showcase, /if\(!await putCover\(id\+'m',midOf\(im\)\)\) throw/);
  assert.match(showcase, /if\(!await putCover\(id,full\)\) throw/);
  assert.match(showcase, /if\(!await scSave\(man\)\) warn/);
});

test('showcase releases decoded image memory after each import attempt', () => {
  assert.match(showcase, /finally \{\s*if\(im&&typeof im\.close==='function'\) im\.close\(\)\s*\}/);
});

const storage = fs.readFileSync(path.join(root, 'js', '02-storage-sync.js'), 'utf8');

test('batch cover writes serialize the local cover store once', () => {
  const match = storage.match(/async function putCovers\(entries\) \{([\s\S]*?)\n\}\nasync function putCover/);
  assert.ok(match, 'putCovers helper exists');
  assert.equal((match[1].match(/JSON\.stringify\(covers\)/g)||[]).length, 1);
  assert.match(match[1], /entries\.forEach\(\(\[k\]\) => invalidateThumbnails\(k\)\)/);
  assert.match(match[1], /entries\.forEach\(\(\[k\]\) => \{/);
});

test('single-cover writes retain the existing public helper', () => {
  assert.match(storage, /async function putCover\(k,d\) \{\s*return putCovers\(\[\[k,d\]\]\)\s*\}/);
});

test('Showcase saves thumbnail, preview and original in one batch', () => {
  assert.match(showcase, /putCovers\(\[\[id\+'t',thumbOf\(im\)\],\[id\+'m',midOf\(im\)\],\[id,full\]\]\)/);
});

test('batched local cover writes invalidate derived thumbnails before one durable serialization', () => {
  const match = storage.match(/async function putCovers\(entries\) \{([\s\S]*?)\n\}\nasync function putCover/);
  assert.ok(match);
  assert.match(match[1], /entries\.forEach\(\(\[k\]\) => invalidateThumbnails\(k,false\)\)/);
  assert.ok(match[1].indexOf('invalidateThumbnails(k,false)') < match[1].indexOf("localStorage.setItem(KEY+'.c',JSON.stringify(covers))"));
  assert.equal((match[1].match(/JSON\.stringify\(covers\)/g)||[]).length, 1);
});
