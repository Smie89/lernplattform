import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stundensatz, angebot, handwerkerbonus} from '../src/lib/meister.mjs';

const nah = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test('Stundenverrechnungssatz nach Zuschlagsschema', () => {
  const s = stundensatz({lohn: 21, lohnzusatz: 0.75, gemeinkosten: 0.65, produktiv: 0.8, gewinn: 0.1});
  nah(s.lohnkosten, 36.75);
  nah(s.mitGemeinkosten, 60.6375);
  nah(s.selbstkosten, 75.797);
  nah(s.netto, 83.377);
  nah(s.brutto, 99.218);
});

test('Anteile ergeben zusammen den Nettosatz', () => {
  const s = stundensatz({lohn: 23, lohnzusatz: 0.8, gemeinkosten: 0.7, produktiv: 0.75, gewinn: 0.12});
  const summe = Object.values(s.anteile).reduce((a, b) => a + b, 0);
  nah(summe, s.netto);
});

test('weniger produktive Stunden machen jede verrechnete Stunde teurer', () => {
  const basis = {lohn: 21, lohnzusatz: 0.75, gemeinkosten: 0.65, gewinn: 0.1};
  assert.ok(stundensatz({...basis, produktiv: 0.7}).netto > stundensatz({...basis, produktiv: 0.85}).netto * 1.2);
});

test('Angebot und Handwerkerbonus', () => {
  const a = angebot({stunden: 12, satz: 80, materialEk: 850, materialzuschlag: 0.2});
  nah(a.lohnanteil, 960);
  nah(a.material, 1020);
  nah(a.netto, 1980);
  nah(a.brutto, 2356.2);
  nah(handwerkerbonus(960 * 1.19), 228.48);
  assert.equal(handwerkerbonus(10000), 1200);
});
