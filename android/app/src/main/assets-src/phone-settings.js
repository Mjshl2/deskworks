'use strict';
// What is different on a phone: where things start out, and which choices make sense.
Object.assign(DEF, { pos: 'full', radius: 0, margin: 0, glass: 'clear', quality: 'low', fps: '60', res: .6, iconSize: 48, gapX: 4, gapY: 14, labelSize: 12, toyCount: 5, userOn: false, tide: true, ripSize: .8, push: .35, level: 80 });
for (const l of LOOKS) if (l[1].level > 82 && l[1].level < 100) l[1].level = 80; // the surface shows just below the search box

{
  const gone = new Set(['glass', 'blur', 'toysBar', 'soundBar', 'pos', 'width', 'height', 'radius', 'margin', 'userOn']);
  const words = { 'Your desktop behind the menu': '', 'Mouse makes ripples': 'Touch makes ripples', 'Mouse push': 'Finger push', 'They react when you point at them or click them': 'They react when you touch them', 'Every so often, and when you click. It suits the theme': 'Every so often, and when you tap. It suits the theme', 'Rings and splashes when you point or click': 'Rings and splashes when you touch', 'Toys, clicks and water': 'Toys, taps and water', 'Folder shortcuts': 'Phone, messages, camera and settings', 'The Holiday themes and All sounds switches in Deskworks flip these for Swell and Repane together.': '' };
  const tidy = L => L.filter(i => !gone.has(i[1]) && words[i[1]] !== '').map(i => i[0] === 'act' ? ['act', [['Reset icons', 'resetpins']]] : i.map(x => typeof x === 'string' && words[x] ? words[x] : x));
  for (let i = TABS.length; i--;) { if (TABS[i][0] === 'Taskbar' || TABS[i][0] === 'Start menu') TABS.splice(i, 1); else if (Array.isArray(TABS[i][1])) TABS[i][1] = tidy(TABS[i][1]); }
  for (const n of ['Water', 'Scene']) { const L = TABS.find(t => t[0] === n)[1]; L.splice(L.findIndex(i => i[1] === 'water') + 1, 0, ['tog', 'tide', 'Waves along the bottom', 'For looks without water of their own', S => !S.water]); }
  { const L = TABS.find(t => t[0] === 'Water')[1]; L.splice(L.findIndex(i => i[1] === 'ripples') + 1, 0, ['rng', 'ripSize', 'Ripple size', .3, 1.5, .05, '%', S => S.ripples]); }
  TABS.unshift(['Set up', [['hint', 'After that Deskworks stays on, also when the phone restarts.']]]);
  TABS.push(['Phone', [
    ['h', 'Performance'], ['sel', 'fps', 'Frame rate', [['full', 'Match my screen'], ['60', '60'], ['30', '30']]], ['sel', 'quality', 'Detail', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']]], ['rng', 'res', 'Sharpness', .4, 1, .05, '%'],
    ['hint', 'Nothing is drawn while another app is open. If a scene runs slowly it is drawn a little softer by itself.'],
    ['h', 'Weather data'], ['hint', 'Forecasts by Open-Meteo.com. ZIP codes by Zippopotam.us. Your ZIP is only sent to those two.'],
  ]]);
}
