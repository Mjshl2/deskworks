'use strict';
// The Start menu as a home screen: it fills the phone, and fingers do what the mouse did.
LIKE.splice(0, LIKE.length, 'Phone', 'Messages', 'Chrome', 'Camera', 'Photos', 'Gallery', 'Gmail', 'Maps', 'YouTube', 'Play Store', 'Calendar', 'Clock', 'Calculator', 'Contacts', 'Settings', 'WhatsApp', 'Spotify', 'Claude');

// ---------- layout ----------
const tideCv = el('canvas', { id: 'tide' }); menu.insertBefore(tideCv, $('#ui')); const tide = new Tide(tideCv); let tideKey = '';
const tideFit = () => { const k = innerWidth + '/' + (INSET.kb ? 0 : INSET.b); if (k === tideKey) return; tideKey = k; tide.resize(innerWidth, 60 + (INSET.kb ? 0 : INSET.b)); };
addEventListener('pointerdown', e => { if (!folder.contains(e.target) && !panel.contains(e.target)) tide.touch(e.clientX, innerHeight - e.clientY); kick = Math.max(kick, 1); });
let soft = Math.min(1, Math.max(.5, +localStorage.soft || 1)); // how much softer than asked this phone needs it
layout = function () {
  const w = innerWidth, h = innerHeight; if (!w || !h || !scene) return; geo = { x: 0, y: 0, w, h }; Object.assign(menu.style, { left: 0, top: 0, width: w + 'px', height: h + 'px' });
  scene.resize(w, h, S.res * soft); front.resize(w, h); toys.resize(w, h); ifx.resize(w, h); tideFit(); homes();
};
swell.on('insets', m => { INSET.t = m.t; INSET.b = m.b; INSET.kb = m.b > 140; tideFit(); const r = document.documentElement.style; r.setProperty('--it', m.t + 'px'); r.setProperty('--ib', m.b + 'px'); if (tiles.length) homes(); });
// Leaving for another app needs no goodbye: Android has its own
{ const was = animate; animate = show => { if (show) was(true); }; }
// a scene this phone can't keep up with is drawn with fewer points
{
  const was = tick; let n = 0, t0 = 0;
  tick = dt => { if (!scene.water.fit) { scene.water.fit = 1; phoneWaves(scene.water); } RS = S.ripSize; was(dt); tide.draw(holMode.pause ? 0 : dt, scene.held || S, scene.col); drawSkins(dt); const t = performance.now(); if (!opened || t - openT < 4000 || !scene.drawnOK || scene.waiting) { n = 0; return; } if (!n++) { t0 = t; return; } if (n > 60) { const ms = (t - t0) / 60; n = 0; if (ms > (S.fps === '30' ? 48 : 40) && ms < 400 && soft > .5) { soft = Math.max(.5, soft * .85); localStorage.soft = soft; layout(); } } };
}

// ---------- touching the water ----------
splash = (x, y, s) => { if (S.water) wave(scene, front, x, y, s); else if (s > .45) scene.ripple(x, geo.h - y, s); };
// an icon is in the water too: tapping one makes a wave around it
addEventListener('pointerdown', e => { if (S.ripples && (!S.water || S.mouseWater) && e.target.closest('.tile')) splash(e.clientX, e.clientY, .8); });
{ let lx = 0, ly = 0; addEventListener('pointermove', e => { if (!e.buttons || !opened || !S.ripples || Math.hypot(e.clientX - lx, e.clientY - ly) < 34 || !e.target.closest('#menu')) return; lx = e.clientX; ly = e.clientY; tide.touch(lx, innerHeight - ly, .4); if (S.water && S.mouseWater) wave(scene, front, lx, ly, .2); }); }

// ---------- the keyboard only comes when it is asked for ----------
{ const f = q.focus.bind(q); let ask = false; q.focus = () => { if (ask) f(); }; window.openSearch = () => { ask = true; find(true); show('search'); q.focus(); ask = false; swell.call('keyboard'); }; }
q.setAttribute('enterkeyhint', 'go'); q.setAttribute('autocapitalize', 'off');
q.addEventListener('blur', () => { if (!q.value && view === 'search') { find(false); show('pins'); } });

