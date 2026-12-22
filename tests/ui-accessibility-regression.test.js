'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const css=fs.readFileSync(path.join(__dirname,'..','css/11-ui-fixes.css'),'utf8');

test('dialog close controls retain visible keyboard focus indicators',()=>{
  const rule=css.match(/html:root dialog button\[aria-label="Close"\]:focus:not\(:focus-visible\)[^{]*\{[^}]*\}/);
  assert.ok(rule,'mouse-only focus suppression is retained for close controls');
  assert.match(rule[0],/:focus:not\(:focus-visible\)/);
  assert.doesNotMatch(rule[0],/:focus-visible(?:\\s*,|\\s*\\{)/);
  const globalFocus=fs.readFileSync(path.join(__dirname,'..','css/02-design-system.css'),'utf8');
  assert.match(globalFocus,/:focus-visible\s*\{[^}]*outline:2px solid/s);
  assert.doesNotMatch(css,/html:root dialog[^{}]*:focus-visible[^{}]*\{[^}]*outline:\s*none/s);
});

test('all close-control variants use mouse-only focus suppression',()=>{
  const start=css.indexOf('html:root dialog button[aria-label="Close"]:focus:not(:focus-visible)');
  const end=css.indexOf('}',start);
  assert.ok(start>=0&&end>start,'close-control rule exists');
  const rule=css.slice(start,end);
  for(const selector of ['button[aria-label="Close"]','header>button','[data-x]','[data-alx]','[data-aux]','[data-dpx]','.nx-x'])
    assert.ok(rule.includes(selector+':focus:not(:focus-visible)'),selector+' keeps keyboard focus');
});
