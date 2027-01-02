'use strict';
// What is different on a phone: where things start out, and which choices make sense.
Object.assign(DEF, { pos: 'full', radius: 0, margin: 0, glass: 'clear', quality: 'low', fps: '60', res: .6, iconSize: 48, gapX: 4, gapY: 14, labelSize: 12, toyCount: 5, userOn: false });
{
  const gone = new Set(['glass', 'blur', 'toysBar', 'soundBar', 'pos', 'width', 'height', 'radius', 'margin', 'userOn']);
  const words = { 'Your desktop behind the menu': '', 'Mouse makes ripples': 'Touch makes ripples', 'Mouse push': 'Finger push', 'They react when you point at them or click them': 'They react when you touch them', 'Every so often, and when you click. It suits the theme': 'Every so often, and when you tap. It suits the theme', 'Rings and splashes when you point or click': 'Rings and splashes when you touch', 'Toys, clicks and water': 'Toys, taps and water', 'Folder shortcuts': 'Phone, messages, camera and settings', 'The Holiday themes and All sounds switches in Deskworks flip these for Swell and Repane together.': '' };
  const tidy = L => L.filter(i => !gone.has(i[1]) && words[i[1]] !== '').map(i => i[0] === 'act' ? ['act', [['Reset icons', 'resetpins']]] : i.map(x => typeof x === 'string' && words[x] ? words[x] : x));
  for (let i = TABS.length; i--;) { if (TABS[i][0] === 'Taskbar' || TABS[i][0] === 'Start menu') TABS.splice(i, 1); else if (Array.isArray(TABS[i][1])) TABS[i][1] = tidy(TABS[i][1]); }
  TABS.push(['Phone', [
    ['h', 'Performance'], ['sel', 'fps', 'Frame rate', [['full', 'Match my screen'], ['60', '60'], ['30', '30']]], ['sel', 'quality', 'Detail', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']]], ['rng', 'res', 'Sharpness', .4, 1, .05, '%'],
    ['hint', 'Nothing is drawn while another app is open. If a scene runs slowly it is drawn a little softer by itself.'],
    ['h', 'Weather data'], ['hint', 'Forecasts by Open-Meteo.com. ZIP codes by Zippopotam.us. Your ZIP is only sent to those two.'],
  ]]);
}
