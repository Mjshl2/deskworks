'use strict';
// Stands in for the Windows program behind the page: the same swell.call and swell.on, answered by the Android app.
const INSET = { t: 0, b: 0 }, realDpr = window.devicePixelRatio || 1;
{
  const H = {}, wait = new Map(), ready = new Promise(r => addEventListener('load', r)); let n = 0;
  // phone screens are so fine that drawing every point would only cost battery
  Object.defineProperty(window, 'devicePixelRatio', { get: () => Math.min(realDpr, 2) });
  window.swell = {
    call: async (c, ...a) => { if (c === 'init') await ready; if (!window.Native) return null; const v = await new Promise(r => { const id = ++n; wait.set(id, r); Native.call(id, c, JSON.stringify(a)); });
      if (c === 'init' && v && v.state && v.state.phoneV !== 2) { v.state.phoneV = 2; const s = v.state.S; if (s && s.level > 82 && s.level < 100) s.level = 80; } // 0.1 hid the surface behind the search box
      return v; },
    on: (c, f) => { (H[c] ||= []).push(f); },
  };
  window.fromApp = { reply: (id, v) => { const r = wait.get(id); wait.delete(id); if (r) r(v); }, send: (c, v) => { for (const f of H[c] || []) f(v); } };
}
