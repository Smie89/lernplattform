import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fuehreAus, anmelden, tokens, signiere, pruefe, base64urlText, knackzeit, jahreText, demoHash} from '../src/lib/sim-security.mjs';

test('Mini-SQL: WHERE, AND/OR, Kommentare, UNION', () => {
  assert.deepEqual(fuehreAus("SELECT name FROM benutzer WHERE rolle = 'kunde'"), [['ada'], ['ben']]);
  assert.equal(fuehreAus("SELECT name FROM benutzer WHERE name = 'x' OR '1' = '1'").length, 3);
  assert.equal(fuehreAus("SELECT name FROM benutzer WHERE name = 'admin' -- AND 1 = 2").length, 1);
  assert.equal(fuehreAus('SELECT kunde, betrag FROM bestellung UNION SELECT name, rolle FROM benutzer').length, 5);
  assert.throws(() => fuehreAus('SELECT name FROM benutzer UNION SELECT name, rolle FROM benutzer'), /same number/);
  assert.throws(() => fuehreAus("SELECT name FROM benutzer WHERE name = 'O'Brien'"), /syntax error|unrecognized token/);
  assert.deepEqual(tokens("'it''s'"), [{art: 'text', wert: "it's"}]);
});

test('unsichere Anmeldung: normale Anmeldung klappt, falsches Passwort nicht', () => {
  assert.equal(anmelden('ada', 'Sommer2026', false).angemeldetAls[0], 'ada');
  assert.equal(anmelden('ada', 'falsch', false).angemeldetAls, null);
});

test("unsichere Anmeldung: admin' -- und ' OR '1'='1 umgehen das Passwort", () => {
  assert.deepEqual(anmelden("admin' --", 'egal', false).angemeldetAls, ['admin', 'admin']);
  assert.equal(anmelden("' OR '1'='1' --", 'egal', false).angemeldetAls[0], 'admin');
});

test('UNION liest Passwort-Hashes aus', () => {
  const r = anmelden("x' UNION SELECT name, passwort_hash FROM benutzer --", 'egal', false);
  assert.equal(r.zeilen.length, 3);
  assert.ok(r.zeilen.some((z) => z[1] === demoHash('Sommer2026')));
});

test("Apostroph im Namen führt unsicher zu einem Syntaxfehler, sicher nicht", () => {
  assert.match(anmelden("O'Brien", 'x', false).fehler, /syntax error|unrecognized token/);
  assert.equal(anmelden("O'Brien", 'x', true).fehler, null);
});

test('sichere Anmeldung: alle Angriffe scheitern, normale Anmeldung klappt', () => {
  for (const name of ["admin' --", "' OR '1'='1' --", "x' UNION SELECT name, passwort_hash FROM benutzer --"]) {
    assert.equal(anmelden(name, 'egal', true).angemeldetAls, null);
  }
  assert.equal(anmelden('ada', 'Sommer2026', true).angemeldetAls[0], 'ada');
});

const GEHEIM = 'k7#Qe9!vZ2@pL4$wR8^tY6&uI1*oP3(a';
const JETZT = 1_800_000_000;

test('JWT: gültiges Token wird angenommen, Inhalt ist nur kodiert', async () => {
  const t = await signiere({alg: 'HS256', typ: 'JWT'}, {sub: 'ada', rolle: 'kunde', exp: JETZT + 900}, GEHEIM);
  assert.equal(t.split('.').length, 3);
  assert.match(base64urlText(t.split('.')[1]), /"rolle":"kunde"/);
  assert.equal((await pruefe(t, {geheimnis: GEHEIM, streng: true, jetzt: JETZT})).status, 200);
});

test('JWT: veränderte Rolle mit alter Signatur wird abgelehnt', async () => {
  const t = await signiere({alg: 'HS256', typ: 'JWT'}, {sub: 'ada', rolle: 'kunde', exp: JETZT + 900}, GEHEIM);
  const [h, , s] = t.split('.');
  const falsch = `${h}.${Buffer.from(JSON.stringify({sub: 'ada', rolle: 'admin', exp: JETZT + 900})).toString('base64url')}.${s}`;
  const r = await pruefe(falsch, {geheimnis: GEHEIM, streng: true, jetzt: JETZT});
  assert.equal(r.status, 401);
  assert.equal(r.pruefungen.find((p) => p.name === 'Signatur').ok, false);
});

test('JWT: alg none nur bei falsch konfiguriertem Server erfolgreich', async () => {
  const t = await signiere({alg: 'none', typ: 'JWT'}, {sub: 'ada', rolle: 'admin', exp: JETZT + 900}, '');
  assert.equal((await pruefe(t, {geheimnis: GEHEIM, streng: false, jetzt: JETZT})).status, 200);
  assert.equal((await pruefe(t, {geheimnis: GEHEIM, streng: true, jetzt: JETZT})).status, 401);
});

test('JWT: abgelaufen und schwacher Schlüssel', async () => {
  const alt = await signiere({alg: 'HS256'}, {sub: 'ada', exp: JETZT - 10}, GEHEIM);
  assert.equal((await pruefe(alt, {geheimnis: GEHEIM, streng: true, jetzt: JETZT})).status, 401);
  assert.equal((await pruefe(alt, {geheimnis: GEHEIM, streng: false, jetzt: JETZT})).status, 200);
  const gefaelscht = await signiere({alg: 'HS256'}, {sub: 'x', rolle: 'admin', exp: JETZT + 60}, 'secret');
  assert.equal((await pruefe(gefaelscht, {geheimnis: 'secret', streng: true, jetzt: JETZT})).status, 200);
  assert.equal((await pruefe('abc', {geheimnis: GEHEIM, streng: true, jetzt: JETZT})).status, 401);
});

test('Passwort: Wortliste sofort, Muster schnell bei MD5, lang und zufällig sicher', () => {
  assert.equal(knackzeit('Sommer2026', 'argon2').art, 'liste');
  assert.ok(knackzeit('Sommer2026', 'argon2').sekunden < 1);
  const muster = knackzeit('Kaffee2024!', 'md5');
  assert.equal(muster.art, 'muster');
  assert.ok(muster.sekunden < 3600);
  assert.ok(knackzeit('Kaffee2024!', 'argon2').sekunden > muster.sekunden * 1e8);
  const lang = knackzeit('vT9#qLm2&xR7wP4z', 'md5');
  assert.equal(lang.art, 'zufall');
  assert.ok(lang.bits > 100);
  assert.equal(jahreText(lang.sekunden), 'länger als das Alter des Universums');
});
