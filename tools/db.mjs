// Dieselbe Spiellogik wie online, nur in einer Postgres-Datenbank im Arbeitsspeicher.
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
const sql = f => readFileSync(new URL(`../supabase/${f}`, import.meta.url), 'utf8');
export async function openDb() {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create schema realtime;
    create table realtime.log (payload jsonb, topic text, private boolean);
    create table realtime.messages (extension text); create function realtime.topic() returns text language sql as $$ select ''::text $$;
    create function realtime.send(payload jsonb, event text, topic text, private boolean) returns void language sql as $$ insert into realtime.log values ($1, $3, $4) $$;`);
  await db.exec(sql('01_schema.sql')); await db.exec(sql('02_kategorien.sql'));
  return { db, call: async m => (await db.query('select public.quatsch($1::jsonb) r', [JSON.stringify(m)])).rows[0].r };
}
