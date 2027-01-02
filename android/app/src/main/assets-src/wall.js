'use strict';
// The same scene and toys as the home screen, with nothing in front: for the live wallpaper.
let S = { ...DEF }, wx = null, scene, front, toys, showing = false, raf = 0, last = 0, pic = '';
const $ = s => document.querySelector(s);
function take(m) {
  const own = (m.state || {}).S || {}; S = { ...DEF }; for (const k in DEF) if (typeof own[k] === typeof DEF[k]) S[k] = own[k];
  S.sound = false; if (S.scene === 'none') S.opacity = Math.max(S.opacity, .96); // there is nothing behind a wallpaper to look through to
  wx = m.wx && m.wx.zip === S.zip ? m.wx : null; weatherGoal();
  if (S.picture && S.picture !== pic) { pic = S.picture; const i = new Image(); i.onload = () => scene.setPic(i); i.src = pic; }
  fit();
}
function party() { if (!S.party) return; const l = LOOKS[partyStep() % LOOKS.length][1]; for (const k of LOOK) S[k] = k in l ? l[k] : k === 'picture' ? S[k] : DEF[k]; S.party = true; }
function fit() { const w = innerWidth, h = innerHeight; if (!w || !h) return; scene.resize(w, h, Math.min(.6, S.res)); front.resize(w, h); toys.resize(w, h); }
function frame(ts) {
  raf = showing ? requestAnimationFrame(frame) : 0; if (last && ts - last < 1000 / 32) return; const dt = last ? Math.min((ts - last) / 1000, .05) : .016; last = ts;
  env.snapR = [0, 0, innerWidth, innerHeight]; easeEnv(dt); const E = scene.hold(eff(), env); scene.draw(dt, E, env); toys.draw(dt, E); front.draw(dt, E, env, []);
}
swell.on('state', take);
swell.on('show', v => { showing = v; last = 0; if (v) { weatherGoal(); if (!raf) raf = requestAnimationFrame(frame); } });
swell.on('tap', ([x, y]) => { toys.click(x, y); if (!S.ripples) return; const h = innerHeight, w = scene.water, top = h - w.height(x); if (S.water && Math.abs(y - top) < 46) { w.tap(x, -170, 26); front.burst(x, 16, 230); } scene.ripple(x, h - y, 1); });
(async () => {
  scene = new Scene($('#back')); scene.fader = $('#fade'); front = new Front($('#front'), scene); toys = new Toys($('#toys'), scene, false);
  take(await swell.call('init') || {}); easeEnv(0, true); scene.water.step(.016, S); addEventListener('resize', fit); setInterval(() => { party(); weatherGoal(); }, 1000); swell.call('ready');
})();
