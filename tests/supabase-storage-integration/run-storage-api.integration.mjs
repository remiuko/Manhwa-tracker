import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const url = process.env.SUPABASE_URL;
const anonKey = process.env.SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
assert(url && anonKey && serviceKey, 'Missing local Supabase environment variables');

const jsonHeaders = (key, token = key) => ({
  apikey: key,
  authorization: `Bearer ${token}`,
  'content-type': 'application/json',
});

async function readError(response) {
  const body = await response.text();
  return `${response.status} ${body}`;
}

async function ensureOk(response, label) {
  if (!response.ok) throw new Error(`${label}: ${await readError(response)}`);
}

async function createUser(label) {
  const email = `manhwa-storage-${label}-${randomUUID()}@example.com`;
  const password = `Local-Test-${randomUUID()}!A1`;
  const created = await fetch(`${url}/auth/v1/admin/users`, {
    method: 'POST',
    headers: jsonHeaders(serviceKey),
    body: JSON.stringify({ email, password, email_confirm: true }),
  });
  await ensureOk(created, 'Could not create local test user');
  const user = await created.json();

  const signedIn = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: jsonHeaders(anonKey),
    body: JSON.stringify({ email, password }),
  });
  await ensureOk(signedIn, 'Could not sign in local test user');
  const session = await signedIn.json();
  return { id: user.id, token: session.access_token };
}

async function createBucket() {
  const response = await fetch(`${url}/storage/v1/bucket`, {
    method: 'POST',
    headers: jsonHeaders(serviceKey),
    body: JSON.stringify({ id: 'covers', name: 'covers', public: false }),
  });
  if (!response.ok) {
    const error = await response.text();
    assert(response.status === 409 || /already exists/i.test(error), `Could not create test bucket: ${response.status} ${error}`);
  }
}

async function reserve(user, key) {
  const response = await fetch(`${url}/rest/v1/rpc/reserve_cover_migration`, {
    method: 'POST',
    headers: jsonHeaders(anonKey, user.token),
    body: JSON.stringify({ p_cover_key: key }),
  });
  await ensureOk(response, `Could not reserve ${key}`);
  const result = await response.json();
  assert.equal(result, true, `Reservation unexpectedly already existed for ${key}`);
}

function shelfDocUrl(userId, path) {
  const query = new URLSearchParams({
    user_id: `eq.${userId}`,
    path: `eq.${path}`,
  });
  return `${url}/rest/v1/shelf_docs?${query}`;
}

async function createShelfDoc(user, path, data) {
  return fetch(`${url}/rest/v1/shelf_docs`, {
    method: 'POST',
    headers: {
      ...jsonHeaders(anonKey, user.token),
      prefer: 'return=representation',
    },
    body: JSON.stringify({ user_id: user.id, path, data }),
  });
}

async function updateShelfDoc(user, path, data) {
  return fetch(shelfDocUrl(user.id, path), {
    method: 'PATCH',
    headers: {
      ...jsonHeaders(anonKey, user.token),
      prefer: 'return=representation',
    },
    body: JSON.stringify({ data }),
  });
}

async function deleteShelfDoc(user, path) {
  return fetch(shelfDocUrl(user.id, path), {
    method: 'DELETE',
    headers: jsonHeaders(anonKey, user.token),
  });
}

async function readShelfDoc(user, path) {
  const response = await fetch(shelfDocUrl(user.id, path), {
    headers: jsonHeaders(anonKey, user.token),
  });
  await ensureOk(response, `Could not read shelf_docs path ${path}`);
  const rows = await response.json();
  return rows[0] ?? null;
}

async function publishPointer(userId, key) {
  const response = await fetch(`${url}/rest/v1/rpc/publish_cover_pointer`, {
    method: 'POST',
    headers: jsonHeaders(serviceKey),
    body: JSON.stringify({ p_owner: userId, p_cover_key: key }),
  });
  await ensureOk(response, `Could not publish pointer for ${key}`);
  assert.equal(await response.json(), true, `Pointer publication failed for ${key}`);
}

async function upsertShelfDoc(user, key, data) {
  return fetch(`${url}/rest/v1/shelf_docs?on_conflict=user_id,path`, {
    method: 'POST',
    headers: {
      ...jsonHeaders(anonKey, user.token),
      Prefer: 'resolution=merge-duplicates,return=representation',
    },
    body: JSON.stringify({
      user_id: user.id,
      path: `cover/${key}`,
      data,
    }),
  });
}

async function deleteShelfDoc(user, key) {
  const endpoint = new URL(`${url}/rest/v1/shelf_docs`);
  endpoint.searchParams.set('user_id', `eq.${user.id}`);
  endpoint.searchParams.set('path', `eq.cover/${key}`);
  return fetch(endpoint, {
    method: 'DELETE',
    headers: {
      ...jsonHeaders(anonKey, user.token),
      Prefer: 'return=representation',
    },
  });
}

