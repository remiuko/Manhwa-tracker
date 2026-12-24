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
  assert.ok(popup.includes('window.ShelfDialogs=Object.freeze('));
  assert.ok(popup.includes('showModal(dialog)'));
  assert.ok(popup.includes('dialog.showModal()'));
  assert.ok(popup.includes('active.blur()'));
  assert.ok(popup.includes('setTimeout(off,120)'));
  assert.ok(!popup.includes('HTMLDialogElement.prototype.showModal='));
  for(const file of ['js/02-storage-sync.js','js/03-library-render.js','js/04-import-export.js','js/08-anilist-backup-reminder.js','js/12-arena.js','js/14-studio-trackers.js','js/15-covers-find-dialog.js']) {
    const source=read(file);
    assert.ok(source.includes('window.ShelfDialogs.showModal('),file+' should use the shared service');
    assert.ok(!source.includes('.showModal()'),file+' should not bypass the shared service');
  }
});
test('feature modules subscribe to library lifecycle events instead of replacing shared functions',()=>{
  const storage=read('js/02-storage-sync.js');
  const reminders=read('js/08-anilist-backup-reminder.js');
  const announce=read('js/11-announce-undo-titlepage.js');
  const novel=read('js/15-covers-find-dialog.js');
  assert.ok(storage.includes("new Event('shelf:librarysave')"));
  assert.ok(storage.includes("new Event('shelf:syncui')"));
  assert.ok(reminders.includes("addEventListener('shelf:librarysave'"));
  assert.ok(reminders.includes("addEventListener('shelf:libraryrendered'"));
  assert.ok(announce.includes("addEventListener('shelf:librarysave'"));
  assert.ok(novel.includes("addEventListener('shelf:syncui'"));
  assert.ok(novel.includes("addEventListener('shelf:libraryrendered'"));
  for(const source of [reminders,announce,novel]) {
    assert.ok(!source.includes('save=function'));
    assert.ok(!source.includes('draw=function'));
    assert.ok(!source.includes('syncUI=function'));
  }
});

test('visual viewport keyboard variables are updated from the same viewport source used by floating windows',()=>{
  assert.match(popup,/--vvh',vv\.height\+'px'/);
  assert.match(popup,/--vvt',vv\.offsetTop\+'px'/);
  const windowManager=read('js/22-window-manager.js');
  assert.match(windowManager,/offsetLeft/);
  assert.match(windowManager,/offsetTop/);
  assert.ok(windowManager.includes("vv.addEventListener('resize', scheduleReflow"));
  assert.ok(windowManager.includes("shelf_wmx_nx_left_v1"));
  assert.ok(windowManager.includes('delete saved.nx_customizer'));
  assert.ok(windowManager.includes('obsolete saved position once'));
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

test('annual reading insights subscribe to the explicit insights-rendered lifecycle event',()=>{
  const renderer=read('js/03-library-render.js');
  const reminder=read('js/08-anilist-backup-reminder.js');
  assert.ok(renderer.includes("new Event('shelf:insightsrendered')"));
  assert.ok(reminder.includes("addEventListener('shelf:insightsrendered',renderAnnualInsights)"));
  assert.ok(!reminder.includes('insights=function'));
});
