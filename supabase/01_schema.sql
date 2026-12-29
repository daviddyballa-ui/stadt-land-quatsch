-- Stadt, Land, Quatsch. Alles liegt im eigenen Schema "quatsch", das die API nicht nach außen gibt.
-- Einziger Zugang von außen ist die Funktion public.quatsch(jsonb).
create schema if not exists quatsch;
revoke all on schema quatsch from public;

create table quatsch.cats (id int generated always as identity primary key, pack text not null, name text not null unique);
create table quatsch.rooms (
  pin text primary key, token uuid not null default gen_random_uuid(),
  phase text not null default 'lobby', round int not null default 0, item int not null default 0, v bigint not null default 1,
  since timestamptz not null default clock_timestamp(), duration int not null default 0,
  settings jsonb not null default '{"rounds":6,"seconds":45,"packs":["Klassiker","Quatsch"]}',
  own jsonb not null default '[]', seen text[] not null default '{}', offered text[] not null default '{}', chooser text, letters text not null default '',
  deck jsonb not null default '[]', entries jsonb not null default '[]', best jsonb not null default '[]', stopper text,
  created_at timestamptz not null default now(), touched_at timestamptz not null default now()
);
create table quatsch.players (
  id text primary key default substr(gen_random_uuid()::text, 1, 8), pin text not null references quatsch.rooms on delete cascade,
  token uuid not null default gen_random_uuid(), name text not null, av jsonb not null,
  score int not null default 0, prev int not null default 0, answers jsonb not null default '[]', done boolean not null default false, vote jsonb,
  seen_at timestamptz not null default clock_timestamp(), joined_at timestamptz not null default clock_timestamp()
);
create index players_pin on quatsch.players (pin);
create unique index players_name on quatsch.players (pin, lower(name));
alter table quatsch.cats enable row level security;
alter table quatsch.rooms enable row level security;
alter table quatsch.players enable row level security;

create function quatsch.clean(s text, n int) returns text language sql immutable set search_path = '' as $$
  select btrim(left(btrim(regexp_replace(coalesce(s, ''), '[[:cntrl:]<>[:space:]]+', ' ', 'g')), n))
$$;
-- Für den Vergleich: ohne Artikel, Umlautpunkte, Leer- und Satzzeichen. "Der Käse" = "käse".
create function quatsch.norm(s text) returns text language sql immutable set search_path = '' as $$
  select regexp_replace(translate(regexp_replace(lower(coalesce(s, '')), '^[^[:alnum:]]*(der|die|das|den|dem|ein|eine|einen|einem|einer)[[:space:]]+(?=[[:alnum:]])', ''),
    'äöüàáâéèêëíìîïóòôúùûñç', 'aouaaaeeeeiiiiooouuunc'), '[^a-z0-9ß]', '', 'g')
$$;
create function quatsch.avatar(a jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_object_agg(k, case when a->>k ~ '^\d{1,2}$' and (a->>k)::int < n then (a->>k)::int else 0 end) from (values ('o', 12), ('f', 6)) t(k, n)
$$;
create function quatsch.filled(a jsonb) returns int language sql immutable set search_path = '' as $$
  select count(*)::int from jsonb_array_elements_text(a) x where x <> ''
$$;

-- Was alle sehen dürfen. Wer was geschrieben hat, steht erst in der Auflösung drin.
create function quatsch.snapshot(r quatsch.rooms) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('t', 'state', 'v', r.v, 'pin', r.pin, 'phase', r.phase, 'round', r.round, 'item', r.item,
    'rounds', (r.settings->>'rounds')::int, 'sinceMs', greatest(0, round(extract(epoch from clock_timestamp() - r.since) * 1000)), 'duration', r.duration,
    'letter', case when r.phase in ('lobby', 'final') then null else right(r.letters, 1) end,
    -- In der Phase "pick" sind das die vier zur Auswahl, danach nur noch die gewählte.
    'chooser', case when r.phase not in ('lobby', 'final') then r.chooser end,
    'cats', case when r.phase in ('lobby', 'intro', 'final') then '[]' else coalesce(r.deck->(r.round - 1), '[]') end,
    'stopper', case when r.phase = 'last' then r.stopper end,
    'entries', case when r.phase = 'result' then r.entries
      when r.phase = 'vote' then (select coalesce(jsonb_agg(e - 'who' order by (e->>'k')::int), '[]') from jsonb_array_elements(r.entries) e) else '[]' end,
    'best', case when r.phase = 'final' then (select coalesce(jsonb_agg(b), '[]') from (select b from jsonb_array_elements(r.best) b order by (b->>'stars')::int desc, random() limit 3) x) end,
    'players', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'av', p.av, 'score', p.score, 'prev', p.prev,
        'on', p.seen_at > clock_timestamp() - interval '20 seconds', 'n', quatsch.filled(p.answers),
        'done', case when r.phase = 'vote' then p.vote is not null else p.done end) order by p.joined_at, p.id)
      from quatsch.players p where p.pin = r.pin), '[]'),
    'settings', r.settings, 'own', case when r.phase = 'lobby' then r.own end)
