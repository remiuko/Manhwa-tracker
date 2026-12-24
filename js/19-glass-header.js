/* Manhwa shelf - Search icon, showcase arrows, glass border tint */
(() => {
  /* real magnifier icon in the search bar */
  const sp=document.querySelector('#nav .sch>span');
  if(sp) sp.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>';
  /* showcase prev / next arrows */
  const st=document.getElementById('sc_stage');
  if(st&&!st.querySelector('.scarr')) {
    [['l','‹',-1,'Previous image'],['r','›',1,'Next image']].forEach(([c,t,d,l]) => {
      const b=document.createElement('button'); b.type='button'; b.className='scarr '+c; b.textContent=t; b.setAttribute('aria-label',l);
      ['pointerdown','mousedown','touchstart'].forEach(ev => b.addEventListener(ev,e => e.stopPropagation(),{ passive: true }));
      b.addEventListener('click',e => { e.stopPropagation(); window.ShelfShowcase?.navigate(d) });
      st.appendChild(b)
    })
  }
  /* glass border tint follows the selected image's highlight colour when the page matches the showcase */
  const tint=(tokens=window.ShelfShowcase?.getPaletteTokens()) => {
    const root=document.documentElement;
    if(root.classList.contains('pgm')&&tokens) root.style.setProperty('--glass-tint',tokens['--color-highlight']); else root.style.removeProperty('--glass-tint')
  };
  window.addEventListener('shelf:showcasechange',e=>tint(e.detail?.tokens));
  tint()
})();
