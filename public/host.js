import { $, $$, esc, connect, store, reduced } from './common.js?v=3';
import { ransom, strip, tear, cut, rip, confetti, roundColor, COLORS } from './paper.js';
import { sticker, DEFS, scissors, star, crown, THINGS } from './art.js';
import { qrSvg } from './vendor.js';
import { BASE } from './config.js';
import { sound } from './sound.js';
document.body.insertAdjacentHTML('afterbegin', DEFS);

const scene = $('#scene');
let S = null, shown = '', packs = [], cleanup = [], own = store.get('own', []), room = store.get('host'), opening = false;
if (new URLSearchParams(location.search).has('neu')) { room = null; history.replaceState(null, '', location.pathname); }
const later = (f, ms) => { const t = setTimeout(f, ms); cleanup.push(() => clearTimeout(t)); };
const every = (f, ms) => { const t = setInterval(f, ms); cleanup.push(() => clearInterval(t)); };

// ---------- Verbindung ----------
const net = connect({
  onOpen() { room ? net.send({ t: 'resumeHost', ...room }) : create(); },
  onStatus(ok) { $('#net').hidden = ok; $('#net').textContent = 'Verbindung weg. Ich versuche es weiter.'; },
  onMessage(m) {
    if (m.t === 'gone') { room = null; store.set('host', null); create(); }
    if (m.t === 'created') { opening = false; room = { pin: m.pin, token: m.token }; store.set('host', room); packs = m.packs; }
    if (m.t === 'error' && m.text) { $('#net').textContent = m.text; $('#net').hidden = false; }
    if (m.t === 'state') update(m);
  },
});
const create = () => net.send({ t: 'create', settings: { ...store.get('settings', {}), own } });
const next = (x = {}) => { sound.unlock(); net.send({ t: 'next', from: S.phase, ...x }); };
function change(s) { store.set('settings', { ...store.get('settings', {}), ...s, own: undefined }); net.send({ t: 'settings', settings: s }); }

// ---------- Rahmen ----------
$('#mute').onclick = e => { sound.toggle(); e.currentTarget.blur(); };
sound.onchange = () => { $('#mute').textContent = sound.on ? 'Ton ist an' : 'Ton ist aus'; };
sound.onchange();
$('#full').onclick = e => { e.currentTarget.blur(); document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); };
$('#fresh').onclick = async e => {
  e.currentTarget.blur();
  if (opening || (S && (S.players.length || S.phase !== 'lobby') && !await ask('Das jetzige Spiel endet hier. Danach scannen alle den neuen QR-Code.', 'Neue Lobby öffnen'))) return;
  opening = true; create();
};
function ask(text, yes) {
  const d = $('#ask'); if (d.open) return Promise.resolve(false);
  $('#askText').textContent = text; $('#askYes').textContent = yes; d.returnValue = ''; d.showModal();
  return new Promise(ok => d.addEventListener('close', () => ok(d.returnValue === 'ja'), { once: true }));
}
const free = e => { if (!e.target.closest?.('#mute')) sound.unlock(); };
addEventListener('pointerdown', free);
addEventListener('keydown', e => {
  free(e);
  if ($('dialog[open]') || e.repeat || e.target.closest('button,input')) return;
  if (e.key === 'f') $('#full').click();
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('[data-main]:not(:disabled)', scene)?.click(); }
});