$$;

create function quatsch.apply_settings(r quatsch.rooms, s jsonb) returns quatsch.rooms language plpgsql stable set search_path = '' as $$
declare p jsonb;
begin
  if s->>'rounds' in ('4', '6', '8', '12') then r.settings := r.settings || jsonb_build_object('rounds', (s->>'rounds')::int); end if;
  if s->>'seconds' in ('30', '45', '60') then r.settings := r.settings || jsonb_build_object('seconds', (s->>'seconds')::int); end if;
  if jsonb_typeof(s->'packs') = 'array' then
    select coalesce(jsonb_agg(pack order by o), '[]') into p from (select pack, min(id) o from quatsch.cats group by pack) c where s->'packs' ? pack;
    if jsonb_array_length(p) > 0 then r.settings := r.settings || jsonb_build_object('packs', p); end if;
  end if;
  if jsonb_typeof(s->'own') = 'array' then
    select coalesce(jsonb_agg(c), '[]') into r.own from (select distinct quatsch.clean(x, 60) c from jsonb_array_elements_text(s->'own') with ordinality t(x, n) where n <= 30) y where c <> '';
  end if;
  return r;
end $$;

create function quatsch.enter(r quatsch.rooms, p text, ms int) returns quatsch.rooms language plpgsql set search_path = '' as $$
begin r.phase := p; r.duration := ms; r.since := clock_timestamp(); r.v := r.v + 1; return r; end $$;

-- Wer sucht als Nächstes aus? Reihum nach Beitritt, Abwesende werden übersprungen.
create function quatsch.turn(r quatsch.rooms) returns quatsch.rooms language plpgsql set search_path = '' as $$
declare j timestamptz;
begin
  select joined_at into j from quatsch.players where pin = r.pin and id = r.chooser;
  select id into r.chooser from quatsch.players where pin = r.pin
    order by seen_at > clock_timestamp() - interval '25 seconds' desc, (joined_at, id) > (coalesce(j, '-infinity'), coalesce(r.chooser, '')) desc, joined_at, id limit 1;
  return r;
end $$;

create function quatsch.next_round(r quatsch.rooms) returns quatsch.rooms language plpgsql set search_path = '' as $$
declare l text; c text[];
begin
  if not exists (select from quatsch.players where pin = r.pin and id = r.chooser and seen_at > clock_timestamp() - interval '25 seconds') then r := quatsch.turn(r); end if;
  -- Ohne C, J, Q, X und Y: Damit fällt kaum jemandem etwas ein.
  select x into l from unnest(string_to_array('A,B,D,E,F,G,H,I,K,L,M,N,O,P,R,S,T,U,V,W,Z', ',')) x where position(x in r.letters) = 0 order by random() limit 1;
  -- Vier zur Auswahl: gespielte zuletzt, schon gezeigte davor, eigene bevorzugt.
  select array_agg(name order by random()) into c from (
    select name from (
      select x name, 0 o from jsonb_array_elements_text(r.own) x
      union all select k.name, 1 from quatsch.cats k where r.settings->'packs' ? k.pack and not r.own ? k.name
    ) a order by name = any (r.seen), name = any (r.offered), o, random() limit 4) b;
  r.offered := r.offered || c; r.deck := r.deck || jsonb_build_array(to_jsonb(c));
  r.letters := r.letters || coalesce(l, 'S'); r.round := r.round + 1; r.item := 0; r.entries := '[]'; r.stopper := null;
  update quatsch.players set answers = '[]', done = false, vote = null, prev = score where pin = r.pin;
  return quatsch.enter(r, 'intro', 5200);
