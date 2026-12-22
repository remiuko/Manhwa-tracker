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

async function testTusBlockedBeforeSession(user, key, bytes) {
  await reserve(user, key);
  const started = await startTusSession(user, key, bytes);
  await expectBlocked('TUS POST permission probe for already-reserved key', started);
  await assertNotListed(user.id, key);
}

async function testTusSessionAfterReservation(user, key, bytes) {
  // A session opened before migration may still exist when its key is reserved.
  const started = await startTusSession(user, key, bytes);
  await ensureOk(started, 'Could not start pre-existing TUS session');
  const location = started.headers.get('location');
  assert(location, 'TUS session did not return a Location header');
  const expires = started.headers.get('upload-expires');

  await reserve(user, key);
  const completed = await patchTusSession(user, location, bytes);
  await expectBlocked('TUS PATCH permission probe after reservation', completed);
  await assertNotListed(user.id, key);

  // HEAD is permitted without upload authorization. Check whether the rejected
  // session is still present, then attempt the TUS termination extension.
  const head = await fetch(new URL(location, url), {
    method: 'HEAD',
    headers: {
      apikey: anonKey,
      authorization: `Bearer ${user.token}`,
      'Tus-Resumable': '1.0.0',
    },
  });
  if (head.ok) {
    const aborted = await fetch(new URL(location, url), {
      method: 'DELETE',
      headers: {
        apikey: anonKey,
        authorization: `Bearer ${user.token}`,
        'Tus-Resumable': '1.0.0',
      },
    });
    const afterAbort = await fetch(new URL(location, url), {
      method: 'HEAD',
      headers: {
        apikey: anonKey,
        authorization: `Bearer ${user.token}`,
        'Tus-Resumable': '1.0.0',
      },
    });
    await ensureOk(aborted, 'Could not terminate reserved in-flight TUS session');
    assert.equal(
      afterAbort.status,
      404,
      `TUS session remained accessible after termination (Upload-Expires=${expires ?? 'not supplied'})`
    );
    console.log(
      `TUS in-flight session terminated after reservation: DELETE=${aborted.status}, HEAD=${afterAbort.status}`
    );
  } else {
    console.log(`TUS in-flight session was already removed after rejected PATCH (HEAD ${head.status}).`);
  }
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

// UPDATE/upsert: a pre-existing object must remain byte-for-byte unchanged.
const updateKey = 'blocked-update';
const seededUpdate = await upload(user1, updateKey, original);
await ensureOk(seededUpdate, 'Could not seed update fixture');
await reserve(user1, updateKey);
await expectBlocked('standard upload UPDATE/upsert', await upload(user1, updateKey, replacement, true));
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

// TUS: the resumable session may accept chunks, but final metadata publication
// must fail closed and leave no visible object.
const tusKey = 'blocked-tus';
await testTusBlockedBeforeSession(user1, tusKey, blockedBytes);

const inFlightTusKey = 'blocked-tus-in-flight';
await testTusSessionAfterReservation(user1, inFlightTusKey, blockedBytes);

// Account isolation: the same logical key under another user's folder remains valid.
const sharedKey = 'same-key-different-owner';
await reserve(user1, sharedKey);
const otherUserUpload = await upload(user2, sharedKey, original);
await ensureOk(otherUserUpload, 'Another account was incorrectly blocked');
await assertBytes(user2.id, sharedKey, original);

console.log('Local Supabase Storage API integration tests passed (INSERT, UPDATE/upsert, DELETE, TUS cleanup, account isolation).');
