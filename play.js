import { $, $$, esc, connect, store, uuid } from './common.js?v=3';
import { ransom, strip, tear, cut, roundColor, COLORS, confetti } from './paper.js';
import { sticker, DEFS, OPTIONS, randomAvatar, nameOf, star, cross, crown } from './art.js';
document.body.insertAdjacentHTML('afterbegin', DEFS);

const app = $('#app'), digits = s => String(s ?? '').replace(/\D/g, '').slice(0, 6);
const urlPin = digits(new URLSearchParams(location.search).get('pin'));
const okAv = a => a && Object.entries(OPTIONS).every(([k, n]) => Number.isInteger(a[k]) && a[k] >= 0 && a[k] < n);
let av = store.get('avatar'); if (!okAv(av)) av = randomAvatar();
let session = store.get('session'); if (session && urlPin && session.pin !== urlPin) session = null;
let pin = urlPin, name = store.get('name', ''), error = null, note = '', busy = false, editing = false, key = uuid();
let local = session ? 'connecting' : pin.length === 6 ? 'join' : 'home', state = null, end = 0, screen = '', clock, timer;
let sheet = { round: 0, answers: [], done: false }, ballot = { at: '', no: null, star: null, sent: false }, draftTimer;
const say = t => { $('#live').textContent = t; }, me = () => state.players.find(p => p.id === state.me);

// ---------- Verbindung ----------
const net = connect({
  onOpen() { if (session) net.send({ t: 'join', pin: session.pin, token: session.token, resume: true }); render(); },
  onStatus(ok) { $('#net').hidden = ok; },
  onMessage(m, sent) { on[m.t]?.(m, sent); },
});
$('#net').onclick = () => location.reload();
const on = {
  joined(m) { session = { pin: m.pin, token: m.token }; store.set('session', session); pin = m.pin; busy = false; error = null; note = ''; },
  state(m) {
    if (!session || m.pin !== session.pin) return;
    state = m; end = Date.now() + m.duration - m.sinceMs;
    if (['write', 'last'].includes(m.phase) && sheet.round !== m.round) { sheet = { round: m.round, answers: m.cats.map((_, i) => m.answers?.[i] ?? ''), done: !!m.done }; }
    if (m.phase === 'lobby') sheet.round = 0; else editing = false;
    const at = m.round + '/' + m.item; if (m.phase === 'vote' && ballot.at !== at) ballot = { at, no: null, star: null, sent: !!m.voted };
    render();
  },
  error(m, sent) {
    if (m.code === 'lost') { if (sent?.t === 'done') sheet.done = false; if (sent?.t === 'vote') ballot.sent = false; screen = ''; return render(); }
    if (session) { if (m.code === 'gone' || m.code === 'pin') drop('Das Spiel gibt es nicht mehr. Gib eine neue PIN ein.', true); return; }
    busy = false; error = { code: m.code === 'name' ? 'name' : 'pin', text: m.text || 'Das hat nicht geklappt. Versuch es noch mal.' };
    local = error.code === 'pin' ? 'home' : 'join'; screen = ''; render(); $('#' + error.code)?.focus();
  },
  gone() { drop('Das Spiel gibt es nicht mehr. Gib eine neue PIN ein.', true); },
  kicked() { drop('Du bist nicht mehr in der Runde. Du kannst wieder einsteigen.'); },
};
function drop(text = '', noPin) { session = state = null; store.set('session', null); key = uuid(); busy = false; sheet.round = 0; if (noPin) pin = ''; note = text; local = pin.length === 6 ? 'join' : 'home'; screen = ''; render(); say(text); }

