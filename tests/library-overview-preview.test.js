'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const preview=fs.readFileSync(path.join(__dirname,'..','docs/library-overview-preview.html'),'utf8');

test('library overview preview is standalone and has no production dependencies',()=>{
  assert.match(preview,/<meta name="viewport"/);
  assert.match(preview,/<main id="overview"/);
  assert.doesNotMatch(preview,/<link[^>]+(?:stylesheet|preconnect)|src=["']https?:|href=["']https?:/i);
  assert.doesNotMatch(preview,/src=["'](?:\.\.\/)?(?:js|css)\//i);
  assert.match(preview,/No library data is connected/);
});

test('library overview preview preserves responsive navigation and safe-area behaviour',()=>{
  assert.match(preview,/grid-template-columns:auto minmax\(0,1fr\)/);
  assert.match(preview,/@media\(min-width:701px\)/);
  assert.match(preview,/env\(safe-area-inset-top\)/);
  assert.match(preview,/min-height:44px/);\n  assert.match(preview,/\.folder-tabs button\{[^}]*min-height:44px/);\n  assert.match(preview,/\.filter-btn\{min-height:44px/);
  assert.match(preview,/grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(preview,/grid-template-columns:repeat\(auto-fill,minmax\(165px,1fr\)\)/);
});

test('library overview preview includes keyboard, reduced-motion and increased-contrast support',()=>{
  assert.match(preview,/Skip to library/);
  assert.match(preview,/button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible/);
  assert.match(preview,/@media\(prefers-reduced-motion:reduce\)/);
  assert.match(preview,/@media\(prefers-contrast:more\)/);
  assert.match(preview,/aria-live="polite"/);
});

test('library overview preview interactions are wired rather than decorative',()=>{
  for(const id of ['search','filters-toggle','filters','sort','theme','add','sync','save'])
    assert.match(preview,new RegExp('id="'+id+'"'));
  assert.match(preview,/search\.addEventListener\('input',filter\)/);
  assert.match(preview,/button\.addEventListener\('click'/);
  assert.match(preview,/cards\.dataset\.view=view/);
  assert.match(preview,/root\.dataset\.theme=light\?'light':'dark'/);
  assert.match(preview,/card\.hidden=!match/);
});

test('library preview sample cards expose the status and genre fields used by the filters',()=>{
  assert.equal((preview.match(/class="card" data-title=/g)||[]).length,6);
  assert.match(preview,/data-status="reading"/);
  assert.match(preview,/data-status="completed"/);
  assert.match(preview,/data-status="planned"/);
  assert.match(preview,/data-status="paused"/);
  assert.match(preview,/data-genre="fantasy"/);
});


test('filtered cards stay hidden in both grid and list modes and view handlers target only controls',()=>{
  assert.match(preview,/\.card\[hidden\]\{display:none!important\}/);
  assert.match(preview,/\.cards\[data-view=list\] \.card\{display:grid/);
  assert.equal((preview.match(/querySelectorAll\('\.view-toggle \\[data-view\\]'\)/g)||[]).length,2);
  assert.doesNotMatch(preview,/querySelectorAll\('\[data-view\]'\)/);
});
