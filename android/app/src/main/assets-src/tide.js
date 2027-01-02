'use strict';
// The water of Swell's taskbar, for a phone: waves along the bottom of every look that has no water of its own.
// Waves are made for a wide screen; on a narrow one they are shorter and a little higher, or there would only be a slope to see.
const phoneWaves = w => { const was = w.step; w.step = function (dt, S) { const n = Math.max(.55, Math.min(1, this.W / 760)); was.call(this, dt, { ...S, waveLength: S.waveLength * n, waveHeight: S.waveHeight * (1 + (1 - n) * 1.3) }); this.S = S; }; return w; };
// the colors of a look: its water's when it has some or it is a holiday, otherwise they come from its accent
function tideColors(E, col) { const C = col || { shallow: hex(E.shallow), deep: hex(E.deep), accent: hex(E.accent) }; if (E.water || holiday(E) || E.shift !== 'off') return [C.shallow, C.deep]; const a = C.accent; return [a.map(v => v * .78), a.map(v => v * .30)]; }
// A finger is wider than a mouse pointer and covers what it touches, so what it stirs has to be bigger. Wherever it comes down, the surface above or below it answers.
function wave(scene, front, x, y, s = 1) {
  const w = scene.water, d = y - (scene.H - w.height(clamp(x, 0, scene.W))), near = Math.abs(d) < 60; w.poke(x, (near ? -420 : -460 * Math.exp(-Math.abs(d) / 600)) * s, near ? 30 : 84); if (near) front.burst(x, 22 * s, 260); if (d > -20) scene.ripple(x, scene.H - y, s);
}
// what the phone's own theme is made from: three colors that stay put as long as the look does
function seeds(S) { const E = withHol(S); if (E.party) return ['#ff5e9e', '#6a4fd0', '#ffd84d']; if (E.scene === 'waves') return [E.c1, E.c2, E.c3]; if (E.water || holiday(S)) return [E.shallow, E.deep, E.accent]; return [E.accent, '#' + hex(E.accent).map(v => Math.round(v * 110).toString(16).padStart(2, '0')).join(''), E.accent]; }
const ink = (c, a) => `rgba(${c.map(v => Math.round(clamp(v, 0, 1) * 255))},${a})`;
class Tide {
  constructor(cv) { this.cv = cv; this.c = cv.getContext('2d'); this.w = phoneWaves(new Water()); this.a = 0; }
  // room: how far up from the bottom the water stands
  resize(W, room) { const d = this.d = window.devicePixelRatio || 1; this.room = room; this.W = W; this.H = room + 46; this.w.resize(W, this.H); this.cv.style.height = this.H + 'px'; this.cv.width = Math.round(W * d); this.cv.height = Math.round(this.H * d); }
  touch(x, up, s = 1) { this.w.poke(clamp(x, 0, this.W), up < this.H + 60 ? -700 * s : -330 * s, 30); } // up: how high above the bottom the finger came down
  draw(dt, E, col) {
    const on = E.tide && !E.water; this.a = clamp(this.a + (on ? dt : -dt) * 2, 0, 1); this.cv.hidden = !this.a; if (!this.a || !this.W) return;
    const c = this.c, W = this.W, H = this.H, w = this.w, [hi, lo] = tideColors(E, col); w.step(dt, { ...E, level: this.room * this.a / H * 100, waveHeight: 7, waveLength: 420, waterSpeed: .9, chop: .6, wavePattern: E.wavePattern });
    c.setTransform(this.d, 0, 0, this.d, 0, 0); c.clearRect(0, 0, W, H);
    const top = (x, k) => H - w.height(Math.min(x, W)) + (k ? -7 + w.swell(x * .93 + 90, 1.9) * .9 : 0);
    for (const k of [1, 0]) { const g = c.createLinearGradient(0, H - this.room - 10, 0, H); g.addColorStop(0, ink(hi, k ? .38 : .74)); g.addColorStop(1, ink(lo, k ? .5 : .9)); c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 6; x += 6) c.lineTo(x, top(x, k)); c.lineTo(W, H); c.fillStyle = g; c.fill(); }
    c.beginPath(); for (let x = 0; x <= W + 6; x += 6) x ? c.lineTo(x, top(x, 0)) : c.moveTo(x, top(x, 0)); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.6; c.stroke();
    // light playing under the surface
    c.lineWidth = 1; for (let i = 1; i < 4; i++) { c.beginPath(); for (let x = 0; x <= W + 8; x += 8) { const y = top(x, 0) + i * 13 + w.swell(x * 1.4 + i * 70, i * 1.7) * .5; x ? c.lineTo(x, y) : c.moveTo(x, y); } c.strokeStyle = `rgba(255,255,255,${.17 - i * .04})`; c.stroke(); }
  }
}