// ---------- Schreiben ----------
const letterOk = v => { const s = v.toLowerCase().replace(/^[^\p{L}\p{N}]*(der|die|das|den|dem|ein|eine|einen|einem|einer)\s+(?=[\p{L}\p{N}])/u, '').normalize('NFD').replace(/[^a-z0-9ß]/g, ''); return !s || s[0] === state.letter.toLowerCase(); };
const draft = () => { clearTimeout(draftTimer); draftTimer = null; if (!sheet.done) net.send({ t: 'draft', round: sheet.round, answers: sheet.answers }); };
function hand() { clearTimeout(draftTimer); draftTimer = null; sheet.done = true; net.send({ t: 'done', round: sheet.round, answers: sheet.answers }); navigator.vibrate?.(60); render(); }
function sendVote() { if (ballot.sent) return; ballot.sent = true; net.send({ t: 'vote', round: state.round, item: state.item, no: ballot.no, star: ballot.star }); render(); }

// ---------- Ansichten ----------
function pick() {
  if (!state) return { home: ['home', home], join: ['join', join], connecting: ['connecting', () => mid('<p class="note">Verbinde…</p>')] }[local];
  const at = `${state.phase}:${state.round}:${state.item}`;
  switch (state.phase) {
    case 'lobby': return editing ? ['edit', edit] : ['lobby', lobby];
    case 'intro': return [at, () => mid(`<p class="note">Buchstabe ${state.round} von ${state.rounds}</p>${sticker(me().av, 'boil')}<p class="note">${state.chooser === state.me ? 'Du bist dran! Gleich suchst du die Kategorie aus.' : 'Schau auf den großen Bildschirm. Gleich fällt der Buchstabe.'}</p>`)];
    case 'pick': return state.chooser === state.me ? [at, picker] : [at, () => mid(`${sticker(boss()?.av, 'boil')}<p class="note">${esc(boss()?.name ?? 'Jemand')} sucht gerade die Kategorie aus. Denk schon mal an Wörter mit ${state.letter}.</p>`)];
    case 'write': case 'last': return sheet.done ? ['handed:' + state.round, handed] : ['write:' + state.round, write, writeLive];
    case 'vote': return state.mine === undefined ? ['load', () => mid('<p class="note">Die Schnipsel kommen…</p>')] : !ballot.sent && state.entries.some(e => !state.mine.includes(e.k)) ? [at, vote] : [at + 'ok', () => mid(`${sticker(me().av, 'boil')}<p class="note">${ballot.sent ? 'Abgestimmt.' : 'Hier gibt es nur deine Antwort.'} Schau auf den großen Bildschirm.</p>`)];
    case 'result': return state.mine === undefined ? [screen || 'load', () => mid('')] : [at, result];
    case 'board': return [at, () => mid(`${sticker(me().av)}<p class="note">Du bist auf Platz ${place()}</p><p class="score num">${me().score}</p><p class="note">Punkte</p>${state.chooser === state.me ? '<button class="go wide" id="go">Nächsten Buchstaben ziehen</button>' : `<p class="note">${esc(boss()?.name ?? 'Jemand')} zieht gleich den nächsten Buchstaben.</p>`}`), wireGo];
    case 'final': { const left = 6800 - state.sinceMs - (Date.now() - got); if (left > 0) { timer = setTimeout(render, left + 30); return ['final:wait', () => mid(`${sticker(me().av, 'boil')}<p class="note">Trommelwirbel auf dem großen Bildschirm…</p>`)]; } return ['final', final]; }
  }
}
const boss = () => state.players.find(p => p.id === state.chooser);
const wireGo = () => { const b = $('#go'); if (b) b.onclick = () => { b.disabled = true; net.send({ t: 'go', round: state.round }); }; };
let got = 0;
const place = () => 1 + state.players.filter(p => p.score > me().score).length;
function render() {
  clearTimeout(timer); if (state !== render.last) { got = Date.now(); render.last = state; }
  const [k, view, update] = pick();
  document.body.style.background = !state || state.phase === 'lobby' ? COLORS[0] : state.phase === 'final' ? '#c9155f' : roundColor(state);
  document.documentElement.style.setProperty('--bg', document.body.style.background);
  if (k !== screen) { screen = k; clearInterval(clock); app.innerHTML = view(); app.scrollTop = 0; after[view.name]?.(); }
  update?.();
}
const fit = t => Math.min(3.4, 21 / t.length).toFixed(2) + 'rem';
const mid = html => `<div class="mid">${html}</div>`, after = {};
const prob = c => `<p class="problem" id="${c}-p" role="alert">${error?.code === c ? esc(error.text) : ''}</p>`;
function home() {
  return mid(`<h1 class="title">${ransom('Stadt Land Quatsch', 'titel7')}</h1>${note ? `<p class="note">${esc(note)}</p>` : ''}<form class="card" id="f" novalidate style="clip-path:${tear('home', { d: .4 })}"><label for="pin">PIN vom großen Bildschirm</label><input id="pin" inputmode="numeric" autocomplete="off" enterkeyhint="go" maxlength="7" value="${esc(pin)}" aria-describedby="pin-p">${prob('pin')}<button class="go wide">Mitspielen</button></form><a class="link" href="./host.html?neu">Neues Spiel auf diesem Gerät zeigen</a>`);
}
after.home = () => { $('#f').onsubmit = e => { e.preventDefault(); pin = digits($('#pin').value); if (pin.length < 6) { $('#pin-p').textContent = 'Die PIN hat sechs Ziffern.'; return; } error = null; note = ''; local = 'join'; render(); }; };
const maker = () => `<div class="maker">${sticker(av)}<button type="button" data-a="o" data-d="-1" aria-label="Vorige Figur">‹</button><button type="button" data-a="o" data-d="1" aria-label="Nächste Figur" style="grid-column:3;grid-row:1">›</button><button type="button" data-a="f" data-d="-1" aria-label="Voriges Gesicht" style="grid-column:1;grid-row:2;margin-top:.5rem">‹</button><button type="button" data-a="f" data-d="1" aria-label="Nächstes Gesicht" style="grid-column:3;grid-row:2;margin-top:.5rem">›</button><small>${nameOf(av)}: oben Figur, unten Gesicht</small></div>`;
function wireMaker() { $$('[data-a]').forEach(b => { b.onclick = () => { const k = b.dataset.a, n = OPTIONS[k]; av = { ...av, [k]: (av[k] + +b.dataset.d + n) % n }; store.set('avatar', av); $('.maker .sticker').outerHTML = sticker(av); $('.maker small').textContent = nameOf(av) + ': oben Figur, unten Gesicht'; }; }); }
function join() {
  return mid(`<h1 class="title" style="font-size:2.7rem">${ransom('Stadt Land Quatsch', 'titel7')}</h1>${note ? `<p class="note">${esc(note)}</p>` : ''}<form class="card" id="f" novalidate style="clip-path:${tear('join', { d: .4 })}">${maker()}<label for="name">Dein Name</label><input id="name" maxlength="14" autocomplete="nickname" autocapitalize="words" spellcheck="false" enterkeyhint="go" value="${esc(name)}" aria-describedby="name-p">${prob('name')}<button class="go wide" id="in">An die Wand kleben</button></form><button class="link" id="other" type="button">Andere PIN eingeben</button>`);
}
after.join = () => {
  wireMaker(); $('#other').onclick = () => { local = 'home'; pin = ''; error = null; render(); };
  $('#f').onsubmit = e => { e.preventDefault(); if (busy) return; name = $('#name').value.trim(); if (!name) { $('#name-p').textContent = 'Gib noch deinen Namen ein.'; return $('#name').focus(); } store.set('name', name); busy = true; $('#in').disabled = true; $('#in').textContent = 'Klebt gleich…'; net.send({ t: 'join', pin, name, av, token: key }); };
};
function lobby() { return mid(`${sticker(me().av, 'boil')}<h1 class="title" style="font-size:${fit(me().name)}">${ransom(me().name, me().name)}</h1><p class="note">Du klebst an der Wand. Gleich geht es los.</p><button class="go" id="ed">Figur ändern</button><button class="link" id="bye">Runde verlassen</button>`); }
after.lobby = () => { $('#ed').onclick = () => { av = { o: me().av.o, f: me().av.f }; editing = true; render(); }; $('#bye').onclick = () => { net.send({ t: 'leave' }); drop('', true); }; };
function edit() { return mid(`<div class="card" style="clip-path:${tear('edit', { d: .4 })}">${maker()}<button class="go wide" id="ok">So bleibt es</button></div>`); }
after.edit = () => { wireMaker(); $('#ok').onclick = () => { me().av = { ...av }; net.send({ t: 'avatar', av }); editing = false; render(); }; };

