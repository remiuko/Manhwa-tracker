'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const library = fs.readFileSync(path.join(root, 'js/03-library-render.js'), 'utf8');
const showcase = fs.readFileSync(path.join(root, 'js/06-showcase.js'), 'utf8');

test('Library page navigation does not own or refresh Showcase rendering', () => {
  assert.match(library, /function page\(\)\s*\{/);
  const start = library.indexOf('function page() {');
  const end = library.indexOf('\nfunction split(', start);
  assert.ok(start >= 0 && end > start, 'Library page renderer is present');
  const pageRenderer = library.slice(start, end);
  assert.equal(pageRenderer.includes('renderShowcase'), false,
    'Library page navigation must not call the Showcase renderer');
  assert.equal(pageRenderer.includes('refreshShowcase'), false,
    'Library page navigation must not accept Showcase-specific refresh options');
  assert.ok(showcase.includes('function renderShowcase()'),
    'Showcase retains ownership of its renderer');
  assert.ok(showcase.includes('window.renderShowcase=renderShowcase'),
    'Showcase keeps its explicit render API for its own external triggers');
});