end $$;

create function quatsch.choose(r quatsch.rooms, i int) returns quatsch.rooms language plpgsql set search_path = '' as $$
declare c text := r.deck->(r.round - 1)->>i;
begin
  r.deck := jsonb_set(r.deck, array[(r.round - 1)::text], jsonb_build_array(c)); r.seen := r.seen || c;
  return quatsch.enter(r, 'write', (r.settings->>'seconds')::int * 1000);
end $$;

-- Nächste Kategorie zur Abstimmung: gleiche Antworten zusammenlegen und mischen.
create function quatsch.next_item(r quatsch.rooms) returns quatsch.rooms language plpgsql set search_path = '' as $$
declare n int;
begin
  if r.item >= jsonb_array_length(r.deck->(r.round - 1)) then
    if r.round >= (r.settings->>'rounds')::int then return quatsch.enter(r, 'final', 0); end if;
    return quatsch.enter(quatsch.turn(r), 'board', 0);
  end if;
  r.item := r.item + 1;
  update quatsch.players set vote = null where pin = r.pin;
  select coalesce(jsonb_agg(jsonb_build_object('k', k, 'text', text, 'who', who, 'n', jsonb_array_length(who), 'fits', fits) order by k), '[]') into r.entries from (
    select row_number() over (order by random()) - 1 k, (array_agg(a order by joined_at))[1] text, jsonb_agg(id order by joined_at) who, bool_or(left(key, 1) = lower(right(r.letters, 1))) fits
    from (select p.id, p.joined_at, p.answers->>(r.item - 1) a, coalesce(nullif(quatsch.norm(p.answers->>(r.item - 1)), ''), p.id) key from quatsch.players p where p.pin = r.pin) x
    where a <> '' group by key) y;
  n := jsonb_array_length(r.entries);
  return quatsch.enter(r, case when n = 0 then 'result' else 'vote' end, case when n = 0 then 3500 else least(50000, 14000 + 3000 * n) end);
end $$;

-- 10 für eine eigene Idee, 5 für eine doppelte, 20 für die einzige gültige. Jeder Stern bringt 5 dazu. Was nicht zählt, bringt 0, auch mit Sternen.
-- Jede Person hat ein Kreuz und einen Stern. Raus ist eine Antwort ab einem Drittel Kreuze, mindestens zwei. Zu zweit reicht eins.
create function quatsch.tally(r quatsch.rooms) returns quatsch.rooms language plpgsql set search_path = '' as $$
begin
  with e as (
    select x, (x->>'k')::int k, x->'who' who, (x->>'fits')::boolean fits from jsonb_array_elements(r.entries) x
  ), v as (
    select e.*, (select count(*) from quatsch.players p where p.pin = r.pin and p.vote is not null and not who ? p.id) voters,
      (select count(*) from quatsch.players p where p.pin = r.pin and not who ? p.id and p.vote->'no' = to_jsonb(k)) no,
      (select count(*) from quatsch.players p where p.pin = r.pin and not who ? p.id and p.vote->'star' = to_jsonb(k)) stars from e
  ), s as (
    select v.*, case when not fits then 'letter' when no > 0 and no >= least(voters, greatest(2, ceil(voters / 3.0))) then 'out' when jsonb_array_length(who) > 1 then 'dup' else 'ok' end st from v
  ), w as (
    select x, k, who, no, case when st in ('out', 'letter') then 0 else stars end stars, case when st = 'ok' and (select count(*) from quatsch.players p where p.pin = r.pin) > 2 and count(*) filter (where st in ('ok', 'dup')) over () = 1 then 'solo' else st end st2 from s
  )
  select coalesce(jsonb_agg(x || jsonb_build_object('state', st2, 'no', no, 'stars', stars,
    'pts', case st2 when 'solo' then 20 when 'ok' then 10 when 'dup' then 5 else 0 end + 5 * stars) order by k), '[]') into r.entries from w;
  update quatsch.players p set score = p.score + (e->>'pts')::int from jsonb_array_elements(r.entries) e where p.pin = r.pin and e->'who' ? p.id;
  r.best := r.best || (select coalesce(jsonb_agg(jsonb_build_object('text', e->'text', 'stars', e->'stars', 'who', e->'who', 'cat', r.deck->(r.round - 1)->(r.item - 1), 'letter', right(r.letters, 1))), '[]')
    from jsonb_array_elements(r.entries) e where (e->>'stars')::int > 0);
  return quatsch.enter(r, 'result', least(14000, 5000 + 900 * jsonb_array_length(r.entries)));