async function readShelfDoc(userId, key) {
  const endpoint = new URL(`${url}/rest/v1/shelf_docs`);
  endpoint.searchParams.set('select', 'data');
  endpoint.searchParams.set('user_id', `eq.${userId}`);
  endpoint.searchParams.set('path', `eq.cover/${key}`);
  const response = await fetch(endpoint, { headers: jsonHeaders(serviceKey) });
  await ensureOk(response, `Could not read shelf_docs fixture for ${key}`);
  return response.json();
}

async function assertShelfDoc(userId, key, expectedData) {
  const rows = await readShelfDoc(userId, key);
  assert.equal(rows.length, 1, `Expected one legacy shelf_docs row for ${key}`);
  assert.deepEqual(rows[0].data, expectedData, `Legacy shelf_docs data changed for ${key}`);
}

async function assertShelfDocAbsent(userId, key) {
  const rows = await readShelfDoc(userId, key);
  assert.equal(rows.length, 0, `Blocked shelf_docs row unexpectedly exists for ${key}`);
}

function objectUrl(userId, key) {
  return `${url}/storage/v1/object/covers/${userId}/${key}`;
}

async function upload(user, key, bytes, upsert = false) {
  return fetch(objectUrl(user.id, key), {
    method: 'POST',
    headers: {
      apikey: anonKey,
      authorization: `Bearer ${user.token}`,
      'content-type': 'image/jpeg',
      ...(upsert ? { 'x-upsert': 'true' } : {}),
    },
    body: bytes,
  });
}

async function download(userId, key) {
  return fetch(objectUrl(userId, key), {
    headers: jsonHeaders(serviceKey),
  });
}

async function assertNotListed(userId, key) {
  const response = await fetch(`${url}/storage/v1/object/list/covers`, {
    method: 'POST',
    headers: jsonHeaders(serviceKey),
    body: JSON.stringify({ prefix: `${userId}/`, limit: 100, offset: 0 }),
  });
  await ensureOk(response, 'Could not list test bucket');
  const items = await response.json();
  assert(!items.some(item => item.name === key), `Blocked object unexpectedly exists: ${userId}/${key}`);
}

async function assertBytes(userId, key, expected) {
  const response = await download(userId, key);
  await ensureOk(response, `Expected existing object to remain available for ${key}`);
  const actual = Buffer.from(await response.arrayBuffer());
  assert.deepEqual(actual, expected, `Existing object bytes changed for ${key}`);
}

async function expectBlocked(label, response) {
  const body = await readError(response);
  assert(!response.ok, `${label} unexpectedly succeeded`);
  console.log(`Blocked as expected: ${label} (${response.status})`);
  return body;
}

async function startTusSession(user, key, bytes) {
  const metadata = [
    `bucketName ${Buffer.from('covers').toString('base64')}`,
    `objectName ${Buffer.from(`${user.id}/${key}`).toString('base64')}`,
    `contentType ${Buffer.from('image/jpeg').toString('base64')}`,
  ].join(',');

  const started = await fetch(`${url}/storage/v1/upload/resumable`, {
    method: 'POST',
    headers: {
      apikey: anonKey,
      authorization: `Bearer ${user.token}`,
      'Tus-Resumable': '1.0.0',
      'Upload-Length': String(bytes.length),
      'Upload-Metadata': metadata,
    },
  });
  return started;
}

async function patchTusSession(user, location, bytes) {
  return fetch(new URL(location, url), {
    method: 'PATCH',
    headers: {
      apikey: anonKey,
      authorization: `Bearer ${user.token}`,
      'Tus-Resumable': '1.0.0',
      'Upload-Offset': '0',
      'Content-Type': 'application/offset+octet-stream',
    },
    body: bytes,
  });
}

async function tusHead(user, location) {
  return fetch(new URL(location, url), {
    method: 'HEAD',
    headers: {
      apikey: anonKey,
      authorization: `Bearer ${user.token}`,
      'Tus-Resumable': '1.0.0',
    },
  });
}

async function tusDelete(user, location) {
  return fetch(new URL(location, url), {
    method: 'DELETE',
    headers: {
      apikey: anonKey,
      authorization: `Bearer ${user.token}`,
      'Tus-Resumable': '1.0.0',
    },
  });
}

async function createTusSession(user, key, bytes) {
  const started = await startTusSession(user, key, bytes);
  await ensureOk(started, 'Could not create TUS session');
  const location = started.headers.get('location');
  assert(location, 'TUS session did not return a Location header');
  return location;
}

