'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const css=fs.readFileSync(path.join(__dirname,'..','css/12-panel-parity.css'),'utf8');

test('Settings and Workspace share the historical glass opacity and blur',()=>{
  assert.match(css,/#um_dlg#um_dlg,#nx_customizer#nx_customizer\{background:color-mix\(in srgb,var\(--surf\) 62%,transparent\)!important;-webkit-backdrop-filter:blur\(22px\) saturate\(1\.3\)!important;backdrop-filter:blur\(22px\) saturate\(1\.3\)!important;/);
});
