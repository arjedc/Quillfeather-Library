// the hall looks best with a phone on its side. Android lets a page turn itself, but only full screen and only after a
// tap, so the first tap does it. An iPhone never lets a page do it, so there we ask
export function sideways() {
  const el = document.querySelector('#sideways'), up = matchMedia('(orientation: portrait)'), phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600; if (!phone) return;
  const typing = () => document.activeElement?.matches('input, textarea, select'); let done = false; const ask = () => { el.hidden = done || !up.matches; };
  document.querySelector('#s-stay').onclick = () => { done = true; ask(); try { screen.orientation.unlock(); if (document.fullscreenElement) document.exitFullscreen(); } catch {} };
  up.addEventListener('change', () => { if (!el.hidden || (!can && !typing())) ask(); });
  const page = document.documentElement, can = !!(page.requestFullscreen && screen.orientation?.lock); if (!can) { ask(); return; }
  const turn = async (e) => {
    if (e.target.closest?.('input, select, textarea, #s-stay')) return; removeEventListener('click', turn, true);
    try { if (!document.fullscreenElement) await page.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation.lock('landscape'); } catch { ask(); }
  }; addEventListener('click', turn, true);
}