async function assertTusSessionRemoved(user, location, label) {
  const head = await tusHead(user, location);
  assert.equal(head.status, 404, `${label}: expected TUS session cleanup, got HEAD ${head.status}`);
}

async function testTusCreatedAfterReservation(user, key, bytes) {
  await reserve(user, key);
  const location = await createTusSession(user, key, bytes);
  const completed = await patchTusSession(user, location, bytes);
  await expectBlocked('TUS completion for a session created after reservation', completed);
  await assertNotListed(user.id, key);
  await assertTusSessionRemoved(user, location, 'TUS completion failure');
}

async function testTusSessionOpenedBeforeReservation(user, key, bytes) {
  const location = await createTusSession(user, key, bytes);
  await reserve(user, key);
  await publishPointer(user.id, key);
  const completed = await patchTusSession(user, location, bytes);
  await expectBlocked('TUS completion for a pre-reservation session after pointer publication', completed);
  await assertNotListed(user.id, key);
  await assertTusSessionRemoved(user, location, 'Pre-reservation TUS completion failure');
}

async function testTusTerminationWhileReserved(user, key, bytes) {
  const location = await createTusSession(user, key, bytes);
  await reserve(user, key);
  const terminated = await tusDelete(user, location);
  await ensureOk(terminated, 'TUS termination should remain available for an unfinished upload');
  await assertTusSessionRemoved(user, location, 'TUS termination');
  await assertNotListed(user.id, key);
}

await createBucket();
const user1 = await createUser('one');
const user2 = await createUser('two');
const original = Buffer.from('original-cover-bytes');
const replacement = Buffer.from('replacement-cover-bytes');
const blockedBytes = Buffer.from('should-not-be-stored');

// INSERT: the caller's RLS policy permits the path, but the Storage metadata
// trigger sees the service-role reservation and rejects finalisation.
const insertKey = 'blocked-insert';
await reserve(user1, insertKey);
await expectBlocked('standard upload INSERT', await upload(user1, insertKey, blockedBytes));
await assertNotListed(user1.id, insertKey);

const pointerOnlyKey = 'blocked-by-pointer';
await reserve(user1, pointerOnlyKey);
await publishPointer(user1.id, pointerOnlyKey);
await expectBlocked('standard upload INSERT after pointer publication', await upload(user1, pointerOnlyKey, blockedBytes));
await assertNotListed(user1.id, pointerOnlyKey);

// UPDATE/upsert: a pre-existing object must remain byte-for-byte unchanged.
const updateKey = 'blocked-update';
const seededUpdate = await upload(user1, updateKey, original);
await ensureOk(seededUpdate, 'Could not seed update fixture');
await reserve(user1, updateKey);
await expectBlocked('standard upload UPDATE/upsert', await upload(user1, updateKey, replacement, true));
await assertBytes(user1.id, updateKey, original);
await publishPointer(user1.id, updateKey);
await expectBlocked('standard upload UPDATE/upsert after pointer publication', await upload(user1, updateKey, replacement, true));
await assertBytes(user1.id, updateKey, original);

// DELETE: the Storage API must not remove a legacy object after reservation.
const deleteKey = 'blocked-delete';
const seededDelete = await upload(user1, deleteKey, original);
await ensureOk(seededDelete, 'Could not seed delete fixture');
await reserve(user1, deleteKey);
const deleted = await fetch(objectUrl(user1.id, deleteKey), {
  method: 'DELETE',
  headers: jsonHeaders(anonKey, user1.token),
});
await expectBlocked('Storage API DELETE', deleted);
await assertBytes(user1.id, deleteKey, original);
await publishPointer(user1.id, deleteKey);
const deletedAfterPublish = await fetch(objectUrl(user1.id, deleteKey), {
  method: 'DELETE',
  headers: jsonHeaders(anonKey, user1.token),
});
await expectBlocked('Storage API DELETE after pointer publication', deletedAfterPublish);
await assertBytes(user1.id, deleteKey, original);

// Legacy shelf_docs cover rows must be protected by the same owner/key lock.
const legacyDocKey = 'a'.repeat(32);
const legacyDocPath = `cover/${legacyDocKey}`;
const legacyDocOriginal = { cover: 'original-local-cover-reference' };
const seededLegacyDoc = await createShelfDoc(user1, legacyDocPath, legacyDocOriginal);
await ensureOk(seededLegacyDoc, 'Could not seed legacy shelf_docs cover row');
await reserve(user1, legacyDocKey);
await expectBlocked(
  'legacy shelf_docs UPDATE while reserved',
  await updateShelfDoc(user1, legacyDocPath, { cover: 'stale-replacement' })
);
assert.deepEqual((await readShelfDoc(user1, legacyDocPath)).data, legacyDocOriginal);
await expectBlocked('legacy shelf_docs DELETE while reserved', await deleteShelfDoc(user1, legacyDocPath));
assert.deepEqual((await readShelfDoc(user1, legacyDocPath)).data, legacyDocOriginal);
await publishPointer(user1.id, legacyDocKey);
await expectBlocked(
  'legacy shelf_docs UPDATE after pointer publication',
  await updateShelfDoc(user1, legacyDocPath, { cover: 'stale-after-pointer' })
);
assert.deepEqual((await readShelfDoc(user1, legacyDocPath)).data, legacyDocOriginal);

