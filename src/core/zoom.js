// Phones: the page must never zoom (a double tap or a pinch on the game would leave it zoomed, with no gesture left to get back).
// Three layers, because iOS ignores user-scalable=no: the stylesheet (touch-action), this guard on double taps and pinches,
// and a way out if the page is zoomed anyway (the gestures are given back until the scale is 1 again, and the viewport is re-applied).
export function guardZoom(doc = document, win = window) {
  const vv = win.visualViewport, meta = doc.querySelector('meta[name=viewport]'), base = meta ? meta.content : '', root = doc.documentElement;
  const zoomed = () => !!vv && vv.scale > 1.02; let last = 0, lx = 0, ly = 0, asked = 0, timer = 0;
  // a second tap at the same place within a third of a second is what the browser turns into a zoom: it is cancelled, and the tap still
  // presses the button under the finger (cancelling it also cancels the click the browser would have sent)
  doc.addEventListener('touchend', e => {
    const t = e.changedTouches && e.changedTouches[0]; if (!t || e.touches.length) return; const now = e.timeStamp, near = Math.hypot(t.clientX - lx, t.clientY - ly) < 48, dbl = now - last < 340 && near; last = now; lx = t.clientX; ly = t.clientY;
    if (!dbl || zoomed()) return; const el = e.target, tag = el && el.tagName; if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.cancelable) e.preventDefault(); const b = el && el.closest ? el.closest('button, a, [role=button]') : null; if (b && !b.disabled) b.click();
  }, { passive: false });
  // pinch (Safari sends its own events for it)
  for (const k of ['gesturestart', 'gesturechange', 'gestureend']) doc.addEventListener(k, e => { if (!zoomed() && e.cancelable) e.preventDefault(); }, { passive: false });
  doc.addEventListener('dblclick', e => { if (e.cancelable) e.preventDefault(); });
  // zoomed all the same (text field, accessibility zoom, an old tab): give the gestures back so the player can pinch or double tap out,
  // and ask the browser once to come back to scale 1
  const check = () => {
    const z = zoomed(); root.classList.toggle('zoomed', z); if (!z) { asked = 0; return; }
    const a = doc.activeElement; if (asked || !meta || (a && /INPUT|TEXTAREA/.test(a.tagName))) return; asked = 1;
    meta.content = 'width=device-width,initial-scale=1,minimum-scale=1,maximum-scale=1,viewport-fit=cover,user-scalable=no'; clearTimeout(timer); timer = setTimeout(() => { meta.content = base; }, 400);
  };
  if (vv) { vv.addEventListener('resize', check); vv.addEventListener('scroll', check); } win.addEventListener('orientationchange', () => setTimeout(check, 300)); check();
  return { zoomed, check };
}
