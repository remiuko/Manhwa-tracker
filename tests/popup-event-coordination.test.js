'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const root=path.join(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const popup=read('js/10-popup-behaviour.js');
const ui=read('js/21-ui-pass.js');
const settings=read('js/07-settings-theme-data.js');
const novel=read('js/15-covers-find-dialog.js');

test('dialog backdrop dismissal requires a genuine pointer sequence on the dialog surface',()=>{
  assert.ok(popup.includes("document.addEventListener('pointerdown'"));
  assert.ok(popup.includes('e.target instanceof HTMLDialogElement'));
  const click=popup.slice(popup.indexOf("document.addEventListener('click'"),popup.indexOf('/* touch screens'));
  assert.match(click,/!d\.open\|\|d!==down/);
  assert.match(click,/e\.clientX>=r\.left&&e\.clientX<=r\.right&&e\.clientY>=r\.top&&e\.clientY<=r\.bottom/);
  assert.match(click,/d\.close\(\)/);
});

test('mobile dialog focus handling uses a shared service without patching the native prototype',()=>{
  assert.match(popup,/window\\.ShelfDialogs=Object\\.freeze\\(/);
  assert.match(popup,/showModal\\(dialog\\)/);
  assert.match(popup,/dialog\\.showModal\\(\\)/);
  assert.match(popup,/active\\.blur\\(\\)/);
  assert.match(popup,/setTimeout\\(off,120\\)/);
  assert.doesNotMatch(popup,/HTMLDialogElement\\.prototype\\.showModal\\s*=/);
  for(const file of ['js/02-storage-sync.js','js/03-library-render.js','js/04-import-export.js','js/08-anilist-backup-reminder.js','js/12-arena.js','js/14-studio-trackers.js','js/15-covers-find-dialog.js']) {
    const source=read(file);
    assert.match(source,/window\\.ShelfDialogs\\.showModal\\(/,file+' should use the shared service');
    assert.doesNotMatch(source,/\\.showModal\\(\\)/,file+' should not bypass the shared service');
  }
});
test('visual viewport keyboard variables are updated from the same viewport source used by floating windows',()=>{
  assert.match(popup,/--vvh',vv\.height\+'px'/);
  assert.match(popup,/--vvt',vv\.offsetTop\+'px'/);
  const windowManager=read('js/22-window-manager.js');
  assert.match(windowManager,/offsetLeft/);
  assert.match(windowManager,/offsetTop/);
  assert.ok(windowManager.includes("vv.addEventListener('resize', scheduleReflow"));
});

test('Settings Escape handling stops propagation before the global floating-panel Escape handler',()=>{
  const start=settings.indexOf("dlg.addEventListener('keydown'");
  const end=settings.indexOf("dlg.addEventListener('close'",start);
  const handler=settings.slice(start,end);
  assert.match(handler,/e\.stopPropagation\(\)/);
  assert.match(handler,/dlg\.close\(\)/);
  const globalEscape=ui.slice(ui.indexOf("document.addEventListener('keydown'"));
  assert.match(globalEscape,/if\(e\.key!=='Escape'\)\s*return/);
  assert.match(globalEscape,/closeMore\(\)/);
});

test('novel search capture deliberately owns the AniList dialog event before the generic handler',()=>{
  assert.match(novel,/document\.addEventListener\('click',[\s\S]*?e\.stopImmediatePropagation\(\); e\.preventDefault\(\)/);
  assert.match(novel,/dlg\.addEventListener\('submit',[\s\S]*?e\.stopImmediatePropagation\(\); e\.preventDefault\(\)/);
  assert.match(novel,/dlg\.addEventListener\('click',[\s\S]*?e\.stopImmediatePropagation\(\)/);
});