// ---------- Ansichten ----------
function update(s) {
  if (S && S.pin !== s.pin) shown = '';
  const old = S; S = s;
  const key = `${s.phase}:${s.round}:${s.item}`;
  if (key === shown) return live[s.phase]?.(s, old);
  cleanup.forEach(f => f()); cleanup = [];
  const was = shown.split(':')[0]; shown = key;
  // Beim Auflösen und bei STOPP bleibt das Bild stehen, sonst reißt ein Blatt ab.
  if (was && !reduced && !['result', 'last'].includes(s.phase)) { rip(getComputedStyle(document.body).backgroundColor); if (s.phase !== 'intro') sound.rip(); }
  document.body.style.background = s.phase === 'lobby' ? COLORS[0] : s.phase === 'final' ? '#c9155f' : roundColor(s);
  $('#where').innerHTML = s.phase === 'lobby' ? '' : `Buchstabe ${s.round} von ${s.rounds} &nbsp; PIN ${s.pin}`;
  screens[s.phase](s, s.sinceMs > 2500);
}
const kid = (p, extra = '', cls = '') => `<div class="kid ${cls} ${p.on ? '' : 'off'}" data-id="${p.id}">${sticker(p.av)}<span class="tag">${esc(p.name)}</span>${extra}</div>`;
const by = id => S.players.find(p => p.id === id);
const catList = cats => `<ol class="cats" style="font-size:${(cats.length === 1 ? Math.max(2.4, Math.min(4, 90 / cats[0].length)) : Math.max(1.3, Math.min(2.15, 62 / Math.max(...cats.map(c => c.length))))).toFixed(2)}rem">${cats.map((c, i) => `<li style="--i:${i};--r:${[-1.2, .8, -.5, 1.3][i]}deg"><span style="clip-path:${cut(c, .25)}">${esc(c)}</span></li>`).join('')}</ol>`;
const letterBig = (l, seed, cls = '') => ransom(l, seed + l, { cls: 'big ' + cls });
const timerHtml = `<div class="timer"><b class="num"></b><div class="track"><i></i>${scissors}</div></div>`;
function runTimer(s) {
  const end = performance.now() + s.duration - s.sinceMs, box = $('.timer'); let last = null;
  const tick = () => {
    const left = Math.max(0, end - performance.now()), sec = Math.ceil(left / 1000);
    $('.track').style.setProperty('--p', (left / s.duration * 100).toFixed(1) + '%');
    if (sec === last) return;
    last = sec; $('b', box).textContent = sec; box.classList.toggle('hot', sec <= 10);
    if (['write', 'last'].includes(s.phase)) sound.tension(1 - left / s.duration);
    if (sec <= 5 && sec > 0) sound.tick();
  };
  tick(); every(tick, 120);
}