end $$;

-- Abgelaufene Uhren weiterstellen. Das löst jeder Aufruf aus, es braucht keinen Dauerprozess.
create function quatsch.settle(r quatsch.rooms) returns quatsch.rooms language plpgsql set search_path = '' as $$
declare over boolean := r.duration > 0 and clock_timestamp() >= r.since + (r.duration + case when r.phase in ('pick', 'write', 'last', 'vote') then 900 else 0 end) * interval '1 ms';
begin
  if r.phase = 'intro' and over then return quatsch.enter(r, 'pick', 15000); end if;
  -- Wer zu lange überlegt, bekommt eine zufällige Kategorie.
  if r.phase = 'pick' and over then return quatsch.choose(r, floor(random() * jsonb_array_length(r.deck->(r.round - 1)))::int); end if;
  if r.phase in ('write', 'last') and (over or (exists (select from quatsch.players p where p.pin = r.pin and p.done)
    and not exists (select from quatsch.players p where p.pin = r.pin and not p.done and p.seen_at > clock_timestamp() - interval '25 seconds'))) then return quatsch.next_item(r); end if;
  -- Wer nur die eigene Antwort sieht, muss nicht abstimmen.
  if r.phase = 'vote' and (over or not exists (select from quatsch.players p where p.pin = r.pin and p.vote is null and p.seen_at > clock_timestamp() - interval '25 seconds'
    and exists (select from jsonb_array_elements(r.entries) e where not e->'who' ? p.id))) then return quatsch.tally(r); end if;
  if r.phase = 'result' and over then return quatsch.next_item(r); end if;
  return r;
end $$;

create function quatsch.err(code text, txt text) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_array(jsonb_build_object('t', 'error', 'code', code, 'text', txt)) $$;

