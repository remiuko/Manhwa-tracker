'use strict';

/*
 * Cloud-sync regression harness. Uses only Node's built-in test/assert/vm
 * modules; no browser, npm package, network, or real Supabase account needed.
 * Run from the repository root: node --test tests/cloud-sync-regression.test.js
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SOURCE = fs.readFileSync(path.join(__dirname, '..', 'js', '26-cloud-sync.js'), 'utf8');
const LIB = 'data/users/me/shelf';
const SES = 'shelf.cloud.session';
const META = 'shelf.cloud.meta';
const ADOPT = 'shelf.cloud.adopt.pending';

function hash(s) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0;
  return h + ':' + s.length;
}

async function runSync({ localItems, baselineItems, remoteItems, remoteAt = '2026-12-22T12:00:00.000Z', metaAccountId = 'account-a', metaAt = '2026-12-22T11:00:00.000Z', metaRaw, adoptionAccountId, baselineKeys, emptyPatch = false }) {
  const store = new Map([[LIB, { items: structuredClone(localItems) }]]);
  const local = new Map([
    [SES, JSON.stringify({ access: 'test-access-token', refresh: 'test-refresh-token', exp: Date.now() + 3600000, email: 'test@example.invalid', id: 'account-a' })],
    [META, metaRaw === undefined ? JSON.stringify({ id: metaAccountId, at: metaAt, hash: hash(JSON.stringify(baselineItems)), ...(baselineKeys ? { keys: baselineKeys } : {}) }) : metaRaw],
    ...(adoptionAccountId ? [[ADOPT, JSON.stringify(adoptionAccountId)]] : [])
  ]);
  const requests = [];
  let localReads = 0;
  let remote = { data: { items: structuredClone(remoteItems) }, updated_at: remoteAt };
  const listeners = {};

  const localStorage = {
    getItem(k) { return local.has(k) ? local.get(k) : null; },
    setItem(k, v) { local.set(k, String(v)); },
    removeItem(k) { local.delete(k); }
  };

  async function run(_mode, operation) {
    const objectStore = {
      get(k) { if (k === LIB) localReads++; return { result: store.get(k) }; },
      put(v, k) { store.set(k, structuredClone(v)); return { result: k }; },
      getAllKeys() { return { result: [] }; }
    };
    return operation(objectStore).result;
  }

  const response = value => ({ ok: true, status: 200, text: async () => JSON.stringify(value) });
  async function fetch(url, options = {}) {
    requests.push({ url: String(url), method: options.method || 'GET', body: options.body ? JSON.parse(options.body) : undefined });
    if (String(url).includes('/storage/v1/object/list/covers')) return response([]);
    if (String(url).includes('/rest/v1/shelf_docs?select=path')) return response([]);
    if (String(url).includes('/rest/v1/shelf_docs?select=data,updated_at&path=eq.library')) return response(remote ? [remote] : []);
    if ((options.method || 'GET') === 'PATCH' && String(url).includes('/rest/v1/shelf_docs?path=eq.library')) {
      if (emptyPatch) return response([]);
      remote = { data: options.body ? JSON.parse(options.body).data : remote.data, updated_at: '2026-12-22T12:01:00.000Z' };
      return response([remote]);
    }
    throw new Error('Unexpected mocked request: ' + url);
  }

  const document = {
    hidden: false,
    addEventListener() {},
    getElementById() { return null; },
    querySelector() { return null; }
  };
  const window = {};
  const sandbox = {
    window, document, localStorage, run, fetch,
    navigator: { onLine: true },
    IDBKeyRange: { bound: () => ({}) },
    addEventListener(name, fn) { listeners[name] = fn; },
    setInterval() {},
    location: { reload() {} },
    TextEncoder, TextDecoder, Uint8Array, Blob, FileReader: class {},
    Date, Math, Map, Set, Promise, JSON, String, Number, Object, Array,
    Error, console
  };
  vm.runInNewContext(SOURCE, sandbox, { filename: 'js/26-cloud-sync.js' });
  assert.equal(typeof listeners.load, 'function', 'cloud sync registers its load handler');
  await listeners.load();
  return { store, local, requests, remote, localReads };
}

test('baseline reproduction: a stale remote title is currently merged back after local removal', async () => {
  const kept = { kind: 'Manga', title: 'Kept title', updated: 100 };
  const removed = { kind: 'Manga', title: 'Removed title', updated: 90 };
  const result = await runSync({
    baselineItems: [kept, removed],
    localItems: [kept],
    remoteItems: [kept, removed]
  });
  const saved = result.store.get(LIB).items;
  assert.ok(saved.some(x => x.title === 'Removed title'),
    'documents the current resurrection defect; invert this assertion when tombstone sync is implemented');
  assert.equal(result.requests.some(x => x.method === 'PATCH'), false,
    'the stale remote copy can be restored locally without a cloud write');
});


test('account mismatch pauses before reading the local library or cloud library row', async () => {
  const result = await runSync({
    baselineItems: [], localItems: [{ kind: 'Manga', title: 'Private title' }],
    remoteItems: [], metaAccountId: 'account-b'
  });
  assert.equal(result.localReads, 0, 'local library is not opened for the wrong account');
  assert.equal(result.requests.some(x => x.url.includes('path=eq.library')), false,
    'cloud library is not read for the wrong account');
  assert.equal(result.local.get(META) && JSON.parse(result.local.get(META)).id, 'account-b',
    'the prior account marker is preserved');
});


test('missing account marker pauses before reading or merging remote data when local titles exist', async () => {
  const localTitle = { kind: 'Manga', title: 'Unbound local title', updated: 100 };
  const result = await runSync({
    baselineItems: [], localItems: [localTitle], remoteItems: [], metaAccountId: null
  });
  assert.ok(result.localReads > 0, 'the local library must be inspected to determine whether adoption is needed');
  assert.equal(result.requests.some(x => x.url.includes('path=eq.library')), false,
    'remote library is not read until the user explicitly adopts this account');
});

test('a dirty local library uses a conditional PATCH with representation requested', async () => {
  const kept = { kind: 'Manga', title: 'Kept title', updated: 100 };
  const changed = { kind: 'Manga', title: 'Locally edited', updated: 200 };
  const result = await runSync({
    baselineItems: [kept], localItems: [changed], remoteItems: [kept],
    remoteAt: '2026-12-22T11:00:00.000Z'
  });
  const patch = result.requests.find(x => x.method === 'PATCH');
  assert.ok(patch, 'dirty local data is written');
  assert.match(patch.url, /updated_at=eq\./, 'PATCH is guarded by the version read earlier');
  assert.equal(result.local.get(META) && JSON.parse(result.local.get(META)).at,
    '2026-12-22T12:01:00.000Z', 'metadata advances to the confirmed returned row version');
});

test('an empty conditional PATCH response does not advance sync metadata', async () => {
  const kept = { kind: 'Manga', title: 'Kept title', updated: 100 };
  const changed = { kind: 'Manga', title: 'Locally edited', updated: 200 };
  const result = await runSync({
    baselineItems: [kept], localItems: [changed], remoteItems: [kept],
    remoteAt: '2026-12-22T11:00:00.000Z', emptyPatch: true
  });
  const meta = JSON.parse(result.local.get(META));
  assert.equal(meta.at, '2026-12-22T11:00:00.000Z',
    'a lost conditional-write race remains retryable');
  assert.equal(meta.hash, hash(JSON.stringify([kept])),
    'the previous successful baseline is retained');
});

test('malformed account metadata pauses before remote access when local titles exist', async () => {
  const localTitle = { kind: 'Manga', title: 'Unbound after metadata corruption', updated: 100 };
  const result = await runSync({
    baselineItems: [], localItems: [localTitle], remoteItems: [], metaRaw: '{broken-json'
  });
  assert.ok(result.localReads > 0, 'the local library is inspected without modifying it');
  assert.equal(result.requests.some(x => x.url.includes('path=eq.library')), false,
    'corrupted metadata cannot silently authorise a merge into the signed-in account');
});

test('explicit account adoption allows an unbound local library to proceed', async () => {
  const localTitle = { kind: 'Manga', title: 'User-approved local title', updated: 100 };
  const result = await runSync({
    baselineItems: [], localItems: [localTitle], remoteItems: [],
    metaAccountId: null, adoptionAccountId: 'account-a'
  });
  assert.ok(result.requests.some(x => x.url.includes('path=eq.library')),
    'the explicit adoption decision permits the first cloud read');
  assert.equal(result.local.get(ADOPT), undefined,
    'the pending adoption marker is cleared only after successful sync metadata is saved');
  assert.equal(JSON.parse(result.local.get(META)).id, 'account-a');
});

test('legacy metadata bootstraps an identity baseline from the merged copies without inferring old deletions', async () => {
  const kept = { kind: 'Manga', title: 'Kept title', updated: 100 };
  const removedBeforeUpgrade = { kind: 'Manga', title: 'Removed before upgrade', updated: 90 };
  const result = await runSync({
    baselineItems: [kept, removedBeforeUpgrade],
    localItems: [kept],
    remoteItems: [kept, removedBeforeUpgrade]
  });
  const meta = JSON.parse(result.local.get(META));
  assert.deepEqual(meta.keys, ['Manga|kept title', 'Manga|removed before upgrade']);
  assert.ok(result.store.get(LIB).items.some(x => x.title === 'Removed before upgrade'),
    'pre-upgrade differences are merged during bootstrap, not misclassified as new deletions');
});

test('identity baseline is unique, sorted, and uses the existing kind/title identity rule', async () => {
  const a = { kind: 'Manga', title: '  Alpha  ', updated: 100 };
  const duplicate = { kind: 'Manga', title: 'alpha', updated: 90 };
  const b = { kind: 'Novel', title: 'Beta', updated: 100 };
  const result = await runSync({
    baselineItems: [a, duplicate, b],
    localItems: [a, duplicate, b],
    remoteItems: [a, duplicate, b],
    remoteAt: '2026-12-22T11:00:00.000Z'
  });
  const meta = JSON.parse(result.local.get(META));
  assert.deepEqual(meta.keys, ['Manga|alpha', 'Novel|beta']);
});

test.todo('missing or malformed account metadata requires explicit adoption before remote merge');
test.todo('new-client bootstrap unions existing local and remote titles without inferring historic deletions');
test.todo('a post-bootstrap local deletion writes and confirms its tombstone before the library row');
test.todo('a remote tombstone filters a stale local title before any library write');
test.todo('a tombstone read or write failure stops sync without falling back to union merge');
test.todo('malformed tombstones and path/key mismatches fail closed');
test.todo('deletion pages are deterministically ordered and fully paginated');
test.todo('two simultaneous distinct deletions are both retained');
test.todo('restore writes the recovered title before removing its tombstone');
test.todo('account mismatch is checked before local library and tombstone access');
test.todo('an old client library-row update cannot erase separate deletion rows');