const screens = {
  lobby(s) {
    sound.music('lobby');
    scene.innerHTML = `<div class="lobby"><h1 class="pop">${ransom('Stadt Land Quatsch', 'titel7')}</h1>
      <section class="join"><i class="tape"></i><div class="sheet" style="clip-path:${tear('join', { top: false, d: .6 })}"><p>Scannen und mitspielen</p><div class="qr" role="img" aria-label="QR-Code zum Mitspielen"></div><p class="url">${esc(BASE.replace(/^https?:\/\/|\/$/g, ''))}</p><div class="pin">${ransom(s.pin, s.pin)}</div></div></section>
      <section class="wall" aria-live="polite"></section>
      <section class="setup" style="clip-path:${tear('setup', { bottom: false, d: .4 })}"><div class="opts"></div><div class="packs" role="group" aria-label="Kategorien"></div><button class="go" data-main id="start"></button></section></div>`;
    $('#start').onclick = () => next();
    qrSvg(`${BASE}?pin=${s.pin}`, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#111111', light: '#0000' } }).then(svg => { if ($('.qr')) $('.qr').innerHTML = svg; });
    live.lobby(s, null);
  },
  intro(s, late) {
    sound.music(null);
    scene.innerHTML = `<div class="intro"><p>${s.round === s.rounds ? 'Letzter Buchstabe' : `Buchstabe ${s.round} von ${s.rounds}`}</p><div class="drum" aria-hidden="true"></div><p id="ruf" role="status"></p></div>`;
    const drum = $('.drum'), land = () => { drum.innerHTML = letterBig(s.letter, 'L', 'slam'); $('#ruf').innerHTML = `${esc(by(s.chooser)?.name ?? 'Jemand')} sucht die Kategorie aus`; if (!late) { sound.slap(true); } };
    if (late || reduced) return land();
    sound.shuffle(18);
    let t = 0;
    for (let i = 0; i < 18; i++) { later(() => { drum.innerHTML = letterBig('ABDEFGHIKLMNOPRSTUVWZ'[(i * 7 + s.round * 3) % 21], i); }, t); t += 70 + 110 * (i / 18) ** 3; }
    later(land, t + 180);
  },
  pick(s) {
    sound.music('board');
    const p = by(s.chooser);
    scene.innerHTML = `<div class="write pick">${letterBig(s.letter, 'L')}${catList(s.cats)}${timerHtml}<div class="chooser">${p ? sticker(p.av, 'boil') : ''}<p>${esc(p?.name ?? 'Jemand')} sucht eine aus</p><button class="plain" id="luck">Zufall entscheiden lassen</button></div></div>`;
    $('#luck').onclick = () => next();
    if (s.sinceMs < 1500) s.cats.forEach((_, i) => later(() => sound.slap(), i * 160 + 60));
    runTimer(s);
  },
  write(s) {
    sound.music('question');
    scene.innerHTML = `<div class="write one">${letterBig(s.letter, 'L')}${catList(s.cats)}${timerHtml}<div class="crew"></div></div>`;
    if (s.sinceMs < 1500) s.cats.forEach((_, i) => later(() => sound.slap(), i * 160 + 60));
    runTimer(s); live.write(s, null);
  },
  last(s) {
    screens.write({ ...s, sinceMs: Math.max(s.sinceMs, 1501) });
    const p = by(s.stopper);
    if (s.sinceMs < 1500) { sound.stop(); scene.firstElementChild.insertAdjacentHTML('beforeend', `<div class="halt">${p ? sticker(p.av, 'boil') : ''}<div class="pop">${ransom('STOPP!', 'halt')}</div><p>${p ? esc(p.name) + ' ist fertig. Noch 15 Sekunden!' : 'Noch 15 Sekunden!'}</p></div>`); }
  },
  vote(s) { judge(s); if (s.sinceMs < 2500) s.entries.forEach((_, i) => later(() => sound.slap(), i * 220 + 460)); runTimer(s); live.vote(s, null); },
  result(s, late) {
    judge(s, late);
    if (!late) s.entries.forEach((e, i) => later(() => (e.pts ? sound.ding(i) : sound.nope()), 350 + i * 420));
    sound.music('board');
  },
  board(s) {
    sound.music('board');
    const ps = s.players.toSorted((a, b) => b.score - a.score), top = Math.max(40, ps[0]?.score || 0), H = v => (3 + v / top * 10.5).toFixed(1) + 'rem';
    scene.innerHTML = `<div class="board"><h2>${ransom('Zwischenstand', 'stand')}</h2><div class="towers">${ps.map(p => tower(p, H)).join('')}</div><div class="crumbs"><span>${esc(by(s.chooser)?.name ?? 'Jemand')} sucht als Nächstes aus. ${s.round + 1 === s.rounds ? 'Es kommt der letzte Buchstabe.' : `Noch ${s.rounds - s.round} Buchstaben.`}</span><button class="plain" id="stop">Hier beenden</button><button class="go" data-main>Nächster Buchstabe</button></div></div>`;
    $('[data-main]').onclick = () => next();
    $('#stop').onclick = async () => await ask('Jetzt aufhören und gleich zur Siegerehrung?', 'Zur Siegerehrung') && next({ end: true });
  },
  final(s) {
    sound.music(null);
    const ps = s.players.toSorted((a, b) => b.score - a.score); ps.forEach((p, i) => { p.place = i && p.score === ps[i - 1].score ? ps[i - 1].place : i + 1; });
    const top = ps.slice(0, 3), rest = ps.slice(3), skip = Math.max(0, s.sinceMs / 1000), at = i => Math.max(0, [6.2, 3.2, 1][i] - skip), h = { 1: 10, 2: 7.5, 3: 5.5 };
    const col = i => top[i] ? `<div class="tower ${top[i].place === 1 ? 'first' : ''}" style="--d:${at(i)}s">${top[i].place === 1 ? crown : ''}${sticker(top[i].av)}<div class="pile" style="--h:${h[top[i].place]}rem;--c:${['#ffe100', '#dcdce2', '#ff9d5c'][top[i].place - 1]}"><b>${top[i].score}</b></div><span class="tag">${esc(top[i].name)}</span></div>` : '';
    scene.innerHTML = `<div class="final"><h2>${ransom('Siegerehrung', 'sieg')}</h2><div class="podium">${col(1)}${col(0)}${col(2)}</div>
      <aside class="clip" style="--d:${at(0) + 1.6}s;clip-path:${tear('clip', { d: .6 })}"><h3>Der Quatsch des Abends</h3>${s.best?.length ? `<ul>${s.best.map(b => `<li><q>${esc(b.text)}</q><small>${esc(b.cat)} mit ${b.letter}, von ${b.who.map(id => esc(by(id)?.name ?? 'jemandem')).join(' und ')}, ${b.stars} ${b.stars === 1 ? 'Stern' : 'Sterne'}</small></li>`).join('')}</ul>` : '<p style="margin-top:.8rem">Heute hat niemand einen Stern vergeben. Sehr ernste Runde.</p>'}</aside>
      <div class="foot"><p class="rest">${rest.map(p => `${p.place}. ${esc(p.name)} ${p.score}`).join(' &nbsp; ')}</p><button class="go" data-main>Noch mal spielen</button></div></div>`;
    $('[data-main]').onclick = () => next();
    if (skip < 1) { [2, 1].forEach(i => top[i] && later(() => sound.slap(true), at(i) * 1000 + 300)); later(() => sound.drumroll(2200), (at(0) - 2.2) * 1000); }
    later(() => { if (skip < 7) { sound.reveal(); sound.fanfare(true); } if (!reduced) confetti($('.final')); }, at(0) * 1000 + 200);
    later(() => sound.music('board'), at(0) * 1000 + 4200);
  },
};
const tower = (p, H) => `<div class="tower">${sticker(p.av)}<div class="pile" style="--h:${H(p.score)};--h0:${H(p.prev)};--c:${THINGS[p.av.o].c}"><b>${p.score}</b></div><span class="tag">${esc(p.name)}</span></div>`;

/** Abstimmung und Auflösung: gleiche Wand, bei der Auflösung kommen Namen, Stempel und Punkte dazu. */
const LABEL = { dup: 'Doppelt', letter: 'Falscher Buchstabe', out: 'Abgelehnt', solo: 'Einzige richtige' };
function judge(s, late) {
  const done = s.phase === 'result', cat = s.cats[s.item - 1], long = Math.max(0, ...s.entries.map(e => e.text.length)), n = s.entries.length;
  const fs = Math.max(1.15, Math.min(3.1, (n < 5 ? 3.1 : n < 7 ? 2.5 : n < 10 ? 2 : 1.45) * (long > 26 ? .8 : 1)));
  scene.innerHTML = `<div class="judge"><div class="topic">${ransom(s.letter, 'L' + s.letter, { cls: 'letter' })}<h2 class="${done ? '' : 'pop'}">${ransom(cat, cat, { max: 14 })}</h2></div>
    <div class="answers" style="--fs:${done && n > 4 ? fs * .88 : fs}rem">${n ? s.entries.map((e, i) => {
      const d2 = late ? 0 : 350 + i * 420;
      return strip(e.text, e.text + s.item, `data-st="${e.state ?? ''}"`, done ? `${LABEL[e.state] ? `<b class="stamp verdict">${LABEL[e.state]}</b>` : ''}<div class="res">${e.who.map(by).filter(Boolean).map(p => `<span class="who">${sticker(p.av)}<span class="tag">${esc(p.name)}</span></span>`).join('')}${e.stars ? `<span class="stars" role="img" aria-label="${e.stars} Sterne">${star.repeat(Math.min(5, e.stars))}</span>` : ''}<b class="pts ${e.pts ? 'win' : ''}">${e.pts ? '+' + e.pts : 0}</b></div>` : '').replace('class="strip', `class="${e.state ?? ''} strip`).replace('style="', `style="--d2:${d2}ms;--d:${done ? 0 : 400 + i * 220}ms;${done ? 'animation:none;' : ''}`);
    }).join('') : '<p class="none">Dazu ist niemandem etwas eingefallen.</p>'}</div>
    <div class="foot">${done ? (n ? `<p class="rules">Eigene Idee 10, doppelte 5, einzige richtige 20. Jeder Stern +5. Abgelehnt 0.</p>` : '<span></span>') : timerHtml}<div class="side"><span id="count"></span><button class="${done ? 'go' : 'plain'}" ${done ? 'data-main' : ''} id="now">${done ? 'Weiter' : 'Jetzt auflösen'}</button></div></div></div>`;
  $('#now').onclick = () => next();
}

/** Nachträge, ohne die Ansicht neu aufzubauen. */
const live = {
  lobby(s, old) {
    const wall = $('.wall'), ids = new Set(s.players.map(p => p.id));
    if (!s.players.length) wall.innerHTML = '<p class="empty">Noch klebt hier niemand. Handy raus und Code scannen!</p>';
    else {
      $('.empty')?.remove(); $$('.kid', wall).forEach(k => ids.has(k.dataset.id) || k.remove());
      for (const p of s.players) {
        const el = $(`[data-id="${p.id}"]`, wall), html = kid(p, `<button data-kick="${p.id}" aria-label="${esc(p.name)} entfernen">Entfernen</button>`);
        if (!el) { wall.insertAdjacentHTML('beforeend', html); if (old) { sound.join(); sound.slap(); } }
        else if (el.dataset.av !== JSON.stringify(p.av)) { $('.sticker', el).outerHTML = sticker(p.av); }
        const cur = $(`[data-id="${p.id}"]`, wall); cur.dataset.av = JSON.stringify(p.av); cur.classList.toggle('off', !p.on);
      }
      wall.classList.toggle('many', s.players.length > 8);
      $$('[data-kick]', wall).forEach(b => { b.onclick = async () => { b.blur(); if (await ask(`${by(b.dataset.kick)?.name ?? 'Diese Person'} aus der Runde nehmen?`, 'Entfernen')) net.send({ t: 'kick', id: b.dataset.kick }); }; });
    }
    const start = $('#start'); start.disabled = s.players.length < 2; start.textContent = start.disabled ? (s.players.length ? 'Noch eine Person' : 'Ab 2 Leuten') : 'Los geht’s';
    if (old && JSON.stringify([old.settings, old.own]) === JSON.stringify([s.settings, s.own])) return;
    const seg = (label, key, list, unit = '') => `<div role="group" aria-label="${label}"><span>${label}</span>${list.map(v => `<button class="chip" data-k="${key}" data-v="${v}" aria-pressed="${s.settings[key] === v}">${v}${unit}</button>`).join('')}</div>`;
    $('.opts').innerHTML = seg('Buchstaben', 'rounds', [4, 6, 8, 12]) + seg('Zeit', 'seconds', [30, 45, 60], ' s');
    $('.packs').innerHTML = packs.map(p => `<button class="chip" data-p="${esc(p)}" aria-pressed="${s.settings.packs.includes(p)}">${esc(p)}</button>`).join('') + `<button class="chip" id="mine" aria-pressed="${s.own.length > 0}">Eigene${s.own.length ? ` (${s.own.length})` : ' dazu'}</button>`;
    $$('[data-k]').forEach(b => { b.onclick = () => { sound.snip(); change({ [b.dataset.k]: +b.dataset.v }); }; });
    $$('[data-p]').forEach(b => { b.onclick = () => { sound.snip(); const on = S.settings.packs, p = b.dataset.p; const nx = on.includes(p) ? on.filter(x => x !== p) : [...on, p]; if (nx.length) change({ packs: nx }); }; });
    $('#mine').onclick = () => { drawOwn(); $('#own').showModal(); $('#oc').focus(); };
  },
  write(s, old) {
    if (old) for (const p of s.players) if ((old.players.find(o => o.id === p.id)?.n ?? 0) < p.n) sound.snip();
    $('.crew').innerHTML = s.players.map(p => kid(p, `<div class="pips">${s.cats.map((_, i) => `<i class="${i < p.n ? 'on' : ''}"></i>`).join('')}</div>`, p.done ? 'ok' : '')).join('');
  },
  vote(s, old) {
    const n = s.players.filter(p => p.done).length;
    if (old && n > old.players.filter(p => p.done).length) sound.locked();
    $('#count').textContent = `${n} von ${s.players.length} haben abgestimmt`;
  },
};
live.last = live.write;

// ---------- Eigene Kategorien ----------
function drawOwn() {
  $('#ownList').innerHTML = own.map((c, i) => `<li>${esc(c)}<button type="button" data-del="${i}" aria-label="${esc(c)} löschen">Löschen</button></li>`).join('');
  $$('[data-del]').forEach(b => { b.onclick = () => { own.splice(+b.dataset.del, 1); saveOwn(); }; });
}
function saveOwn() { store.set('own', own); net.send({ t: 'settings', settings: { own } }); drawOwn(); }
function addOwn() { const c = $('#oc').value.trim(); if (!c || own.length >= 30) return; if (!own.includes(c)) own.push(c); $('#oc').value = ''; saveOwn(); sound.slap(); $('#oc').focus(); }
$('#oadd').onclick = addOwn;
$('#oc').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addOwn(); } };