// ---------- fingers ----------
let aim = null, G = null, fling = 0, eat = 0;
const stopHold = () => { if (G) clearTimeout(G.hold); };
const holdOn = (e, f) => { stopHold(); G.hold = setTimeout(() => { if (!G || G.mode) return; G.held = true; eat = performance.now(); swell.call('buzz'); f(e); }, 430); };
startDrag = (e, t) => { if (e.button || !e.isPrimary) return; G = { id: e.pointerId, t, x: e.clientX, y: e.clientY, s: scroll, at: performance.now(), ly: e.clientY, v: 0 }; fling = 0; try { t.e.setPointerCapture(e.pointerId); } catch {} holdOn(e, e => itemMenu(e, t.a, t)); };
addEventListener('pointerdown', e => {
  if (!e.isPrimary || ctx.contains(e.target) || panel.contains(e.target)) return; if (G && G.id === e.pointerId && G.t) return; fling = 0;
  const r = e.target.closest('.row,.fi'); if (r) { G = { id: e.pointerId, row: r, x: e.clientX, y: e.clientY }; holdOn(e, e => { if (r.oncontextmenu) r.oncontextmenu(new MouseEvent('contextmenu', { clientX: e.clientX, clientY: e.clientY })); }); return; }
  if (view !== 'pins' || e.target.closest('button,label,#wx,#folder')) { G = null; return; }
  G = { id: e.pointerId, x: e.clientX, y: e.clientY, s: scroll, at: performance.now(), ly: e.clientY, v: 0 };
  holdOn(e, e => popup(e, [['Customize', () => openPanel(true)], ['Set as home screen', () => swell.call('home')], ['Set as live wallpaper', () => swell.call('wallpaper')], null, ['Android wallpapers', () => swell.call('wallpapers')]]));
});
addEventListener('pointermove', e => {
  if (!G || e.pointerId !== G.id) return; const dx = e.clientX - G.x, dy = e.clientY - G.y;
  if (!G.mode) { if (Math.hypot(dx, dy) < 9) return; stopHold(); if (G.row) { G = G.held ? G : null; return; } if (G.held) { if (!G.t) return; ctx.hidden = true; const t = G.t, p = local(e); t.ox = p.x - t.x; t.oy = p.y - t.y; t.drag = true; t.e.classList.add('drag'); G.mode = 'drag'; } else G.mode = 'scroll'; }
  if (G.mode === 'drag') { const o = joins(G.t); if (o !== aim) { if (aim) aim.e.classList.remove('aim'); aim = o; if (o) o.e.classList.add('aim'); } }
  if (G.mode === 'scroll') { const n = performance.now(); G.v = G.v * .5 + (G.ly - e.clientY) / Math.max(4, n - G.at) * 500; G.at = n; G.ly = e.clientY; scroll = clamp(G.s - dy, 0, scrollMax); }
});
const lift = e => {
  mouse.x = mouse.y = toys.mx = toys.my = -999; if (scene) scene.wetMouse = null; if (!G || e.pointerId !== G.id) return; const g = G, t = g.t, up = e.type === 'pointerup'; stopHold(); G = null;
  if (g.mode === 'drag') { t.drag = false; t.e.classList.remove('drag'); const o = aim; if (aim) aim.e.classList.remove('aim'); aim = null; /* decided while the finger was still down */ if (o) { eat = performance.now(); join(t, o); } else drop(t, local(e)); return; }
  if (g.mode === 'scroll') { const dy = e.clientY - g.y, dx = Math.abs(e.clientX - g.x); if (up && dy < -80 && -dy > dx * 1.5 && g.s >= scrollMax - 1) { show('all'); return; } if (up && dy > 80 && dy > dx * 1.5 && g.s <= 0) { openSearch(); return; } if (performance.now() - g.at < 60) fling = clamp(g.v, -3200, 3200); return; }
  // the tap that follows would land on whatever has just opened under the finger
  if (t && up && !g.held) { eat = performance.now(); launch(t.a); }
};
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
// let go after a long press: that was not a tap
addEventListener('click', e => { if (eat && !ctx.contains(e.target) && performance.now() - eat < 5000) { e.preventDefault(); e.stopPropagation(); } eat = 0; }, true);
addEventListener('pointerdown', () => { eat = 0; }, true);
addEventListener('contextmenu', e => { if (e.isTrusted) { e.preventDefault(); e.stopPropagation(); } }, true);
{ const was = moveIcons; moveIcons = dt => { if (fling) { scroll = clamp(scroll + fling * dt, 0, scrollMax); fling *= Math.exp(-dt * 3.2); if (Math.abs(fling) < 12) fling = 0; } const p = S.push, s = S.sway; if (G && G.mode === 'drag') { S.push = 0; S.sway = false; } /* the others hold still in their places to be dropped on */ const r = was(dt); S.push = p; S.sway = s; return r; }; }
function drop(t, c) {
  const col = clamp(Math.floor((c.x - grid.x0 + grid.gx / 2) / (grid.tw + grid.gx)), 0, grid.cols - 1), row = Math.max(0, Math.floor((c.y + scroll - grid.top - 4) / (grid.th + S.gapY))), to = Math.min(tiles.length - 1, row * grid.cols + col);
  if (S.motion !== 'drift' || !S.sway) { tiles.splice(tiles.indexOf(t), 1); tiles.splice(to, 0, t); const on = new Set(tiles.map(x => x.pin.id)); st.pins = [...tiles.map(x => x.pin), ...st.pins.filter(x => !on.has(x.id))]; homes(); save(); }
  if (S.water) splash(c.x, c.y, .7);
}

