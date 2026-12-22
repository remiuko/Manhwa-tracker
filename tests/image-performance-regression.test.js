'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const storageSource = fs.readFileSync(path.join(root, 'js/02-storage-sync.js'), 'utf8');

function loadCanvasEncoder() {
  const match = storageSource.match(/async function canvasDataURL\(canvas,quality=\.86\)\s*\{[\s\S]*?\n\}/);
  assert.ok(match, 'asynchronous canvas encoder is present');
  class Reader {
    readAsDataURL(blob) {
      this.result = 'data:image/jpeg;base64,encoded';
      this.blob = blob;
      setImmediate(() => this.onload());
    }
  }
  const context = { FileReader: Reader };
  vm.runInNewContext(match[0] + '\nglobalThis.testCanvasDataURL=canvasDataURL;', context);
  return context.testCanvasDataURL;
}

test('queued thumbnail encoding uses asynchronous toBlob and returns a data URL', async () => {
  const encode = loadCanvasEncoder();
  const blob = { type: 'image/jpeg' };
  let qualitySeen = null;
  const canvas = {
    toBlob(callback, type, quality) {
      qualitySeen = [type, quality];
      callback(blob);
    }
  };
  assert.equal(await encode(canvas, .86), 'data:image/jpeg;base64,encoded');
  assert.deepEqual(qualitySeen, ['image/jpeg', .86]);
});

test('thumbnail encoder falls back when canvas toBlob is unavailable', async () => {
  const encode = loadCanvasEncoder();
  const canvas = { toDataURL(type, quality) { return type + ';q=' + quality } };
  assert.equal(await encode(canvas, .8), 'image/jpeg;q=0.8');
});

test('thumbnail encoder rejects a null blob rather than saving an invalid image', async () => {
  const encode = loadCanvasEncoder();
  const canvas = { toBlob(callback) { callback(null) } };
  await assert.rejects(encode(canvas), /thumbnail encoding failed/);
});
