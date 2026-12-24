/* Manhwa shelf - Pop-ups: tap-outside close, keyboard handling on touch screens */
(() => {
  /* tap the dimmed background to close any pop-up */
  let down=null;
  document.addEventListener('pointerdown',e => { down=e.target instanceof HTMLDialogElement? e.target:null },true);
  document.addEventListener('click',e => {
    const d=e.target;
    if(!(d instanceof HTMLDialogElement)||!d.open||d!==down) return;
    const r=d.getBoundingClientRect();
    if(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom) return;
    d.close()
  },true);

  /* Mobile focus handling is shared explicitly; native dialog methods remain untouched. */
  const coarse=() => matchMedia('(pointer:coarse)').matches;
  window.ShelfDialogs=Object.freeze({
    showModal(dialog) {
      if(!(dialog instanceof HTMLDialogElement)) throw new TypeError('A native dialog element is required.');
      if(dialog.open) return;
      if(coarse()) { dialog.setAttribute('tabindex','-1'); dialog.setAttribute('autofocus','') }
      const result=dialog.showModal();
      if(coarse()) {
        const off=() => { const active=document.activeElement; if(active&&dialog.contains(active)&&/^(INPUT|TEXTAREA)$/.test(active.tagName)) active.blur() };
        off(); setTimeout(off,0); setTimeout(off,120)
      }
      return result
    }
  });

  /* keyboard up: shrink and pin the pop-up to the visible area */
  const vv=window.visualViewport;
  if(vv) {
    const root=document.documentElement;
    const upd=() => {
      root.style.setProperty('--vvh',vv.height+'px');
      root.style.setProperty('--vvt',vv.offsetTop+'px');
      root.classList.toggle('kb-open',window.innerHeight-vv.height>120&&!!document.querySelector('dialog[open]'))
    };
    vv.addEventListener('resize',upd);
    vv.addEventListener('scroll',upd);
    document.addEventListener('focusin',e => {
      if(e.target.closest&&e.target.closest('dialog[open]')) setTimeout(() => { upd(); try { e.target.scrollIntoView({ block: 'nearest' }) } catch(_) {} },350)
    });
    document.addEventListener('close',() => setTimeout(upd,50),true)
  }
})();