function picker() { return `<div class="picker">${bar('Such eine Kategorie aus')}${state.cats.map((c, i) => `<button type="button" class="opt" data-i="${i}" style="--r:${[-1, .8, -.6, 1][i]}deg;clip-path:${cut(c, .3)}">${esc(c)}</button>`).join('')}</div>`; }
after.picker = () => {
  $$('.opt').forEach(b => { b.onclick = () => { $$('.opt').forEach(x => { x.disabled = true; x.classList.toggle('no', x !== b); }); navigator.vibrate?.(40); net.send({ t: 'pick', round: state.round, i: +b.dataset.i }); }; });
  tick(() => {}); navigator.vibrate?.([60, 40, 60]);
};
const bar = text => `<header class="bar">${ransom(state.letter, 'L' + state.letter)}<span class="t">${text}</span><b class="num" id="sec"></b></header>`;
function tick(done) { const run = () => { const s = Math.max(0, Math.ceil((end - Date.now()) / 1000)), el = $('#sec'); if (el) { el.textContent = s; el.classList.toggle('hot', s <= 10); } if (end - Date.now() <= 0) done(); }; run(); clock = setInterval(run, 200); }
function write() {
  return `<form class="write one" id="f" novalidate>${bar('Alles mit ' + state.letter)}<p class="halt" id="halt" role="alert" hidden></p>${state.cats.map((c, i) => `<div class="field" style="--r:${[-.7, .5, -.4, .7, -.5][i]}deg;clip-path:${cut(c, .3)}"><label for="a${i}">${esc(c)}</label><input id="a${i}" data-i="${i}" maxlength="40" autocomplete="off" autocapitalize="sentences" spellcheck="false" enterkeyhint="${i < state.cats.length - 1 ? 'next' : 'done'}" value="${esc(sheet.answers[i])}"><small></small></div>`).join('')}<button class="go wide stop" type="button" id="stop"></button></form>`;
}
after.write = () => {
  let flushed = false;
  $$('.field input').forEach((el, i, all) => {
    const hint = () => { el.nextElementSibling.textContent = letterOk(el.value) ? '' : `Beginnt nicht mit ${state.letter}`; };
    el.oninput = () => { sheet.answers[i] = el.value; hint(); stopButton(); draftTimer ||= setTimeout(draft, 600); };
    el.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); all[i + 1] ? all[i + 1].focus() : el.blur(); } }; hint();
  });
  $('#f').onsubmit = e => e.preventDefault(); $('.field input').focus({ preventScroll: true });
  $('#stop').onclick = hand;
  // Beim Ablauf der Zeit geht der letzte Stand noch raus.
  tick(() => { if (!flushed) { flushed = true; draft(); $$('.field input').forEach(x => { x.readOnly = true; }); $('#stop').disabled = true; } });
};
function stopButton() { const b = $('#stop'); if (!b) return; const left = sheet.answers.filter(a => !a.trim()).length; b.disabled = left > 0 && state.phase === 'write'; b.textContent = state.phase === 'last' ? 'Abgeben' : left ? 'Erst schreiben, dann STOPP' : 'STOPP!'; }
function writeLive() { stopButton(); const h = $('#halt'); if (state.phase === 'last' && h.hidden) { h.textContent = `${state.players.find(p => p.id === state.stopper)?.name ?? 'Jemand'} hat STOPP gedrückt. Schnell noch fertig schreiben!`; h.hidden = false; app.scrollTo({ top: 0 }); navigator.vibrate?.([80, 60, 80]); } }
function handed() { return mid(`${sticker(me().av, 'boil')}<p class="note">Abgegeben. Die anderen schwitzen noch.</p><button class="go" id="back">Doch noch etwas ändern</button>`); }
after.handed = () => { $('#back').onclick = () => { sheet.done = false; draft(); render(); }; };

