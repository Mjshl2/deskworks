'use strict';
// The same scene and toys as the home screen, with nothing in front: for the live wallpaper.
let S = { ...DEF }, wx = null, scene, front, toys, tide, showing = false, raf = 0, last = 0, pic = '';
const $ = s => document.querySelector(s);
function take(m) {
  const own = (m.state || {}).S || {}; S = { ...DEF }; for (const k in DEF) if (typeof own[k] === typeof DEF[k]) S[k] = own[k];
  S.sound = false; if (S.scene === 'none') S.opacity = Math.max(S.opacity, .96); // there is nothing behind a wallpaper to look through to
  swell.call('colors', seeds(S).join()); wx = m.wx && m.wx.zip === S.zip ? m.wx : null; weatherGoal();
  if (S.picture && S.picture !== pic) { pic = S.picture; const i = new Image(); i.onload = () => scene.setPic(i); i.src = pic; }
  fit();
}
function party() { if (!S.party) return; const l = LOOKS[partyStep() % LOOKS.length][1]; for (const k of LOOK) S[k] = k in l ? l[k] : k === 'picture' ? S[k] : DEF[k]; S.party = true; }
function fit() { const w = innerWidth, h = innerHeight; if (!w || !h) return; scene.resize(w, h, Math.min(.6, S.res)); front.resize(w, h); toys.resize(w, h); tide.resize(w, 84); }
function frame(ts) {
  raf = showing ? requestAnimationFrame(frame) : 0; if (last && ts - last < 1000 / 32) return; const dt = last ? Math.min((ts - last) / 1000, .05) : .016; last = ts;
  RS = S.ripSize; env.snapR = [0, 0, innerWidth, innerHeight]; easeEnv(dt); const E = scene.hold(eff(), env); scene.draw(dt, E, env); toys.draw(dt, E); tide.draw(dt, E, scene.col); front.draw(dt, E, env, []);
}
swell.on('state', take);
swell.on('show', v => { showing = v; last = 0; if (v) { weatherGoal(); if (!raf) raf = requestAnimationFrame(frame); } });
swell.on('tap', ([x, y]) => { toys.click(x, y); tide.touch(x, innerHeight - y); if (!S.ripples) return; if (S.water) wave(scene, front, x, y); else scene.ripple(x, innerHeight - y, 1); });
// a finger drawn across it leaves a wake
swell.on('stir', ([x, y]) => { tide.touch(x, innerHeight - y, .4); if (!S.ripples) return; if (S.water) wave(scene, front, x, y, .2); else scene.ripple(x, innerHeight - y, .4); });
(async () => {
  scene = new Scene($('#back')); scene.fader = $('#fade'); front = new Front($('#front'), scene); toys = new Toys($('#toys'), scene, false); tide = new Tide($('#tide')); phoneWaves(scene.water);
  take(await swell.call('init') || {}); easeEnv(0, true); scene.water.step(.016, S); addEventListener('resize', fit); setInterval(() => { party(); weatherGoal(); }, 1000); swell.call('ready');
})();
