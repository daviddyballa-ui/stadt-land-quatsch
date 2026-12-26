# Stadt, Land, Quatsch

Partyspiel für den großen Bildschirm, alle spielen mit dem Handy mit.

- Start: `node dev.js`, dann http://localhost:4180/host.html öffnen. Handys müssen im selben WLAN sein.
- Prüfen: `node --test`
- Erfundene Mitspieler: `node tools/mitspieler.mjs <PIN> <Anzahl>`
- Spiellogik: `supabase/01_schema.sql`, Kategorien: `supabase/02_kategorien.sql`
- Der lokale Server hält Spiele nur im Speicher, ein Neustart löscht sie.