function vote() {
  return `<div class="vote">${bar('Was zählt?')}<h1>${ransom(state.cats[state.item - 1], state.cats[state.item - 1], { max: 12 })}</h1><p class="hint">Ein Stern für die lustigste Antwort, ein Kreuz für eine, die nicht zählen soll. ${state.players.length > 2 ? 'Raus ist sie erst, wenn genug andere auch dagegen sind.' : 'Mit deinem Kreuz ist sie raus.'}</p>${state.entries.map(e => { const mine = state.mine.includes(e.k); return `<div class="item" data-k="${e.k}">${strip(e.text, e.text + state.item)}${mine ? '<em>Das ist deine.</em>' : `${e.fits ? `<button type="button" class="st" aria-pressed="false" aria-label="Stern für ${esc(e.text)}">${star}</button><button type="button" class="no" aria-pressed="false" aria-label="${esc(e.text)} zählt nicht">${cross}</button>` : '<em style="grid-column:3">Falscher Buch&shy;stabe</em>'}`}</div>`; }).join('')}<button class="go wide" id="ok">Fertig</button></div>`;
}
after.vote = () => {
  const draw = () => $$('.item').forEach(el => { const k = +el.dataset.k; $('.st', el)?.setAttribute('aria-pressed', ballot.star === k); $('.no', el)?.setAttribute('aria-pressed', ballot.no === k); el.classList.toggle('nix', ballot.no === k); });
  $$('.item').forEach(el => { const k = +el.dataset.k; if ($('.st', el)) $('.st', el).onclick = () => { ballot.star = ballot.star === k ? null : k; if (ballot.no === k) ballot.no = null; draw(); }; if ($('.no', el)) $('.no', el).onclick = () => { ballot.no = ballot.no === k ? null : k; if (ballot.star === k) ballot.star = null; draw(); }; });
  $('#ok').onclick = sendVote; tick(sendVote); draw();
};
function result() {
  const e = state.entries.find(x => x.who.includes(state.me));
  if (!e) return mid(`${sticker(me().av)}<p class="note">Hier hattest du nichts stehen.</p>`);
  const T = { ok: 'Zählt', dup: 'Doppelt', solo: 'Einzige richtige', letter: 'Falscher Buchstabe', out: 'Abgelehnt' };
  return mid(`${strip(e.text, e.text + state.item, 'data-big')}<b class="stamp ${['ok', 'solo'].includes(e.state) ? 'good' : ''}">${T[e.state]}</b><p class="score num">${e.pts ? '+' + e.pts : 0}</p><p class="note">${e.stars ? `Davon ${e.stars * 5} für ${e.stars === 1 ? 'einen Stern' : e.stars + ' Sterne'}.` : ({ dup: 'Jemand hatte dieselbe Idee, deshalb nur 5.', out: 'Zu viele waren dagegen.', letter: 'Die Antwort beginnt nicht mit ' + state.letter + '.' })[e.state] ?? ''}</p>`);
}
after.result = () => { const b = $('[data-big]'); if (b) b.style.fontSize = '1.8rem'; };
function final() { const p = place(); return mid(`${p === 1 ? crown.replace('class="crown"', 'class="crown" style="width:7rem;margin-bottom:-1.8rem"') : ''}${sticker(me().av, 'boil')}<h1 class="title" style="font-size:${fit(p === 1 ? 'Gewonnen!' : 'Platz 1')}">${ransom(p === 1 ? 'Gewonnen!' : `Platz ${p}`, 'p' + p)}</h1><p class="score num">${me().score}</p><p class="note">Punkte voller Quatsch</p>`); }
after.final = () => { if (place() === 1) confetti(app, 40); };
render();
