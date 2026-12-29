// Papier, Schere, Kleber: alles, was wie ausgeschnitten aussieht.
import { esc } from './common.js?v=3';
export function rng(seed) {
  let a = 0; for (const c of String(seed)) a = Math.imul(a ^ c.charCodeAt(0), 2654435761) >>> 0;
  return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const f = n => n.toFixed(2);
/** Mit der Schere geschnitten: vier schiefe Ecken und ein Knick. j = Ungenauigkeit in em. */
export function cut(seed, j = .14) {
  const r = rng(seed + 'c'), a = () => f(r() * j), k = f(35 + r() * 30);
  return `polygon(${a()}em ${a()}em, ${k}% ${a()}em, calc(100% - ${a()}em) ${a()}em, calc(100% - ${a()}em) calc(100% - ${a()}em), ${f(30 + r() * 40)}% calc(100% - ${a()}em), ${a()}em calc(100% - ${a()}em))`;
}
/** Gerissen: ausgefranste Ober- und Unterkante. */
export function tear(seed, { top = true, bottom = true, n = 26, d = .5 } = {}) {
  const r = rng(seed + 't'), edge = () => { let y = r() * d; return () => f(y = Math.max(0, Math.min(d, y + (r() - .5) * d * .9))); }, a = edge(), b = edge(), p = [];
  for (let i = 0; i <= n; i++) p.push(`${f(i / n * 100)}% ${top ? a() + 'em' : '0'}`);
  for (let i = n; i >= 0; i--) p.push(`${f(i / n * 100)}% ${bottom ? `calc(100% - ${b()}em)` : '100%'}`);
  return `polygon(${p.join(',')})`;
}
const FONTS = 5, INKS = 8;
/** Überschrift aus Zeitungsschnipseln. Kurze Texte Buchstabe für Buchstabe, lange Wort für Wort, damit man sie lesen kann. */
export function ransom(text, seed = text, { max = 20, start = 0, cls = '' } = {}) {
  const r = rng(seed), byWord = text.length > max; let n = 0, ink = -1, font = -1;
  const pick = (k, old) => { let x; do x = Math.floor(r() * k); while (x === old); return x; };
  const bit = s => { ink = pick(INKS, ink); font = pick(FONTS, font); return `<i class="bit f${font} b${ink}" style="--r:${f((r() - .5) * (byWord ? 4 : 13))}deg;--y:${f((r() - .5) * (byWord ? .08 : .2))}em;--i:${start + n++};clip-path:${cut(seed + n, byWord ? .1 : .13)}">${esc(s)}</i>`; };
  return `<span class="ransom ${byWord ? 'words' : ''} ${cls}"><span class="sr">${esc(text)}</span><span aria-hidden="true">${text.split(' ').map(w => `<span class="w">${byWord ? bit(w) : [...w].map(bit).join('')}</span>`).join(' ')}</span></span>`;
}
/** Streifen mit einer Antwort. */
export const strip = (text, seed, attrs = '', extra = '') => { const r = rng(seed); return `<div class="strip s${Math.floor(r() * 6)}" style="--r:${f((r() - .5) * 5)}deg" ${attrs}><span class="slip" style="clip-path:${cut(seed, .28)}">${esc(text)}</span>${extra}</div>`; };
/** Gerissenes Blatt, das den alten Bildschirm mitnimmt. */
export function rip(color) {
  document.querySelector('.rip')?.remove();
  const el = document.createElement('div'); el.className = 'rip'; el.style.background = color; el.style.clipPath = tear(Math.random(), { top: false, n: 40, d: 3 });
  el.onanimationend = () => el.remove(); document.body.append(el);
}
export function confetti(box, n = 70) {
  const r = Math.random; box.insertAdjacentHTML('beforeend', `<div class="confetti" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i class="b${i % 8}" style="left:${f(r() * 100)}%;--d:${f(r() * 3)}s;--t:${f(3 + r() * 3)}s;--x:${f((r() - .5) * 12)}rem;clip-path:${cut(i, .5)}"></i>`).join('')}</div>`);
}
export const COLORS = ['#2f2bd8', '#e8391d', '#007a4d', '#7a1fb8', '#c9155f', '#0068b3', '#b34700'];
export const roundColor = s => COLORS[(s.round || 0) % COLORS.length];
