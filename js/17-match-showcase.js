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
      t2=scMix('#e2e8f0',b,.22),t3=scMix('#cbd5e1',b,.36),
      v={ '--bg': b,'--surf': surf,'--well': scMix(b,'#000000',.25),'--line': line,'--ln': line,'--acc': ensure(hi,surf,4.5),'--acc2': fill,'--acc2-on': txt(fill),'--sec-card': card,'--sec-line': scMix(line,se,.55),'--sec-text': ensure(scMix(se,'#ffffff',.4),card,4.5),'--sec-act': tabBg,'--sec-act-on': txt(tabBg),'--t1': '#F1F5F9','--tx': '#e6e9ec','--t2': t2,'--t3': t3 };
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

/* ---- back_to_library ---- */
/* Add matching "← Library" buttons to Profile (#me), Data/Settings (#dp), and Settings modal (#um_dlg) */
(() => {
  function goLibrary() {
    try {
      const um = document.getElementById('um_dlg');
      if (um && um.open && typeof um.close === 'function') um.close();
    } catch (_) {}
    try {
      const pBack = document.querySelector('#page > .back');
      if (pBack && typeof pBack.click === 'function') {
        pBack.click();
      }
    } catch (_) {}
    try {
      if (typeof show === 'function') {
        show('lib');
        return;
      }
      if (typeof go === 'function') {
        go('lib');
        return;
      }
    } catch (_) {}
    const lib = document.getElementById('lib');
    const me = document.getElementById('me');
    const dp = document.getElementById('dp');
    const page = document.getElementById('page');
    if (me) me.hidden = true;
    if (dp) dp.hidden = true;
    if (page) page.hidden = true;
    if (lib) lib.hidden = false;
    try {
      if (location.hash && location.hash !== '#lib') {
        history.replaceState(null, '', '#lib');
      }
    } catch (_) {}
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function makeBackBtn(extraClass) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'back' + (extraClass ? ' ' + extraClass : '');
    b.textContent = '← Library';
    b.setAttribute('aria-label', 'Back to Library');
    b.addEventListener('click', goLibrary);
    return b;
  }

  function ensureBackButtons() {
    const me = document.getElementById('me');
    if (me && !me.querySelector(':scope > .back')) {
      me.prepend(makeBackBtn('me-lib-back'));
    }
    const dp = document.getElementById('dp');
    if (dp && !dp.querySelector(':scope > .back')) {
      dp.prepend(makeBackBtn('dp-lib-back'));
    }
    const um = document.getElementById('um_dlg');
    if (um) {
      const hdr = um.querySelector('header');
      if (hdr && !hdr.querySelector('.um-lib-back')) {
        hdr.prepend(makeBackBtn('um-lib-back'));
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ensureBackButtons);
  } else {
    ensureBackButtons();
  }
  const mo = new MutationObserver(ensureBackButtons);
  mo.observe(document.body, { childList: true, subtree: true });
})();

/* ---- review_dropdown_expand ---- */
/* Ensure title-page rating/review dropdowns expand to show the full posted review */
(() => {
  function expandReviewDropdowns(root = document) {
    const page = root.getElementById ? root.getElementById('page') : document.getElementById('page');
    if (!page) return;

    page.querySelectorAll('details').forEach((d) => {
      if (d.closest('.rv, .reviewbox, .sx, .cmt') || d.matches('.rv-dd, .dsc')) {
        if (d.hasAttribute('data-user-closed')) return;
        d.open = true;
      }
    });

    page.querySelectorAll('.rv, .reviewbox, .rv-item, .rv-dd').forEach((el) => {
      el.style.maxHeight = 'none';
      el.style.overflow = 'visible';
      el.querySelectorAll('p, div, section, article, span').forEach((node) => {
        const cs = getComputedStyle(node);
        if (
          cs.webkitLineClamp !== 'none' ||
          cs.textOverflow === 'ellipsis' ||
          (cs.overflow === 'hidden' && node.scrollHeight > node.clientHeight + 2 && !node.closest('dialog, .pop'))
        ) {
          node.style.maxHeight = 'none';
          node.style.height = 'auto';
          node.style.webkitLineClamp = 'unset';
          node.style.overflow = 'visible';
          node.style.textOverflow = 'clip';
        }
      });
    });
  }

  document.addEventListener('click', (e) => {
    const sum = e.target.closest('#page summary, #page [data-rv-toggle], #page .rv-toggle, #page .more-btn');
    if (!sum) return;
    const details = sum.closest('details');
    if (details && details.open) {
      details.setAttribute('data-user-closed', '1');
    } else if (details) {
      details.removeAttribute('data-user-closed');
    }
    requestAnimationFrame(() => expandReviewDropdowns(document));
  }, true);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => expandReviewDropdowns(document));
  } else {
    expandReviewDropdowns(document);
  }
  const mo = new MutationObserver(() => expandReviewDropdowns(document));
  mo.observe(document.body, { childList: true, subtree: true });
})();

