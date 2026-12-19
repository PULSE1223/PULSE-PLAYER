(() => {
  const tv = /AFT[A-Z0-9]+|Android TV|GoogleTV|Fire TV|SmartTV|PulseTV/i.test(navigator.userAgent);
  if (tv) document.documentElement.classList.add('tv');
  const selectors = 'button,input,select,.it,.pc,.ep';
  const video = document.querySelector('#v');
  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');
  if (tv) {
    const fullscreen = document.querySelector('#tv-fullscreen');
    fullscreen.hidden = false;
    fullscreen.onclick = () => {
      if (document.fullscreenElement) document.exitFullscreen?.();
      else {
        const active = document.querySelector('.multi-tile.selected video') || video;
        if (active.requestFullscreen) active.requestFullscreen().catch(() => {});
        else active.webkitEnterFullscreen?.();
      }
    };
  }
  function prepare() {
    document.querySelectorAll('.it,.pc,.ep').forEach(el => {
      if (!el.hasAttribute('tabindex')) el.tabIndex = 0;
    });
    if (tv && (document.activeElement === document.body || !visible(document.activeElement))) {
      [...document.querySelectorAll(selectors)].find(visible)?.focus();
    }
  }
  new MutationObserver(prepare).observe(document.body, { childList: true, subtree: true });
  prepare();
  if (tv) document.addEventListener('click', () => setTimeout(prepare, 0));
  function visible(el) {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && !el.disabled && getComputedStyle(el).visibility !== 'hidden';
  }
  function move(key) {
    const all = [...document.querySelectorAll(selectors)].filter(visible);
    const active = document.activeElement;
    if (!all.includes(active)) { all[0]?.focus(); return; }
    const a = active.getBoundingClientRect(), ax = a.x+a.width/2, ay = a.y+a.height/2;
    const horizontal = key === 'ArrowLeft' || key === 'ArrowRight';
    const sign = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1;
    let best = null, score = Infinity;
    for (const el of all) {
      if (el === active) continue;
      const r=el.getBoundingClientRect(), dx=r.x+r.width/2-ax, dy=r.y+r.height/2-ay;
      const forward=(horizontal?dx:dy)*sign, cross=Math.abs(horizontal?dy:dx);
      if (forward < 4) continue;
      const s=forward+cross*3;
      if (s<score) {score=s;best=el;}
    }
    best?.focus();
  }
  window.PulseBack = () => {
    const modal = document.querySelector('#modal'), dlg = document.querySelector('#dlg');
    if (!dlg.classList.contains('hide')) {dlg.classList.add('hide'); return true;}
    if (!modal.classList.contains('hide')) {modal.classList.add('hide'); return true;}
    if (!document.querySelector('#app').classList.contains('hide') ||
        !document.querySelector('#set').classList.contains('hide')) {
      document.querySelector('#hm').click(); // app home handler
      return true;
    }
    return false;
  };
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' || e.key === 'BrowserBack' || e.key === 'GoBack') {
      if (window.PulseBack()) e.preventDefault();
    } else if (tv && e.key.startsWith('Arrow') && document.activeElement?.tagName !== 'INPUT') {
      e.preventDefault(); move(e.key);
    } else if (e.key === 'Enter' && document.activeElement?.matches('.it,.pc,.ep')) {
      e.preventDefault(); document.activeElement.click();
    }
  });
})();