const legacyInsertKey = 'c'.repeat(32);
await reserve(user1, legacyInsertKey);
await expectBlocked(
  'legacy shelf_docs INSERT while reserved',
  await createShelfDoc(user1, `cover/${legacyInsertKey}`, { cover: 'must-not-appear' })
);
assert.equal(await readShelfDoc(user1, `cover/${legacyInsertKey}`), null);

// The same logical key remains independent across accounts for shelf_docs too.
const isolatedDocKey = 'b'.repeat(32);
await reserve(user1, isolatedDocKey);
const otherAccountDoc = await createShelfDoc(user2, `cover/${isolatedDocKey}`, { cover: 'other-account' });
await ensureOk(otherAccountDoc, 'Another account was incorrectly blocked from its shelf_docs cover row');

// The legacy library metadata channel is a direct PostgREST write under
// the authenticated user's RLS identity, unlike Storage's service-role commit.
const shelfInsertKey = 'blocked-shelf-insert';
await reserve(user1, shelfInsertKey);
await expectBlocked('shelf_docs INSERT after reservation', await upsertShelfDoc(user1, shelfInsertKey, { cover: 'stale' }));
await assertShelfDocAbsent(user1.id, shelfInsertKey);

const shelfUpdateKey = 'blocked-shelf-update';
const shelfOriginal = { cover: 'original-shelf-data' };
const shelfReplacement = { cover: 'replacement-shelf-data' };
await ensureOk(await upsertShelfDoc(user1, shelfUpdateKey, shelfOriginal), 'Could not seed shelf_docs update fixture');
await reserve(user1, shelfUpdateKey);
await expectBlocked('shelf_docs UPDATE/upsert after reservation', await upsertShelfDoc(user1, shelfUpdateKey, shelfReplacement));
await assertShelfDoc(user1.id, shelfUpdateKey, shelfOriginal);
await publishPointer(user1.id, shelfUpdateKey);
await expectBlocked('shelf_docs UPDATE/upsert after pointer publication', await upsertShelfDoc(user1, shelfUpdateKey, shelfReplacement));
await assertShelfDoc(user1.id, shelfUpdateKey, shelfOriginal);

const shelfDeleteKey = 'blocked-shelf-delete';
await ensureOk(await upsertShelfDoc(user1, shelfDeleteKey, shelfOriginal), 'Could not seed shelf_docs delete fixture');
await reserve(user1, shelfDeleteKey);
await expectBlocked('shelf_docs DELETE after reservation', await deleteShelfDoc(user1, shelfDeleteKey));
await assertShelfDoc(user1.id, shelfDeleteKey, shelfOriginal);
await publishPointer(user1.id, shelfDeleteKey);
await expectBlocked('shelf_docs DELETE after pointer publication', await deleteShelfDoc(user1, shelfDeleteKey));
await assertShelfDoc(user1.id, shelfDeleteKey, shelfOriginal);

const sameShelfKey = 'same-key-different-owner';
await reserve(user1, sameShelfKey);
await ensureOk(await upsertShelfDoc(user2, sameShelfKey, { cover: 'other-account' }), 'Other account shelf_docs write was incorrectly blocked');
await assertShelfDoc(user2.id, sameShelfKey, { cover: 'other-account' });

// TUS permission probes must roll back without tripping the deferred guard.
// Real metadata publication must fail closed, clean up its completed session,
// and allow an unfinished session to be terminated while the key is reserved.
await testTusCreatedAfterReservation(user1, 'blocked-tus-after-reservation', blockedBytes);
await testTusSessionOpenedBeforeReservation(user1, 'blocked-tus-in-flight', blockedBytes);
await testTusTerminationWhileReserved(user1, 'blocked-tus-termination', blockedBytes);

// Account isolation: the same logical key under another user's folder remains valid.
const sharedKey = 'same-key-different-owner';
await reserve(user1, sharedKey);
const otherUserUpload = await upload(user2, sharedKey, original);
await ensureOk(otherUserUpload, 'Another account was incorrectly blocked');
await assertBytes(user2.id, sharedKey, original);

console.log('Local Supabase Storage API integration tests passed (INSERT, UPDATE/upsert, DELETE, TUS finalization/cleanup/termination, reservation, pointer and legacy shelf_docs guards, account isolation).');