/* ---- window_ux_v2 ---- */
/* Pointer Events + rAF-batched GPU transform dragging & 8-way resizing for Settings, Palette & floating panels */
(() => {
  const TARGETS = '#um_dlg, .fxp, .scsb, dialog.stu, #lay_dlg, #trk_dlg, #ar_dlg, #al_dlg, #dp_dlg, #au_dlg';
  const STORE_KEY = 'shelf.wx.geom.v1';
  const DIRS = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
  const MIN_W = 260, MIN_H = 180, PAD = 12;
  let zTop = 2147483120;

  const loadGeom = () => { try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch (_) { return {}; } };
  const saveGeom = (g) => { try { localStorage.setItem(STORE_KEY, JSON.stringify(g)); } catch (_) {} };
  const keyOf = (el) => el.id || el.className.split(' ').filter(Boolean).slice(0, 2).join('.');

  function clampRect(r) {
    const vw = window.innerWidth, vh = window.innerHeight;
    const w = Math.max(MIN_W, Math.min(r.w, vw - PAD * 2));
    const h = Math.max(MIN_H, Math.min(r.h, vh - PAD * 2));
    const x = Math.max(PAD - w + 120, Math.min(r.x, vw - 120));
    const y = Math.max(PAD, Math.min(r.y, vh - 48));
    return { x, y, w, h };
  }

  function applyRect(el, r) {
    el.style.left = '0px';
    el.style.top = '0px';
    el.style.width = r.w + 'px';
    el.style.height = r.h + 'px';
    el.style.transform = `translate3d(${Math.round(r.x)}px, ${Math.round(r.y)}px, 0)`;
  }

  function bringToFront(el) {
    document.querySelectorAll('.wx-active').forEach(n => n.classList.remove('wx-active'));
    el.classList.add('wx-active');
    el.style.zIndex = String(++zTop);
  }

  function initPanel(el) {
    if (el.dataset.wxInit === '1') return;
    el.dataset.wxInit = '1';
    el.classList.add('wx-ready');

    const k = keyOf(el);
    const saved = loadGeom()[k];
    const rect0 = el.getBoundingClientRect();
    let cur = clampRect(saved || {
      x: rect0.left || (window.innerWidth - Math.min(540, window.innerWidth - 32)) / 2,
      y: rect0.top || Math.max(48, (window.innerHeight - Math.min(520, window.innerHeight - 96)) / 2),
      w: rect0.width || Math.min(540, window.innerWidth - 32),
      h: rect0.height || Math.min(520, window.innerHeight - 96)
    });
    applyRect(el, cur);

    el.addEventListener('pointerdown', () => bringToFront(el), { passive: true });

    const handle = el.querySelector('header, .fxp-h, .scsb-h') || el.firstElementChild;
    if (handle) {
      handle.classList.add('wx-drag-handle');
      let dragging = false, raf = 0, sx = 0, sy = 0, start = cur;

      handle.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        if (e.target.closest('button, input, select, textarea, a, label')) return;
        dragging = true;
        bringToFront(el);
        handle.setPointerCapture(e.pointerId);
        sx = e.clientX; sy = e.clientY;
        start = { ...cur };
        document.documentElement.classList.add('wx-interacting');
        el.classList.add('wx-dragging');
        e.preventDefault();
      });

      handle.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const dx = e.clientX - sx, dy = e.clientY - sy;
        if (raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          cur = clampRect({ x: start.x + dx, y: start.y + dy, w: start.w, h: start.h });
          applyRect(el, cur);
        });
      });

      const endDrag = (e) => {
        if (!dragging) return;
        dragging = false;
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        document.documentElement.classList.remove('wx-interacting');
        el.classList.remove('wx-dragging');
        try { handle.releasePointerCapture(e.pointerId); } catch (_) {}
        const g = loadGeom(); g[k] = cur; saveGeom(g);
      };
      handle.addEventListener('pointerup', endDrag);
      handle.addEventListener('pointercancel', endDrag);

      // Double-click header to re-center (macOS / Figma pattern)
      handle.addEventListener('dblclick', (e) => {
        if (e.target.closest('button, input, select, textarea, a')) return;
        cur = clampRect({
          x: (window.innerWidth - cur.w) / 2,
          y: Math.max(40, (window.innerHeight - cur.h) / 2),
          w: cur.w,
          h: cur.h
        });
        applyRect(el, cur);
        const g = loadGeom(); g[k] = cur; saveGeom(g);
      });
    }

    // 8-way Pointer-Events resize handles
    DIRS.forEach((dir) => {
      const rz = document.createElement('div');
      rz.className = 'wx-rz';
      rz.dataset.dir = dir;
      el.appendChild(rz);

      let resizing = false, raf = 0, sx = 0, sy = 0, start = cur;
      rz.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        resizing = true;
        bringToFront(el);
        rz.setPointerCapture(e.pointerId);
        sx = e.clientX; sy = e.clientY;
        start = { ...cur };
        document.documentElement.classList.add('wx-interacting');
        el.classList.add('wx-resizing');
        e.stopPropagation();
        e.preventDefault();
      });

      rz.addEventListener('pointermove', (e) => {
        if (!resizing) return;
        const dx = e.clientX - sx, dy = e.clientY - sy;
        if (raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          let { x, y, w, h } = start;
          if (dir.includes('e')) w = Math.max(MIN_W, start.w + dx);
          if (dir.includes('s')) h = Math.max(MIN_H, start.h + dy);
          if (dir.includes('w')) {
            const nw = Math.max(MIN_W, start.w - dx);
            x = start.x + (start.w - nw);
            w = nw;
          }
          if (dir.includes('n')) {
            const nh = Math.max(MIN_H, start.h - dy);
            y = start.y + (start.h - nh);
            h = nh;
          }
          cur = clampRect({ x, y, w, h });
          applyRect(el, cur);
        });
      });

      const endRz = (e) => {
        if (!resizing) return;
        resizing = false;
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        document.documentElement.classList.remove('wx-interacting');
        el.classList.remove('wx-resizing');
        try { rz.releasePointerCapture(e.pointerId); } catch (_) {}
        const g = loadGeom(); g[k] = cur; saveGeom(g);
      };
      rz.addEventListener('pointerup', endRz);
      rz.addEventListener('pointercancel', endRz);
    });
  }

  function isPanelVisible(el) {
    if (el.tagName === 'DIALOG') return el.hasAttribute('open');
    if (el.hidden) return false;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    // Avoid capturing zero-size hidden popups/drawers as stray boxes
    if (el.classList.contains('fxp') || el.classList.contains('scsb')) {
      return el.classList.contains('on') || el.classList.contains('open') || el.hasAttribute('open');
    }
    return true;
  }

  function scan() {
    document.querySelectorAll(TARGETS).forEach((el) => {
      if (!isPanelVisible(el)) {
        if (el.dataset.wxInit === '1') {
          el.style.display = 'none';
        }
        return;
      }
      el.style.display = '';
      initPanel(el);
    });
  }

  window.addEventListener('resize', () => {
    document.querySelectorAll('.wx-ready').forEach((el) => {
      const k = keyOf(el);
      const r = el.getBoundingClientRect();
      const clamped = clampRect({ x: r.left, y: r.top, w: r.width, h: r.height });
      applyRect(el, clamped);
      const g = loadGeom(); g[k] = clamped; saveGeom(g);
    });
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan);
  else scan();
  new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
})();
