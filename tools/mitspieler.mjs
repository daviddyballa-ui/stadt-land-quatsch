// Testhilfe: lässt erfundene Mitspieler gegen das lokale Spiel antreten. node tools/mitspieler.mjs <PIN> <Anzahl> [Tempo in s]
const [pin, count = 5, tempo = 6] = process.argv.slice(2), URL = 'http://localhost:4180/rest/v1/rpc/quatsch';
const rpc = async m => (await fetch(URL, { method: 'POST', body: JSON.stringify({ m }) })).json(), wait = ms => new Promise(r => setTimeout(r, ms));
const W = 'Affe im Anzug|Apfelmus|Ampel|Achterbahn;Badehose|Brokkoli|Bademeister|Blockflöte;Clown|Campingstuhl|Currywurst|Chamäleon;Dackel|Dosenöffner|Dudelsack|Donnerwetter;Eierbecher|Elefant|Erbsensuppe|Esel;Föhn|Frosch|Faultier|Fußpilz;Gurke|Gummistiefel|Gartenzwerg|Gans;Hosenträger|Hamster|Heizung|Hexe;Igel|Insel|Ingwertee|Iglu;Jodler|Joghurt|Jogginghose|Jaguar;Käse mit Sahne|Krokodil im Bademantel|Kaktus|Kuddelmuddel;Lama|Leberwurst|Luftmatratze|Lokführer;Maulwurf|Mülltonne|Mettbrötchen|Mumie;Nasenbär|Nudelsieb|Nachthemd|Nilpferd;Oma|Ohrwurm|Osterhase|Ofenkartoffel;Pudel|Pizza|Pantoffel|Pinguin auf Rollschuhen;Qualle|Quark|Quietscheente|Querflöte;Rasenmäher|Rollmops|Regenschirm|Ritter;Socke|Schnitzel|Seekuh|Staubsauger;Toaster|Tintenfisch|Tante|Trompete;Unterhose|Uhu|Uroma|U-Boot;Vogelscheuche|Vulkan|Vampir|Vanillepudding;Waschbär|Wurstbrot|Wackelpudding|Wikinger;Zahnbürste|Ziege|Zwiebel|Zauberer'.split(';').map(x => x.split('|'));
await Promise.all(['Oma', 'Ben', 'Tante Ute', 'Mia', 'Opa Heinz', 'Kyla', 'Papa', 'Jo', 'Lena', 'Maximilian', 'Emre'].slice(0, +count).map(async (name, i) => {
  const [j] = await rpc({ t: 'join', pin, name, av: { o: (i * 5 + 1) % 12, f: i % 6 } }), me = { pin, token: j.token }; let did = '';
  if (j.t !== 'joined') return console.log(name, j);
  for (;;) {
    const s = (await rpc({ t: 'poll', ...me })).find(x => x.t === 'state'); if (!s) return;
    const at = (s.phase === 'last' ? 'write' : s.phase) + s.round + s.item;
    if (at !== did && s.chooser === s.me && ['pick', 'board'].includes(s.phase)) { did = at; await wait(tempo * 500); await rpc(s.phase === 'pick' ? { t: 'pick', ...me, round: s.round, i: Math.floor(Math.random() * 4) } : { t: 'go', ...me, round: s.round }); }
    if (at !== did && s.phase === 'write') { did = at; const a = []; for (const _ of s.cats) { await wait(tempo * 250 + Math.random() * tempo * 400); const w = W.find(x => x[0][0] === s.letter) ?? [s.letter]; a.push(Math.random() < .08 ? 'Hm, keine Ahnung' : Math.random() < .1 ? '' : w[Math.floor(Math.random() * w.length)]); await rpc({ t: 'draft', ...me, round: s.round, answers: a }); } await rpc({ t: 'done', ...me, round: s.round, answers: a }); }
    if (at !== did && s.phase === 'vote') { did = at; await wait(1500 + Math.random() * tempo * 500); const o = s.entries.filter(e => !s.mine.includes(e.k)); await rpc({ t: 'vote', ...me, round: s.round, item: s.item, no: o.length > 1 && Math.random() < .6 ? o[Math.floor(Math.random() * o.length)].k : null, star: o.length ? o[Math.floor(Math.random() * o.length)].k : null }); }
    await wait(700);
  }
}));