-- Ein Aufruf = eine Nachricht {t, pin, token, ...}. Antwort = Liste von Nachrichten.
create function public.quatsch(m jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r quatsch.rooms; p quatsch.players; t text; tok text; host boolean; v0 bigint; res jsonb := '[]'; st jsonb; nm text; key uuid; a jsonb; n int;
begin
  if jsonb_typeof(m) is distinct from 'object' or pg_column_size(m) > 20000 then return quatsch.err('bad', ''); end if;
  t := m->>'t'; tok := coalesce(m->>'token', '');

  if t = 'create' then
    delete from quatsch.rooms where touched_at < now() - interval '12 hours';
    if (select count(*) from quatsch.rooms where created_at > now() - interval '1 hour') >= 200 then return quatsch.err('busy', 'Gerade starten sehr viele Spiele. Versuch es in ein paar Minuten noch mal.'); end if;
    loop
      insert into quatsch.rooms (pin) values ((100000 + floor(random() * 900000))::int::text) on conflict do nothing returning * into r;
      exit when found;
    end loop;
    r := quatsch.apply_settings(r, coalesce(m->'settings', '{}'));
    update quatsch.rooms set settings = r.settings, own = r.own where pin = r.pin;
    return jsonb_build_array(jsonb_build_object('t', 'created', 'pin', r.pin, 'token', r.token, 'packs', (select jsonb_agg(pack order by o) from (select pack, min(id) o from quatsch.cats group by pack) c)), quatsch.snapshot(r));
  end if;

  select * into r from quatsch.rooms where pin = m->>'pin' for update;
  if not found then
    if t = 'join' then return quatsch.err('pin', 'Diese PIN gibt es nicht. Schau noch mal auf den großen Bildschirm.'); end if;
    return '[{"t":"gone"}]';
  end if;
  v0 := r.v; host := r.token::text = tok;

  if t = 'resumeHost' then
    if not host then return '[{"t":"gone"}]'; end if;
    res := jsonb_build_array(jsonb_build_object('t', 'created', 'pin', r.pin, 'token', r.token, 'packs', (select jsonb_agg(pack order by o) from (select pack, min(id) o from quatsch.cats group by pack) c)));
  end if;

  if not host then
    select * into p from quatsch.players x where x.pin = r.pin and x.token::text = tok;
    if p.id is null then
      if t <> 'join' then return '[{"t":"kicked"}]'; end if;
      if m->>'resume' is not null then return quatsch.err('gone', ''); end if;
      nm := quatsch.clean(m->>'name', 14);
      if nm = '' then return quatsch.err('name', 'Gib noch deinen Namen ein.'); end if;
      -- Das Handy bringt seinen Schlüssel mit. Geht die Antwort verloren, erkennt der zweite Versuch die Person wieder.
      key := case when tok ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then tok::uuid else gen_random_uuid() end;
      select * into p from quatsch.players x where x.pin = r.pin and lower(x.name) = lower(nm);
      if found then
        if p.seen_at > clock_timestamp() - interval '12 seconds' then return quatsch.err('name', '„' || nm || '“ spielt schon mit. Nimm einen anderen Namen.'); end if;
        update quatsch.players set token = key, av = quatsch.avatar(m->'av'), seen_at = clock_timestamp() where id = p.id returning * into p;
      else
        if (select count(*) from quatsch.players x where x.pin = r.pin) >= 16 then return quatsch.err('pin', 'Die Runde ist voll. Es passen 16 Leute rein.'); end if;
        insert into quatsch.players (pin, name, av, token, joined_at) values (r.pin, nm, quatsch.avatar(m->'av'), key,
          (select greatest(clock_timestamp(), max(x.joined_at) + interval '1 microsecond') from quatsch.players x where x.pin = r.pin)) returning * into p;
      end if;
      r.v := r.v + 1;
    else
      if p.seen_at < clock_timestamp() - interval '20 seconds' then r.v := r.v + 1; end if;
      update quatsch.players set seen_at = clock_timestamp() where id = p.id;
    end if;
    if t = 'join' then res := jsonb_build_array(jsonb_build_object('t', 'joined', 'pin', r.pin, 'token', p.token, 'id', p.id)); end if;
  end if;

  if t in ('draft', 'done') and not host and r.phase in ('write', 'last') and m->>'round' = r.round::text and jsonb_typeof(m->'answers') = 'array' then
    n := jsonb_array_length(r.deck->(r.round - 1));
    select jsonb_agg(quatsch.clean(m->'answers'->>i, 40) order by i) into a from generate_series(0, n - 1) i;
    if quatsch.filled(a) <> quatsch.filled(p.answers) or t = 'done' or p.done then r.v := r.v + 1; end if;
    update quatsch.players set answers = a, done = (t = 'done') where id = p.id returning * into p;
    -- Wer zuerst alles ausgefüllt hat, stoppt die Runde. Die anderen haben noch 15 Sekunden.
    if t = 'done' and r.phase = 'write' and quatsch.filled(a) = n and (r.duration - extract(epoch from clock_timestamp() - r.since) * 1000) > 15000 then
      r.stopper := p.id; r := quatsch.enter(r, 'last', 15000);
    end if;
  elsif t = 'pick' and not host and r.phase = 'pick' and p.id = r.chooser and m->>'round' = r.round::text and m->>'i' ~ '^[0-3]$' and r.deck->(r.round - 1)->>(m->>'i')::int is not null then
    r := quatsch.choose(r, (m->>'i')::int);
  elsif t = 'go' and not host and r.phase = 'board' and p.id = r.chooser and m->>'round' = r.round::text then
    r := quatsch.next_round(r);
  elsif t = 'vote' and not host and r.phase = 'vote' and p.vote is null and m->>'round' = r.round::text and m->>'item' = r.item::text then
    update quatsch.players set vote = jsonb_build_object('no', case jsonb_typeof(m->'no') when 'number' then m->'no' when 'array' then m->'no'->0 end, 'star', case when jsonb_typeof(m->'star') = 'number' then m->'star' end) where id = p.id;
    r.v := r.v + 1;
  elsif t = 'avatar' and not host then
    update quatsch.players set av = quatsch.avatar(m->'av') where id = p.id; r.v := r.v + 1;
  elsif t = 'leave' and not host then
    delete from quatsch.players where id = p.id; r.v := r.v + 1;
  elsif t = 'settings' and host and r.phase = 'lobby' then
    r := quatsch.apply_settings(r, coalesce(m->'settings', '{}')); r.v := r.v + 1;
  elsif t = 'kick' and host and r.phase = 'lobby' then
    delete from quatsch.players x where x.pin = r.pin and x.id = m->>'id'; r.v := r.v + 1;
  end if;

  r := quatsch.settle(r);

  -- "from", "round" und "item" fangen Doppelklicks und veraltete Klicks ab.
  if t = 'next' and host and m->>'from' = r.phase and m->>'round' = r.round::text and m->>'item' = r.item::text and (r.phase = 'lobby' or r.since < clock_timestamp() - interval '400 ms') then
    if r.phase = 'lobby' and (select count(*) from quatsch.players x where x.pin = r.pin) >= 2 then
      update quatsch.players set score = 0, prev = 0 where pin = r.pin;
      r.round := 0; r.best := '[]'; r.deck := '[]'; r.offered := '{}'; if length(r.letters) + (r.settings->>'rounds')::int > 21 then r.letters := ''; end if;
      r := quatsch.next_round(quatsch.turn(r));
    elsif r.phase = 'pick' then r := quatsch.choose(r, floor(random() * jsonb_array_length(r.deck->(r.round - 1)))::int);
    elsif r.phase in ('write', 'last') then r := quatsch.next_item(r);
    elsif r.phase = 'vote' then r := quatsch.tally(r);
    elsif r.phase = 'result' then r := quatsch.next_item(r);
    elsif r.phase = 'board' and m->>'end' = 'true' then r := quatsch.enter(r, 'final', 0);
    elsif r.phase = 'board' then r := quatsch.next_round(r);
    elsif r.phase = 'final' then
      update quatsch.players set score = 0, prev = 0, answers = '[]', done = false, vote = null where pin = r.pin;
      r.round := 0; r.item := 0; r.deck := '[]'; r.entries := '[]'; r := quatsch.enter(r, 'lobby', 0);
    end if;
  end if;

  st := quatsch.snapshot(r);
  if r.v <> v0 then
    update quatsch.rooms set phase = r.phase, round = r.round, item = r.item, v = r.v, since = r.since, duration = r.duration, settings = r.settings, own = r.own, seen = r.seen, offered = r.offered, chooser = r.chooser,
      letters = r.letters, deck = r.deck, entries = r.entries, best = r.best, stopper = r.stopper, touched_at = now() where pin = r.pin;
    perform realtime.send(st, 'state', 'quatsch:' || r.pin, true);
  elsif r.touched_at < now() - interval '10 minutes' then update quatsch.rooms set touched_at = now() where pin = r.pin;
  end if;
  if t = 'leave' then return '[]'; end if;
  if not host then
    select * into p from quatsch.players x where x.id = p.id;
    st := st || jsonb_build_object('me', p.id, 'answers', p.answers, 'done', p.done, 'voted', p.vote is not null,
      'mine', (select coalesce(jsonb_agg(e->'k'), '[]') from jsonb_array_elements(r.entries) e where e->'who' ? p.id));
  end if;
  return res || jsonb_build_array(st);
exception
  when unique_violation then return quatsch.err('name', 'Diesen Namen gibt es schon. Nimm einen anderen.');
  when invalid_text_representation or numeric_value_out_of_range or invalid_parameter_value then return quatsch.err('bad', '');
end $$;

-- Von außen darf man Spielstände nur mithören. Senden kann allein die Datenbank, sonst könnte jeder mit PIN falsche Stände verschicken.
create policy quatsch_mithoeren on realtime.messages for select to anon using (extension = 'broadcast' and realtime.topic() like 'quatsch:%');

revoke all on all functions in schema quatsch from public;
revoke all on function public.quatsch(jsonb) from public;
grant execute on function public.quatsch(jsonb) to anon, authenticated;
