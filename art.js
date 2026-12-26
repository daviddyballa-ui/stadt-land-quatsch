// Mitspieler sind ausgeschnittene Alltagsdinge mit Gesicht. o = Ding, f = Gesicht.
const K = 'stroke="#111" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"';
export const THINGS = [
  { n: 'Gurke', c: '#3fa34d', d: 'M50 6c17 0 24 16 23 42s-4 62-23 62-24-34-24-62S33 6 50 6z', x: '<path d="M36 24v12M64 78v14M38 84v10M60 18v8" stroke="#d6f5a0" stroke-width="4" stroke-linecap="round"/>', y: 52 },
  { n: 'Toast', c: '#f2b65a', d: 'M20 14c18-8 42-8 60 0 12 6 12 20 3 26l1 62c0 5-3 7-7 7H23c-4 0-7-2-7-7l1-62C8 34 8 20 20 14z', x: '<path d="M27 24c14-6 32-6 46 0 6 4 5 9 0 13v61H27V37c-5-4-6-9 0-13z" fill="#ffe6ae"/>', y: 56 },
  { n: 'Kaktus', c: '#1f8a5b', d: 'M36 84V62H24c-10 0-14-7-14-15V34c0-9 13-9 13 0v13h13V24c0-22 28-22 28 0v32h13V42c0-9 13-9 13 0v14c0 8-4 15-14 15H64v13h8l-5 26H33l-5-26z', x: `<path d="M28 84h44l-5 26H33z" fill="#e8572a"/><path d="M50 4l5-4 1 7 6 2-6 4-2 6-5-5-6 1 3-6-3-6z" fill="#ff5fa2"/>`, y: 42 },
  { n: 'Socke', c: '#ff5fa2', d: 'M30 8h38l2 50c1 8 6 12 13 17 13 10 8 32-10 33-16 1-30-10-39-22-6-8-5-18-5-28z', x: '<path d="M30 8h38l.5 13H30zM69 104c10-1 17-12 14-22-9 0-17 10-14 22z" fill="#fff"/><path d="M30 28h39v7H30z" fill="#ffe100"/>', y: 54 },
  { n: 'Kartoffel', c: '#c08a4b', d: 'M46 12c22-6 40 14 40 40s-10 54-36 56S12 90 13 62 26 17 46 12z', x: '<path d="M28 34l5 3M70 88l5-2M32 92l4-3M66 26l4 2" stroke="#7d5325" stroke-width="4" stroke-linecap="round"/>', y: 58 },
  { n: 'Käse', c: '#ffc81f', d: 'M6 56L74 14c14 4 20 20 20 38v52H6z', x: '<path d="M6 56h88" stroke="#d99400" stroke-width="4"/><circle cx="18" cy="92" r="8" fill="#e8a500"/><circle cx="82" cy="70" r="6" fill="#e8a500"/><circle cx="72" cy="36" r="7" fill="#e8a500"/>', y: 76 },
  { n: 'Zitrone', c: '#ffe100', d: 'M50 8c4 0 6 6 8 9 20 5 32 24 32 43S78 98 58 102c-2 3-4 8-8 8s-6-5-8-8C22 98 10 79 10 60s12-38 32-43c2-3 4-9 8-9z', x: '<path d="M50 14c6-14 20-14 28-8-6 10-18 14-28 8z" fill="#1f8a5b"/>', y: 58 },
  { n: 'Spiegelei', c: '#fff', d: 'M34 16c12-10 26-2 34 4s22 6 25 22-10 22-8 34-8 26-24 22-20 10-34 6-10-20-17-30-6-20 2-28 6-20 22-30z', x: '<circle cx="50" cy="58" r="27" fill="#ffb300"/><path d="M34 46c3-6 8-9 13-10" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none"/>', y: 60 },
  { n: 'Pilz', c: '#e8391d', d: 'M50 6c28 0 44 22 44 42 0 9-10 10-24 10l4 42c1 6-3 9-8 9H34c-5 0-9-3-8-9l4-42C16 58 6 57 6 48 6 28 22 6 50 6z', x: '<path d="M30 58h40l4 42c1 6-3 9-8 9H34c-5 0-9-3-8-9z" fill="#fff0d6"/><circle cx="30" cy="34" r="8" fill="#fff"/><circle cx="56" cy="22" r="7" fill="#fff"/><circle cx="76" cy="42" r="7" fill="#fff"/>', y: 76 },
  { n: 'Donut', c: '#d9934a', d: 'M50 12c27 0 44 21 44 47s-17 47-44 47S6 85 6 59s17-47 44-47z', x: '<path d="M50 17c23 0 38 17 38 40 0 8-7 5-11 11s-9 1-14 7-10 0-15 5-11-3-17-2-8-8-13-9-6-7-6-12c0-23 15-40 38-40z" fill="#b48cff"/><path d="M24 40l6-4M74 34l5 5M50 24h7M18 60l5 4M80 58l4-5" stroke="#ffe100" stroke-width="4" stroke-linecap="round"/>', y: 54 },
  { n: 'Ananas', c: '#ffab1a', d: 'M50 38c22 0 32 16 32 36s-12 36-32 36-32-16-32-36 10-36 32-36z', x: '<path d="M50 42C40 34 26 30 18 18c12 0 18 4 22 8-4-10-4-18 2-26 6 6 8 12 8 18 2-8 6-14 14-18 2 10-2 18-6 26 6-4 14-8 24-6-6 12-22 14-32 22z" fill="#1f8a5b"/><path d="M26 54l10-8M74 54l-10-8M24 92l8 8M76 92l-8 8" stroke="#c96a00" stroke-width="4" stroke-linecap="round"/>', y: 72 },
  { n: 'Avocado', c: '#2f6b32', d: 'M50 6c15 0 18 20 25 36 7 14 13 22 13 36 0 20-16 32-38 32S12 98 12 78c0-14 6-22 13-36C32 26 35 6 50 6z', x: '<path d="M50 14c10 0 12 18 19 33 5 12 11 19 11 31 0 15-12 24-30 24s-30-9-30-24c0-12 6-19 11-31 7-15 9-33 19-33z" fill="#d9ec8b"/><circle cx="50" cy="86" r="12" fill="#8a4f22"/>', y: 50 },
];
const eye = (x, r, px = 0, py = 0) => `<circle cx="${x}" cy="0" r="${r}" fill="#fff" ${K}/><circle cx="${x + px}" cy="${py}" r="${r * .45}" fill="#111"/>`;
export const FACES = [
  eye(-11, 10, 3, 3) + eye(11, 7, -2, -1) + `<path d="M-12 14h24c0 14-24 14-24 0z" fill="#fff" ${K}/><path d="M-4 15v9M4 15v9" ${K}/>`,
  eye(-10, 8, 0, 3) + eye(10, 8, 0, 3) + `<path d="M-19-1h18M1-1h18" stroke="#111" stroke-width="5" stroke-linecap="round"/><path d="M-6 17h13" ${K}/>`,
  eye(-11, 9) + eye(11, 9) + `<ellipse cx="0" cy="19" rx="6" ry="8" fill="#111"/>`,
  eye(-10, 9, 2, 1) + `<path d="M4 1c4-6 10-6 14 0" fill="none" ${K}/><path d="M-10 13c6 7 14 7 20 0" fill="none" ${K}/><path d="M0 17v7c0 7 10 7 9 0l-1-8z" fill="#ff4d6d" ${K}/>`,
  eye(-10, 8, 2, 1) + eye(10, 8, -2, 1) + `<path d="M-20-11l15 6M20-11L5-5" stroke="#111" stroke-width="5" stroke-linecap="round"/><path d="M-11 19l5-5 6 5 6-5 5 5" fill="none" ${K}/>`,
  `<path d="M-19-9h16v8c0 9-16 9-16 0zM3-9h16v8c0 9-16 9-16 0z" fill="#111"/><path d="M-20-9h40" stroke="#111" stroke-width="5" stroke-linecap="round"/><path d="M-15-5l5 5M7-5l5 5" stroke="#fff" stroke-width="3"/><path d="M-9 14c6 6 14 5 18-3" fill="none" ${K}/>`,
];
export const OPTIONS = { o: THINGS.length, f: FACES.length };
export const randomAvatar = () => ({ o: Math.floor(Math.random() * THINGS.length), f: Math.floor(Math.random() * FACES.length) });
export const nameOf = av => THINGS[av.o].n;
/** Aufkleber: weißer Rand, Farbe, Druckraster, Gesicht. */
export function sticker(av, cls = '') {
  const t = THINGS[av?.o] ?? THINGS[0];
  return `<svg class="sticker ${cls}" viewBox="-8 -10 116 130" aria-hidden="true"><g stroke="#fff" stroke-width="15" stroke-linejoin="round" fill="#fff"><path d="${t.d}"/>${t.o ?? ''}</g><path d="${t.d}" fill="${t.c}"/>${t.x}<path d="${t.d}" fill="url(#dots)"/><path d="${t.d}" fill="none" stroke="#111" stroke-width="3" stroke-linejoin="round"/><g transform="translate(50 ${t.y})">${FACES[av?.f] ?? FACES[0]}</g></svg>`;
}
export const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="fade" x1="0" y1="0" x2="1" y2="1"><stop offset=".45" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient><pattern id="dots" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><circle cx="3" cy="3" r="1.15" fill="#111" opacity=".22"/></pattern></defs></svg>`;
export const scissors = `<svg class="scissors" viewBox="0 0 90 60" aria-hidden="true"><g class="blade a"><path d="M30 30L86 20c2 4-1 8-6 9L32 36z" fill="#dfe5ee" ${K}/><circle cx="17" cy="44" r="11" fill="none" stroke="#111" stroke-width="13"/><circle cx="17" cy="44" r="11" fill="none" stroke="#ffe100" stroke-width="7"/></g><g class="blade b"><path d="M30 30l56 10c2-4-1-8-6-9L32 24z" fill="#fff" ${K}/><circle cx="17" cy="16" r="11" fill="none" stroke="#111" stroke-width="13"/><circle cx="17" cy="16" r="11" fill="none" stroke="#ffe100" stroke-width="7"/></g><circle cx="36" cy="30" r="3" fill="#111"/></svg>`;
export const star = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3l5 11 12 2-9 8 3 13-11-7-11 7 3-13-9-8 12-2z" fill="currentColor" stroke="#111" stroke-width="2.500" stroke-linejoin="round"/></svg>`;
export const cross = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M8 9l24 23M32 8L9 32" stroke="currentColor" stroke-width="7" stroke-linecap="round"/></svg>`;
export const crown = `<svg class="crown" viewBox="0 0 100 60" aria-hidden="true"><path d="M8 54L4 12l24 20L50 4l22 28 24-20-4 42z" fill="#ffe100" stroke="#fff" stroke-width="12" stroke-linejoin="round" paint-order="stroke"/><path d="M8 54L4 12l24 20L50 4l22 28 24-20-4 42z" fill="url(#dots)" stroke="#111" stroke-width="3" stroke-linejoin="round"/></svg>`;
