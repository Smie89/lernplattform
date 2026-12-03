import {test} from 'node:test';
import assert from 'node:assert/strict';
import {erzeugeHaus, messe, auswerten, grenzwertZs, erwartetRpe, STROMKREISE, FEHLER, moeglicheFehler} from '../src/lib/pruefsim.mjs';

const kreis = (fehler = null, id = 1) => ({...STROMKREISE.find((k) => k.id === id), fehler, rauschen: 0.5});

test('Haus ist reproduzierbar und hat 2 bis 3 verschiedene Fehler', () => {
  for (let seed = 1; seed < 200; seed++) {
    const a = erzeugeHaus(seed);
    assert.deepEqual(a, erzeugeHaus(seed));
    const fehler = a.kreise.map((k) => k.fehler).filter(Boolean);
    assert.ok(fehler.length >= 2 && fehler.length <= 3);
    assert.equal(new Set(fehler).size, fehler.length);
    for (const k of a.kreise) if (k.fehler) assert.ok(moeglicheFehler(k).includes(k.fehler));
  }
});

test('Grenzwert Zs nach 2/3-Regel: B16 1,92 Ω, C16 0,96 Ω', () => {
  assert.equal(grenzwertZs(kreis()).toFixed(2), '1.92');
  assert.equal(grenzwertZs(kreis(null, 6)).toFixed(2), '0.96');
});

test('fehlerfreier Kreis besteht alle Messungen', () => {
  for (const k of STROMKREISE) {
    const kr = {...k, fehler: null, rauschen: 0.9};
    assert.equal(messe(kr, 'iso').bewertung, 'ok');
    assert.equal(messe(kr, 'zs').bewertung, 'ok', k.name);
    assert.equal(messe(kr, 'rcd').bewertung, 'ok');
    const r = messe(kr, 'niederohm').werte.r;
    assert.ok(Math.abs(r - erwartetRpe(kr)) < 0.1);
  }
});

test('Schutzleiter unterbrochen: Niederohm offen, Messungen unter Spannung nicht möglich', () => {
  assert.equal(messe(kreis('pe-unterbrochen'), 'niederohm').werte.r, Infinity);
  assert.equal(messe(kreis('pe-unterbrochen'), 'zs').bewertung, 'gefahr');
  assert.equal(messe(kreis('pe-unterbrochen'), 'rcd').bewertung, 'gefahr');
});

test('hochohmiger PE und lose L-Klemme: beide Zs zu hoch, nur der PE fällt beim Niederohm auf', () => {
  assert.equal(messe(kreis('pe-hochohmig'), 'zs').bewertung, 'mangel');
  assert.equal(messe(kreis('l-klemme-lose'), 'zs').bewertung, 'mangel');
  assert.ok(messe(kreis('pe-hochohmig'), 'niederohm').werte.r > 3);
  assert.ok(messe(kreis('l-klemme-lose'), 'niederohm').werte.r < 0.2);
});

test('Isolationsfehler und N-PE-Schluss', () => {
  const iso = messe(kreis('iso-feuchte'), 'iso');
  assert.equal(iso.bewertung, 'mangel');
  assert.ok(iso.werte.lpe < 1);
  const npe = messe(kreis('n-pe-schluss'), 'iso');
  assert.ok(npe.werte.npe < 0.1 && npe.werte.lpe > 1);
  assert.equal(messe(kreis('n-pe-schluss'), 'rcd').werte.ausgeloest, false);
});

test('RCD-Fehler werden erkannt', () => {
  assert.ok(messe(kreis('rcd-traege'), 'rcd').werte.t > 300);
  assert.equal(messe(kreis('rcd-traege'), 'rcd').bewertung, 'mangel');
  assert.equal(messe(kreis('rcd-unempfindlich'), 'rcd').bewertung, 'mangel');
});

test('Polarität und Drehfeld', () => {
  assert.equal(messe(kreis('polaritaet'), 'polaritaet').werte.vertauscht, true);
  assert.equal(messe(kreis(null), 'polaritaet').werte.vertauscht, false);
  assert.equal(messe(kreis('drehfeld-links', 5), 'polaritaet').werte.rechts, false);
});

test('LS zu groß: 1,5 mm² bekommt B20', () => {
  for (let seed = 1; seed < 400; seed++) {
    const k = erzeugeHaus(seed).kreise.find((x) => x.fehler === 'ls-zu-gross');
    if (k) {
      assert.equal(k.in, k.a <= 1.5 ? 20 : 32);
      assert.equal(k.ls, 'B');
      assert.equal(messe(k, 'zs').bewertung, 'ok');
    }
  }
});

test('Auswertung: Punkte, fehlende Messungen und Reihenfolge', () => {
  const haus = {seed: 1, kreise: [kreis(null, 1), kreis('iso-feuchte', 2), kreis('pe-hochohmig', 3)]};
  const e = auswerten(haus, {1: 'io', 2: 'iso', 3: 'zs'}, [[1, 'zs'], [1, 'niederohm'], [2, 'niederohm'], [2, 'iso']]);
  assert.equal(e.punkte, 3);
  assert.equal(e.ergebnisse[0].reihenfolgeFalsch, true);
  assert.equal(e.ergebnisse[1].reihenfolgeFalsch, false);
  assert.deepEqual(e.ergebnisse[1].fehlend, ['zs', 'rcd', 'polaritaet']);
  const falsch = auswerten(haus, {1: 'pe', 2: 'io'});
  assert.equal(falsch.punkte, 0);
});

test('jeder Fehler hat Kategorien und Erklärung', () => {
  for (const [name, f] of Object.entries(FEHLER)) {
    assert.ok(f.kategorien.length > 0, name);
    assert.ok(f.text.length > 20, name);
  }
});