// ---------- what an app's own menu offers ----------
itemMenu = (e, a, t) => {
  const dir = t && isDir(t.pin) ? t.pin : null;
  if (dir) return popup(e, [['Open', () => showFolder(dir)], ['Rename', () => { showFolder(dir); const i = folder.querySelector('.fn'); i.focus(); i.select(); swell.call('keyboard'); }], null, ['Take everything out', () => { const i = st.pins.indexOf(dir); st.pins.splice(i, 1, ...dir.dir.filter(id => !st.pins.some(x => x.id === id)).map(id => ({ id }))); pinsNow(); }]]);
  const pin = (st.pins || []).find(p => p.id === a.id), redo = () => { buildTiles(); save(); if (view === 'pins') show('pins'); }, items = [['Open', () => launch(a)], ['App info', () => swell.call('info', a.id)], null];
  if (pin) {
    items.push(['Unpin', () => { st.pins = st.pins.filter(p => p.id !== a.id); redo(); }], ['Rename', () => { const i = el('input', { value: resolve(pin).name }), done = () => { pin.name = i.value.trim() || undefined; ctx.hidden = true; redo(); }; i.onkeydown = k => { k.stopPropagation(); if (k.key === 'Enter') done(); }; popup(e, [{ node: el('div', { className: 'rn' }, i) }, ['Save name', done]]); i.focus(); i.select(); swell.call('keyboard'); }, true], ['Change icon', async () => { const p = await swell.call('pick', 'image'); if (p) { pin.icon = p; redo(); } }]);
    if (pin.icon) items.push(['Use original icon', () => { delete pin.icon; redo(); }]);
  } else if (openDir) { const p = openDir; items.push(['Move out of folder', () => outOfFolder(p, a.id)]); } else items.push(['Pin', () => { (st.pins ||= []).push({ id: a.id }); redo(); toast(a.name + ' is pinned.'); }]);
  if (!openDir) items.push(['Put in a folder', () => folderMenu(e, a), true]);
  if (!a.sys) items.push(['Uninstall', () => swell.call('uninstall', a.id)]);
  popup(e, items);
};

