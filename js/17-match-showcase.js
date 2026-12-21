/* Manhwa shelf - Page background and effect follow the selected showcase image */
/* Match showcase: the page background, and the chosen effect, follow the image selected in the showcase */
const PGM=(() => {
  const css=document.createElement('style'),sty=document.createElement('style'),L=document.createElement('div');
  css.id='pgm_base';
  css.textContent=`#pgbg{position:fixed;inset:0;z-index:-1;pointer-events:none;display:none;transition:--color-primary .8s,--color-secondary .8s,--color-accent .8s,--color-highlight .8s,--bg-base .8s}
html.pgm #pgbg{display:block}
#pgbg::after{content:"";position:absolute;inset:0;pointer-events:none;background:rgba(0,0,0,.1)}
html.pgm body{background:transparent!important}
html.pgm #nav{background:color-mix(in srgb,var(--bg) 72%,transparent)!important;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
html.pgm .main{background:transparent!important}
/* merge: with Match showcase on, the showcase has no backdrop of its own; the page background shows straight through it */
html.pgm .scbg,html.pgm .scbg.sctb{background:none!important;background-color:transparent!important}
html.pgm .scbg::before{display:none!important}
html.pgm .scbg>i,html.pgm .scbg>.wisp{display:none!important}
html.pgm .scs{background:transparent!important;border-color:transparent!important;box-shadow:none!important}
html.pgm .scbg::after{background:linear-gradient(180deg,rgba(0,0,0,.26),rgba(0,0,0,0))!important}
.um-hint{margin:6px 0 10px;font-size:12px;color:var(--t2)}
html.pgm{accent-color:var(--acc)}
html.pgm ::selection{background:color-mix(in srgb,var(--acc) 40%,transparent)}
html.pgm :focus-visible{outline:2px solid var(--acc)!important;outline-offset:2px}
html.pgm input,html.pgm textarea{caret-color:var(--acc)}
html.pgm #add,html.pgm .main2,html.pgm .pick.on .ck,html.pgm .sx .reviewbox .ract button.post{background:var(--acc2)!important;border-color:var(--acc2)!important;color:var(--acc2-on)!important}
html.pgm #add:hover{background:color-mix(in srgb,var(--acc2) 82%,#fff)!important;color:var(--acc2-on)!important}
html.pgm .seg button[aria-pressed=true]{background:color-mix(in srgb,var(--acc) 18%,transparent)!important;color:var(--acc)!important;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--acc) 50%,transparent)!important}
html.pgm #tabs button[aria-pressed=true]:not(.rt){background:var(--sec-act)!important;color:var(--sec-act-on)!important;box-shadow:inset 0 0 0 1px var(--sec-line)!important}
html.pgm .sctabs button[aria-pressed="true"]{border-color:var(--acc);color:var(--acc)}
html.pgm .nums>div,html.pgm .ins>div{background:var(--sec-card)!important;border-color:var(--sec-line)!important}
html.pgm .nums span,html.pgm .ins h3{color:var(--sec-text)!important}
html.pgm .tile{background:color-mix(in srgb,var(--acc2) 22%,transparent)!important;color:var(--acc)!important}
html.pgm .lnk{color:var(--acc)}
@media (prefers-reduced-motion:reduce){#pgbg[data-t="4"],#pgbg[data-t="5"]{animation:none!important}}`;
  sty.id='pgm_vars';
  L.id='pgbg';
  L.className='sctb';
  L.setAttribute('aria-hidden','true');
  document.head.append(css,sty);
  document.body.prepend(L);
  /* retire the old fixed sunset page background: anyone who had it selected goes back to theme colours */
  try { if(localStorage.getItem('shelf.ui.match')==='fs') localStorage.setItem('shelf.ui.match','off') } catch(_) { }
  const mode=() => { try { return localStorage.getItem('shelf.ui.match')||'off' } catch(_) { return 'off' } },
    on=() => mode()==='on';
  const tokens=() => {
    if(typeof SCP!=='undefined'&&SCP.tok) return SCP.tok;
    try { const q=JSON.parse(localStorage.getItem('shelf.sc.last')); if(q&&q.primary) return scTokens(q) } catch(_) { }
    return null
  };
  function sync() {
    const T=tokens(),act=on()&&!!T,root=document.documentElement;
    root.classList.toggle('pgm',act);
    if(!act) { sty.textContent=''; return }
    for(const k in T) L.style.setProperty(k,T[k]);
    L.dataset.t=String(typeof SCP!=='undefined'? SCP.tpl:3);
    const b=T['--bg-base'],pr=T['--color-primary'],se=T['--color-secondary'],ac=T['--color-accent'],hi=T['--color-highlight'],
      cr=(x,y) => typeof scCr==='function'? scCr(x,y):4.5,
      txt=c => cr(c,'#ffffff')>=cr(c,'#1a1c22')? '#ffffff':'#1a1c22',
      ensure=(c,bg,min) => { let x=c; for(let i=0;i<10&&cr(x,bg)<min;i++) x=scMix(x,'#ffffff',.15); return x },
      surf=scMix(b,pr,.14),line=scMix(b,pr,.3),card=scMix(surf,se,.28),tabBg=scMix(surf,se,.55),fill=ensure(ac,b,3),
      v={ '--bg': b,'--surf': surf,'--well': scMix(b,'#000000',.25),'--line': line,'--ln': line,'--acc': ensure(hi,surf,4.5),'--acc2': fill,'--acc2-on': txt(fill),'--sec-card': card,'--sec-line': scMix(line,se,.55),'--sec-text': ensure(scMix(se,'#ffffff',.4),card,4.5),'--sec-act': tabBg,'--sec-act-on': txt(tabBg),'--t1': '#F1F5F9','--tx': '#e6e9ec','--t2': scMix('#ffffff',b,.32),'--t3': scMix('#ffffff',b,.5) };
    sty.textContent=`:root,body,.sx,.th,.cm{${Object.entries(v).map(([k,x]) => k+':'+x+'!important').join(';')};color-scheme:dark}html.pgm{background:${b}!important}`;
    document.head.append(css,sty)
  }
  return { sync,on }
})();
window.PGM=PGM;
(() => {
  const a0=scApply;
  scApply=function() { const r=a0.apply(this,arguments); PGM.sync(); return r };
  const t0=scSetTpl;
  scSetTpl=function() { const r=t0.apply(this,arguments); PGM.sync(); return r };
  PGM.sync()
})();
