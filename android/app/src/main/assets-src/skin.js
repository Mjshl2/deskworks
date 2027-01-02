'use strict';
// Menus, folders and the Customize sheet wear the look: glass in its colors, with its waves running through.
const skins = new Set();
function skin(box) { let c = box.querySelector(':scope>.waves'); if (!c) { c = el('canvas', { className: 'waves' }); box.prepend(c); } skins.add(c); c.hidden = false; return box; }
let skinKey = '', kick = 0;
function drawSkins(dt) {
  const E = scene.held || S, [hi, lo] = tideColors(E, scene.col), key = ink(lo, 1) + ink(hi, 1); kick *= Math.exp(-dt * 1.6);
  if (key !== skinKey) { skinKey = key; const r = document.documentElement.style, l = lo[0] * .3 + lo[1] * .59 + lo[2] * .11, d = lo.map(v => v * Math.min(1, .13 / Math.max(.01, l))); r.setProperty('--skin', ink(d, .74)); r.setProperty('--skin2', ink(d.map(v => v * .55), .88)); r.setProperty('--edge', ink(mix(hi, [1, 1, 1], .25), .42)); r.setProperty('--glow', ink(mix(hi, [1, 1, 1], .2), 1)); }
  const t = scene.t;
  for (const cv of skins) {
    if (!cv.isConnected) { skins.delete(cv); continue; } const W = cv.offsetWidth, H = cv.offsetHeight; if (!W) continue; const d = devicePixelRatio, c = cv.getContext('2d'); if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); } c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H);
    for (let k = 0; k < 3; k++) { const y0 = H * (.38 + k * .17), a = H * .10 * (1 + kick), s = 1 - k * .22; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 6; x += 6) c.lineTo(x, y0 + a * (Math.sin(x * .021 / s + t * (1.1 + k * .35) + k * 2) + .45 * Math.sin(x * .047 - t * 1.5 + k))); c.lineTo(W, H); const g = c.createLinearGradient(0, y0 - a, 0, H); g.addColorStop(0, ink(hi, .30 - k * .05)); g.addColorStop(1, ink(hi, .04)); c.fillStyle = g; c.fill(); if (!k) { c.strokeStyle = ink(mix(hi, [1, 1, 1], .5), .5); c.lineWidth = 1.2; c.stroke(); } }
  }
}
{ const was = popup; popup = (e, items) => { was(e, items); skin(ctx); kick = 1.6; ctx.animate([{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 140, easing: 'ease-out' }); }; }
skin(panel); skin($('#toast'));
{ const was = toast; window.toast2 = m => { was(m); skin($('#toast')); }; }

// ---------- folders ----------
// A folder is a pin like any other, with the apps in it: { id: 'dir:…', kind: 'file', dir: [app ids], name }
const isDir = p => !!p && Array.isArray(p.dir), inDir = p => p.dir.map(id => byId.get(id)).filter(Boolean);
{ // its picture: the first four apps, on a pane of the look's glass
  const was = face; face = (a, s) => {
    if (!isDir(a)) return was(a, s); const d = Math.min(3, devicePixelRatio + 1), cv = el('canvas', { width: s * d, height: s * d }), c = cv.getContext('2d'); cv.style.width = cv.style.height = s + 'px'; c.scale(d, d); const [hi, lo] = tideColors(scene.held || S, scene.col), g = c.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, ink(hi, .62)); g.addColorStop(1, ink(lo, .78)); c.beginPath(); c.roundRect(.75, .75, s - 1.5, s - 1.5, s * .27); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.2; c.stroke();
    const z = s * .33, o = s * .13; inDir(a).slice(0, 4).forEach((x, i) => { const px = o + i % 2 * (s - 2 * o - z), py = o + (i >> 1) * (s - 2 * o - z), im = new Image(); im.onload = () => c.drawImage(im, px, py, z, z); im.src = fileUrl(x.icon); }); return cv;
  };
}
const folder = el('div', { id: 'folder', hidden: true }); document.body.insertBefore(folder, ctx); let openDir = null;
function showFolder(p) {
  openDir = p; folder.textContent = ''; const box = el('section', { className: 'box', role: 'dialog', 'aria-label': p.name }), nm = el('input', { className: 'fn', value: p.name, maxLength: 30, 'aria-label': 'Folder name' }), g = el('div', { className: 'fg' });
  nm.onchange = () => { p.name = nm.value.trim() || 'Folder'; nm.value = p.name; buildTiles(); save(); }; nm.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') nm.blur(); };
  for (const a of inDir(p)) { const b = el('button', { className: 'fi' }, face(a, 52), el('span', { textContent: a.name })); b.onclick = () => { closeFolder(); launch(a); }; b.oncontextmenu = e => itemMenu(e, a); g.append(b); }
  box.append(nm, g); folder.append(box); skin(box); kick = 2.2; folder.hidden = false; folder.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 }); box.animate([{ transform: 'scale(.86) translateY(18px)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,1.3,.4,1)' });
}
function closeFolder() { if (folder.hidden) return; if (document.activeElement && folder.contains(document.activeElement)) document.activeElement.blur(); folder.hidden = true; openDir = null; }
folder.addEventListener('click', e => { if (e.target === folder) closeFolder(); });
const pinsNow = () => { buildTiles(); save(); if (view === 'pins') show('pins'); };
function intoFolder(p, ids) { for (const id of ids) if (!p.dir.includes(id)) p.dir.push(id); st.pins = st.pins.filter(x => x === p || !ids.includes(x.id)); pinsNow(); }
function newFolder(first, ids) { // takes the place of the icon it grew from
  const p = { id: 'dir:' + Date.now().toString(36), kind: 'file', name: 'Folder', dir: [] }, i = st.pins.indexOf(first); if (i < 0) st.pins.push(p); else st.pins.splice(i, 0, p); intoFolder(p, ids); return p;
}
function outOfFolder(p, id) { p.dir = p.dir.filter(x => x !== id); const i = st.pins.indexOf(p); if (!st.pins.some(x => x.id === id)) st.pins.splice(i + 1, 0, { id }); if (!p.dir.length) { st.pins.splice(i, 1); closeFolder(); } else if (openDir === p) showFolder(p); pinsNow(); }
{ const was = launch; launch = (a, ...r) => { if (!isDir(a)) return was(a, ...r); const p = (st.pins || []).find(x => x.id === a.id); if (p) showFolder(p); }; }
// one icon let go on top of another
// Aimed with the finger or with the icon itself, whichever is nearer, at where the other icon belongs; once aimed it holds on a little longer.
function joins(t) {
  if (isDir(t.pin)) return null; const R = S.iconSize * .7, half = o => (S.iconSize + (o.pad || 0)) / 2, P = [[t.x + t.w / 2, t.y + half(t)], [mouse.x, mouse.y]]; let best = null, far = 1e9;
  for (const o of tiles) { if (o === t) continue; for (const [x, y] of P) { const d = Math.hypot(o.hx + o.w / 2 - x, o.hy - scroll + half(o) - y) / (o === aim ? 1.4 : 1); if (d < R && d < far) { far = d; best = o; } } } return best;
}
function join(t, o) { if (isDir(o.pin)) intoFolder(o.pin, [t.pin.id]); else showFolder(newFolder(o.pin, [o.pin.id, t.pin.id])); }
function folderMenu(e, a) { const L = st.pins.filter(isDir), pin = st.pins.find(p => p.id === a.id); popup(e, [['New folder', () => showFolder(newFolder(pin, [a.id]))], ...L.slice(0, 8).map(p => [p.name, () => { intoFolder(p, [a.id]); toast(`${a.name} is in ${p.name}.`); }])]); }
