import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../tools/db.mjs';
const { db, call } = await openDb();
after(() => db.close());
const state = l => l.find(m => m.t === 'state'), code = l => l.find(m => m.t === 'error')?.code;
const q = async (s, p) => (await db.query(s, p)).rows;
const skip = (pin, ms) => q(`update quatsch.rooms set since = since - $2 * interval '1 ms' where pin = $1`, [pin, ms]);
async function setup(names, settings = {}) {
  const [c] = await call({ t: 'create', settings });
  const host = (t, x = {}) => call({ t, pin: c.pin, token: c.token, ...x });
  const next = async (x = {}) => { const s = state(await host('poll')); await skip(c.pin, 500); return state(await host('next', { from: s.phase, round: s.round, item: s.item, ...x })); };
  const ps = [];
  for (const name of names) { const j = (await call({ t: 'join', pin: c.pin, name, av: { o: 3, f: 99 } }))[0]; ps.push({ ...j, send: (t, x = {}) => call({ t, pin: c.pin, token: j.token, ...x }) }); }
  const pick = async L => { await next(); if (L) await q('update quatsch.rooms set letters = $2 where pin = $1', [c.pin, L]); await skip(c.pin, 6000); return state(await host('poll')); };
  const write = async L => { const s = await pick(L); return state(await ps.find(p => p.id === s.chooser).send('pick', { round: s.round, i: 0 })); };
  return { c, host, next, ps, write, pick };
}
const by = (s, text) => s.entries.find(e => e.text === text);

