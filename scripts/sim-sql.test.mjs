import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spiele, bewertung, start, weiter, SZENARIEN, STUFEN} from '../src/lib/sim-sql.mjs';

test('Lost Update: unter RU/RC geht ein Verkauf verloren, unter RR/SER wird B abgebrochen', () => {
  for (const stufe of ['RU', 'RC']) {
    const z = spiele('lostUpdate', stufe);
    assert.equal(z.daten.bestand, 3);
    assert.equal(z.txs.B.status, 'committed');
    assert.equal(bewertung(z)[0], 'gefahr');
  }
  for (const stufe of ['RR', 'SER']) {
    const z = spiele('lostUpdate', stufe);
    assert.equal(z.daten.bestand, 3);
    assert.equal(z.txs.B.status, 'abgebrochen');
    assert.equal(bewertung(z)[0], 'ok');
  }
});

test('B wartet auf die Sperre von A und läuft nach dem COMMIT weiter', () => {
  let z = start('lostUpdate', 'RC');
  for (let i = 0; i < 4; i++) z = weiter(z);
  assert.equal(z.log.at(-1).art, 'warte');
  z = weiter(z); // A COMMIT
  assert.match(z.log.at(-1).sql, /Sperre frei/);
});

test('Atomares UPDATE: unter RC zählen beide Verkäufe', () => {
  const rc = spiele('atomar', 'RC');
  assert.equal(rc.daten.bestand, 2);
  assert.equal(bewertung(rc)[0], 'ok');
  const rr = spiele('atomar', 'RR');
  assert.equal(rr.daten.bestand, 3);
  assert.equal(rr.txs.B.status, 'abgebrochen');
});

test('Dirty Read nur unter Read Uncommitted', () => {
  assert.equal(bewertung(spiele('dirtyRead', 'RU'))[0], 'gefahr');
  for (const stufe of ['RC', 'RR', 'SER']) assert.equal(bewertung(spiele('dirtyRead', stufe))[0], 'ok');
  assert.equal(spiele('dirtyRead', 'RU').daten.preis, 10);
});

test('Non-repeatable Read unter RC, fester Schnappschuss ab RR', () => {
  assert.equal(bewertung(spiele('nonRepeatable', 'RC'))[0], 'warnung');
  const rr = spiele('nonRepeatable', 'RR');
  assert.equal(bewertung(rr)[0], 'ok');
  assert.equal(rr.daten.bestand, 2);
});

test('Write Skew: nur Serializable verhindert ihn', () => {
  for (const stufe of ['RU', 'RC', 'RR']) {
    const z = spiele('writeSkew', stufe);
    assert.equal(z.daten.arzt1 + z.daten.arzt2, 0, stufe);
  }
  const ser = spiele('writeSkew', 'SER');
  assert.equal(ser.daten.arzt1 + ser.daten.arzt2, 1);
  assert.equal(ser.txs.B.status, 'abgebrochen');
  assert.match(ser.log.at(-1).ausgabe, /serialize/);
});

test('jedes Szenario läuft auf jeder Stufe durch und liefert eine Bewertung', () => {
  for (const name of Object.keys(SZENARIEN)) {
    for (const [stufe] of STUFEN) {
      const z = spiele(name, stufe);
      assert.equal(z.log.length >= SZENARIEN[name].schritte.length, true);
      assert.ok(['ok', 'warnung', 'gefahr'].includes(bewertung(z)[0]));
    }
  }
});
