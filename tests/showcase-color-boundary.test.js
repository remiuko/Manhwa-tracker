'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const engine = fs.readFileSync(path.join(root, 'js/06-showcase-color-engine.js'), 'utf8');
const showcase = fs.readFileSync(path.join(root, 'js/06-showcase.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('Showcase image and colour analysis has its own loaded service boundary', () => {
  assert.ok(html.indexOf('js/06-showcase-color-engine.js') < html.indexOf('js/06-showcase.js'),
    'the colour service loads before the Showcase interface');
  assert.match(engine, /window\.ShelfShowcaseColor=Object\.freeze\(\{/);
  assert.match(showcase, /const \{scHex,scRgb2hsl,scHsl2hex[\s\S]*?\}=window\.ShelfShowcaseColor/);
  assert.doesNotMatch(showcase, /function scFromPixels\(|async function scPaletteFromUrl\(|const scRgb2hsl=/,
    'the Showcase interface no longer owns image-analysis implementations');
  assert.match(showcase, /window\.scPaletteFromUrl=scPaletteFromUrl/,
    'the existing palette helper remains available to current consumers');
});

test('the isolated pixel analyser returns a valid palette and handles transparent images', () => {
  const context = vm.createContext({});
  context.window = context;
  vm.runInContext(engine, context);
  const colour = context.ShelfShowcaseColor;
  assert.ok(colour, 'the image-analysis service is published');
  const pixels = new Uint8ClampedArray(4 * 100);
  for (let i = 0; i < 100; i++) {
    pixels[i * 4] = i < 60 ? 35 : 220;
    pixels[i * 4 + 1] = i < 60 ? 90 : 120;
    pixels[i * 4 + 2] = i < 60 ? 180 : 45;
    pixels[i * 4 + 3] = 255;
  }
  const palette = colour.scFromPixels(pixels);
  assert.deepEqual(Object.keys(palette).sort(), ['accent','highlight','primary','secondary']);
  for (const value of Object.values(palette)) assert.match(value, /^#[0-9a-f]{6}$/);
  assert.equal(colour.scFromPixels(new Uint8ClampedArray(4 * 10)), null,
    'fully transparent input does not produce a misleading palette');
});