test('Vergleich ignoriert Artikel, Umlaute und Satzzeichen', async () => {
  const n = async s => (await q('select quatsch.norm($1) r', [s]))[0].r;
  assert.equal(await n('Der Käse!'), await n('käse')); assert.equal(await n('Dieter'), 'dieter'); assert.equal(await n('Die'), 'die'); assert.equal((await n('Äpfel'))[0], 'a');
});
test('Beitritt: PIN, Name, doppelter Name, Start erst zu zweit', async () => {
  assert.equal(code(await call({ t: 'join', pin: '000000', name: 'A' })), 'pin');
  const g = await setup(['Ada']);
  assert.equal(code(await call({ t: 'join', pin: g.c.pin, name: ' ' })), 'name');
  assert.equal(code(await call({ t: 'join', pin: g.c.pin, name: 'ada' })), 'name');
  assert.equal((await g.next()).phase, 'lobby');
  await call({ t: 'join', pin: g.c.pin, name: 'Bo' });
  const s = await g.next(); assert.equal(s.phase, 'intro'); assert.deepEqual(s.cats, []); assert.ok(s.chooser); assert.match(s.letter, /^[A-Z]$/);
});
test('Reihum sucht eine Person aus vier Kategorien aus', async () => {
  const g = await setup(['Ada', 'Bo', 'Cy'], { rounds: 4, own: ['Meins', ' ', 'Deins <b>'] }), order = [], played = [];
  for (let round = 1; round <= 4; round++) {
    let s = await g.pick(); assert.equal(s.phase, 'pick'); assert.equal(new Set(s.cats).size, 4);
    if (round === 1) assert.ok(s.cats.includes('Meins') && s.cats.includes('Deins b'));
    assert.ok(!s.cats.some(c => played.includes(c)), 'Gespieltes kommt nicht wieder');
    const me = g.ps.find(p => p.id === s.chooser), other = g.ps.find(p => p.id !== s.chooser), want = s.cats[2]; order.push(s.chooser);
    assert.equal(state(await other.send('pick', { round, i: 1 })).phase, 'pick', 'andere dürfen nicht');
    assert.equal(state(await me.send('pick', { round, i: 7 })).phase, 'pick');
    if (round === 2) { await skip(g.c.pin, 16000); s = state(await other.send('poll')); assert.equal(s.cats.length, 1, 'nach Ablauf entscheidet der Zufall'); }
    else { s = state(await me.send('pick', { round, i: 2 })); assert.deepEqual(s.cats, [want]); }
    assert.equal(s.phase, 'write'); played.push(s.cats[0]);
    await g.next(); s = await g.next(); assert.equal(s.phase, round === 4 ? 'final' : 'board');
  }
  assert.deepEqual(order, [0, 1, 2, 0].map(i => g.ps[i].id));
});
test('Wer als Nächstes dran ist, zieht den Buchstaben am Handy', async () => {
  const g = await setup(['Ada', 'Bo']); await g.write(); await g.next(); let s = await g.next();
  assert.equal(s.phase, 'board'); assert.equal(s.chooser, g.ps[1].id);
  assert.equal(state(await g.ps[0].send('go', { round: 1 })).phase, 'board');
  s = state(await g.ps[1].send('go', { round: 1 })); assert.deepEqual([s.phase, s.round, s.chooser], ['intro', 2, g.ps[1].id]);
  assert.equal(state(await g.ps[1].send('go', { round: 1 })).round, 2, 'Doppeltipp zählt einmal');
});
test('Zwölf Buchstaben ohne Wiederholung, auch im zweiten Spiel', async () => {
  const g = await setup(['Ada', 'Bo'], { rounds: 12 });
  for (let game = 0; game < 2; game++) {
    const L = [];
    for (let i = 0; i < 12; i++) { const s = await g.write(); L.push(s.letter); await g.next(); await g.next(); }
    assert.equal(new Set(L).size, 12); assert.equal((await g.next()).phase, 'lobby');
  }
});
test('STOPP, geheime Abstimmung, Punkte', async () => {
  const g = await setup(['Ada', 'Bo', 'Cy', 'Di'], { rounds: 4 }), [a, b, c, d] = g.ps, r = { round: 1 };
  let s = await g.write('K'); assert.equal(s.phase, 'write');
  await b.send('draft', { ...r, answers: ['der käse'] }); await c.send('draft', { ...r, answers: ['Zebra'] }); await d.send('draft', { ...r, answers: ['Kuh'] });
  s = state(await a.send('done', { ...r, answers: [''] })); assert.equal(s.phase, 'write', 'leer stoppt nicht'); await a.send('draft', { ...r, answers: [''] });
  s = state(await a.send('done', { ...r, answers: ['Käse'] })); assert.equal(s.phase, 'last'); assert.equal(s.stopper, a.id);
  await skip(g.c.pin, 16000); s = state(await a.send('poll'));
  assert.equal(s.phase, 'vote'); assert.equal(s.entries.length, 3); assert.equal(s.mine.length, 1);
  assert.ok(!JSON.stringify(s.entries).includes('who'));
  const pub = (await q('select payload from realtime.log where topic = $1', ['quatsch:' + g.c.pin])).map(r => r.payload).filter(x => x.phase !== 'result');
  assert.equal((await q('select 1 from realtime.log where private is not true')).length, 0, 'Spielstände nur über den geschützten Kanal');
  assert.ok(!JSON.stringify(pub).includes('"who"') && !JSON.stringify(pub).includes('"answers"'));
  const K = Object.fromEntries(s.entries.map(e => [e.n > 1 ? 'dup' : e.text, e.k])), v = { round: 1, item: 1 };
  await a.send('vote', { ...v, no: K.Kuh, star: K.Zebra });
  await b.send('vote', { ...v, no: [K.Kuh, K.Zebra], star: K.dup }); // alte Handyseite schickt eine Liste: nur das erste Kreuz gilt. Eigener Stern zählt nicht
  await c.send('vote', { ...v, no: K.dup, star: K.Kuh }); // ein Kreuz allein reicht nicht
  s = state(await d.send('vote', { ...v, no: null, star: K.dup })); assert.equal(s.phase, 'result');
  const dup = s.entries.find(e => e.n > 1);
  assert.deepEqual([dup.state, dup.stars, dup.pts], ['dup', 1, 10]);
  assert.deepEqual([by(s, 'Zebra').state, by(s, 'Zebra').stars, by(s, 'Zebra').pts], ['letter', 0, 0]);
  assert.deepEqual([by(s, 'Kuh').state, by(s, 'Kuh').stars, by(s, 'Kuh').pts], ['out', 0, 0], '2 von 3 dagegen, Stern verfällt');
  assert.deepEqual(s.players.map(p => p.score), [10, 10, 0, 0]);
  s = await g.next(); assert.equal(s.phase, 'board');
  s = await g.write('K'); assert.deepEqual(s.players.map(p => p.n), [0, 0, 0, 0]);
  await a.send('draft', { round: 2, answers: ['Kalle'] }); s = await g.next(); assert.equal(s.phase, 'vote');
  for (const p of [b, c, d]) s = state(await p.send('vote', { round: 2, item: 1, no: null, star: null }));
  assert.equal(s.phase, 'result', 'Ada sieht nur die eigene Antwort und muss nicht abstimmen'); assert.equal(s.entries[0].state, 'solo'); assert.equal(s.players[0].score, 30);
  await g.next(); s = await g.next({ end: true }); assert.equal(s.phase, 'final'); assert.equal(s.best.length, 1);
  s = await g.next(); assert.equal(s.phase, 'lobby'); assert.deepEqual(s.players.map(p => p.score), [0, 0, 0, 0]);
});
test('Alle fertig beendet das Schreiben sofort', async () => {
  const g = await setup(['Ada', 'Bo']); await g.write();
  await g.ps[0].send('done', { round: 1, answers: ['x'] }); assert.equal(state(await g.ps[1].send('done', { round: 1, answers: ['y'] })).phase, 'vote');
});
test('Alte und fremde Nachrichten ändern nichts', async () => {
  const g = await setup(['Ada', 'Bo']); let s = await g.write();
  await g.ps[0].send('draft', { round: 9, answers: ['x'] }); s = state(await g.ps[0].send('next', { from: 'write', round: 1, item: 0 })); assert.equal(s.phase, 'write'); assert.deepEqual(s.answers, []);
  assert.equal((await call({ t: 'poll', pin: g.c.pin, token: 'x' }))[0].t, 'kicked'); assert.equal((await call({ t: 'resumeHost', pin: g.c.pin, token: 'x' }))[0].t, 'gone');
  assert.equal(code(await call([])), 'bad');
});

test('Zu zweit reicht ein Kreuz', async () => {
  const g = await setup(['Ada', 'Bo'], { rounds: 4 }), [a, b] = g.ps, r = { round: 1 };
  await g.write('K'); await a.send('done', { ...r, answers: ['Kuh'] });
  let s = state(await b.send('done', { ...r, answers: ['Kamel'] })); assert.equal(s.phase, 'vote');
  const k = t => s.entries.find(e => e.text === t).k, v = { ...r, item: 1 };
  await a.send('vote', { ...v, no: k('Kamel'), star: null }); s = state(await b.send('vote', { ...v, no: null, star: k('Kuh') }));
  assert.equal(by(s, 'Kamel').state, 'out'); assert.equal(by(s, 'Kuh').state, 'ok'); assert.equal(by(s, 'Kuh').pts, 15);
});
