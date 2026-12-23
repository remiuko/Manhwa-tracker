'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const root=path.join(__dirname,'..');
const js=fs.readFileSync(path.join(root,'js/23-notion-editor.js'),'utf8');
const css=fs.readFileSync(path.join(root,'css/10-notion-editor.css'),'utf8');

test('global customisation workspace is reachable from all app pages',()=>{
  for(const token of ['nx_customize','nx_customizer','Customise your space','Ctrl/⌘ + Shift + E','Customise workspace'])
    assert.ok(js.includes(token),'missing customisation entry point: '+token);
  for(const tab of ['layout','appearance','visibility'])
    assert.ok(js.includes('data-nx-tab="'+tab+'"'),'missing customisation tab: '+tab);
});

test('customisation preferences persist and update live layout controls',()=>{
  for(const token of ['shelf.customizer.v1','nxSave','nxApply','--nx-content-width','--nx-card-min','--nx-card-gap','--nx-radius','--nx-font-scale','--nx-accent','--nx-cover-ratio','data-nx-cover','data-nx-order','data-nx-visible'])
    assert.ok(js.includes(token),'missing customisation behaviour: '+token);
});

test('customisation UI has responsive preview and visibility styling',()=>{
  for(const token of ['#nx_customizer','.nx-c-preview','.nx-c-toggles','body.nx-hide-sc','@media(max-width:620px)'])
    assert.ok(css.includes(token),'missing customisation style: '+token);
});

test('website editor script passes the Node syntax parser',()=>{
  const result=spawnSync(process.execPath,['--check',path.join(root,'js/23-notion-editor.js')],{encoding:'utf8'});
  assert.equal(result.status,0,result.stderr||result.stdout);
});

test('cover shape presets update the Library and live preview without touching title data',()=>{
  for(const token of ["cover:'257/362'","data-nx-cover","nxCfg.cover=b.dataset.nxCover","--nx-cover-ratio"])
    assert.ok(js.includes(token),'missing cover shape control: '+token);
  assert.match(css, /#list \.cv\{aspect-ratio:var\(--nx-cover-ratio,257\/362\)!important\}/);
  assert.match(css, /\.nx-c-sample>i\{aspect-ratio:var\(--nx-cover-ratio,257\/362\)\}/);
});

test('customisation dialog traps keyboard focus and restores focus without blocking the page',()=>{
  for(const token of ['nxReturnFocus=document.activeElement','if(!p.open)p.show()','e.key!==\\'Tab\\'','e.shiftKey','nxReturnFocus.focus({preventScroll:true})'])
    assert.ok(js.includes(token),'missing dialog accessibility behaviour: '+token);
  assert.ok(!js.includes("document.body.style.overflow='hidden'"),'modeless customiser must leave the page usable behind it');
});

test('customisation focus trap collects all visible focusable controls',()=>{
  assert.match(js,/const focusable=\$\$\(/);
  assert.doesNotMatch(js,/const focusable=\$\(/);
  assert.ok(js.includes('.filter(el=>!el.hidden&&el.getClientRects().length)'));
});

test('Library grid column preference is persisted and remains responsive',()=>{
  assert.ok(js.includes("columns:'auto'"),'automatic columns must be the default');
  assert.ok(js.includes('data-nx-columns'),'column presets must be available in the editor');
  assert.ok(js.includes("'--nx-grid-template'"),'grid preference must apply through a CSS variable');
  assert.ok(css.includes('var(--nx-grid-template'),'Library grid must consume the configured template');
  assert.ok(css.includes('@media(max-width:620px){#list{grid-template-columns:repeat(2'),'mobile grid must remain two columns');
});