// ---------- the buttons along the bottom ----------
{
  const pics = { 'i-phone': 'M6.2 3.2 8 6.800 6.600 8.400a10 10 0 0 0 5 5L13.200 12l3.600 1.800v2.400a1.400 1.400 0 0 1-1.500 1.300C8.600 17 3 11.400 2.500 4.700A1.400 1.400 0 0 1 3.800 3.200z', 'i-chat': 'M3 4.200h14v9.600H9.500L6 17v-3.200H3z', 'i-cam': 'M2.800 6h3.400l1.400-2h4.800l1.400 2h3.400v10H2.800zM10 8.200a2.700 2.700 0 1 0 0 5.400 2.700 2.700 0 0 0 0-5.400' };
  const defs = $('defs'); for (const k in pics) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'symbol'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.id = k; s.setAttribute('viewBox', '0 0 20 20'); p.setAttribute('d', pics[k]); s.append(p); defs.append(s); }
  const box = $('#places'); box.textContent = ''; for (const [k, t, i] of [['phone', 'Phone', 'i-phone'], ['messages', 'Messages', 'i-chat'], ['camera', 'Camera', 'i-cam'], ['settings', 'Android settings', 'i-cog']]) box.append(el('button', { className: 'ic', title: t, 'aria-label': t, onclick: () => swell.call('place', k) }, svg(i)));
  $('#power').remove();
}
// ---------- set up: is this the home screen, is it the wallpaper, do the phone's colors match ----------
let SET = null, later = false;
const ask = el('button', { id: 'ask', hidden: true }, el('b', { textContent: "Deskworks isn't your home screen yet" }), el('span', { textContent: 'Tap here to set it up' }));
skin(ask); menu.append(ask); ask.onclick = () => { tab = 'Set up'; openPanel(true); };
const askShow = () => { ask.hidden = !SET || SET.home || later || panelOpen || view !== 'pins'; };
swell.on('open', m => { if (m.setup) { SET = m.setup; if (SET.wall) st.still = false; } if (SET && !SET.home && !st.setupV) { st.setupV = 1; save(); tab = 'Set up'; openPanel(true); } else if (panelOpen) renderPanel(); askShow(); });
{ const a = openPanel; openPanel = v => { a(v); askShow(); }; const b = show; show = v => { b(v); askShow(); }; }
// the clear looks let the wallpaper through; when that is this very look, there would be two waters
{ const was = eff; eff = () => { const E = was(); return E.scene === 'none' && (st.still || SET && SET.wall) ? { ...E, opacity: Math.max(E.opacity, .96) } : E; }; }
// a picture of the look as it is now, without the icons
function still() {
  const E0 = scene.held || S, E = E0.scene === 'none' ? { ...E0, opacity: Math.max(E0.opacity, .96) } : E0, W = Math.min(1440, Math.round(geo.w * Math.min(3, realDpr))), H = Math.round(W * geo.h / geo.w), c = el('canvas', { width: W, height: H }), g = c.getContext('2d');
  scene.resize(geo.w, geo.h, 1); scene.draw(.001, E, env); g.fillStyle = S.tint; g.fillRect(0, 0, W, H); g.drawImage(scene.cv, 0, 0, W, H); g.drawImage(toys.cv, 0, 0, W, H); if (!tideCv.hidden) { const h = tide.H / geo.h * H; g.drawImage(tideCv, 0, H - h, W, h); } layout(); return c.toDataURL('image/jpeg', .92);
}
function setupTab(b) {
  const s = SET || {}, step = (ok, t, d, ...x) => el('div', { className: 'step' + (ok ? ' ok' : '') }, el('b', { textContent: t }), el('p', { className: 'hint', textContent: d }), el('div', { className: 'btns' }, ...x)), btn = (t, f) => el('button', { className: 'btn', textContent: t, onclick: f }), call = k => () => swell.call(k);
  const L = [step(s.home, s.home ? 'Deskworks is your home screen' : 'Make Deskworks your home screen', s.home ? 'The Home button brings you here.' : 'Android shows a list. Choose Deskworks there, then tap Set as default.', ...(s.home ? [] : [btn('Choose home screen', call('home')), btn('Open in Settings', call('homesettings'))])),
    step(s.wall, s.wall ? 'The live wallpaper is on' : 'Live wallpaper', s.wall ? 'It follows the look you pick here.' : 'The same scene behind your lock screen and any other home screen.', ...(s.wall ? [] : [btn('Set live wallpaper', call('wallpaper'))]))];
  const match = btn('Use this look as the wallpaper picture', async () => { match.textContent = 'Setting the picture'; const ok = await swell.call('picture', still()); match.textContent = ok ? 'Picture set' : "That didn't work. Try again"; if (ok && SET) { st.still = true; save(); SET.wall = false; setTimeout(renderPanel, 1500); } });
  if (s.colors) L.push(s.samsung ? step(false, 'Match the colors of the phone', 'Samsung takes its colors from a wallpaper picture, not from a live wallpaper. So first set this look as the picture; it takes the place of the live wallpaper and the lock screen picture. Then in Settings open Wallpaper and style, Color palette, switch it on, choose one under Wallpaper colors and tap Apply. Do both again after changing the look.', match, btn('Open Settings', call('settings')))
    : step(s.wall, 'Match the colors of the phone', s.wall ? "Quick settings, menus and many apps take their colors from the look. If they don't, choose Wallpaper colors in the phone's Wallpaper & style settings." : 'With the live wallpaper on, quick settings, menus and many apps take their colors from the look.'));
  b.prepend(...L);
}
{ const was = renderPanel; renderPanel = () => { was(); if (tab === 'Set up') setupTab($('#pbody')); }; }

// ---------- Back and Home ----------
swell.on('back', () => { if (!ctx.hidden) ctx.hidden = true; else if (!folder.hidden) closeFolder(); else if (panelOpen) openPanel(false); else if (view !== 'pins') { q.value = ''; find(false); q.blur(); show('pins'); } });
swell.on('home', () => { ctx.hidden = true; closeFolder(); if (panelOpen) openPanel(false); q.value = ''; find(false); q.blur(); if (view !== 'pins') show('pins'); scroll = 0; });
// back from choosing a picture: the sheet it was chosen from is still there
{ let was = false; swell.on('close', () => { was = panelOpen; }); swell.on('open', m => { if (m.keep && was) openPanel(true); }); }
