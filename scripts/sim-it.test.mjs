// Tests der IT-Simulationen – Sollwerte von Hand gerechnet.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  subnetz, imSelbenNetz, bitsZuOktal, bitsZuText, oktalZuBits, chmodSymbolisch, ueberdeckung, rabattMitSpur,
  IMPLEMENTIERUNGEN, grenzwerte, pruefeWerte, wahrscheinlichkeiten, topP, ziehe, simuliereLast, perzentil, fehlerbudget,
} from '../src/lib/sim-it.mjs';

const nahe = (ist, soll, toleranz = 0.01) =>
  assert.ok(Math.abs(ist - soll) <= toleranz, `erwartet ${soll}, erhalten ${ist}`);

test('Subnetz 192.168.10.37/26 wie im Lektionsbeispiel', () => {
  const s = subnetz('192.168.10.37', 26);
  assert.equal(s.netz, '192.168.10.0/26');
  assert.equal(s.maske, '255.255.255.192');
  assert.equal(s.broadcast, '192.168.10.63');
  assert.equal(s.erster, '192.168.10.1');
  assert.equal(s.letzter, '192.168.10.62');
  assert.equal(s.hosts, 62);
  assert.equal(s.privat, true);
  assert.equal(s.binaer.maske, '11111111.11111111.11111111.11000000');
});

test('Subnetz /16, /30, /32 und öffentliche Adresse', () => {
  assert.equal(subnetz('172.20.5.9', 16).hosts, 65534);
  assert.equal(subnetz('172.20.5.9', 16).netz, '172.20.0.0/16');
  assert.equal(subnetz('10.0.0.6', 30).broadcast, '10.0.0.7');
  assert.equal(subnetz('10.0.0.6', 30).hosts, 2);
  assert.equal(subnetz('8.8.8.8', 32).hosts, 1);
  assert.equal(subnetz('8.8.8.8', 24).privat, false);
  assert.equal(subnetz('172.32.0.1', 24).privat, false);
});

test('Gleiches Netz hängt vom Präfix ab', () => {
  assert.equal(imSelbenNetz('192.168.10.37', '192.168.10.70', 24), true);
  assert.equal(imSelbenNetz('192.168.10.37', '192.168.10.70', 26), false);
});

test('Ungültige Adresse wird abgelehnt', () => {
  assert.throws(() => subnetz('192.168.300.1', 24));
  assert.throws(() => subnetz('192.168.1', 24));
});

test('chmod: oktal ↔ Text', () => {
  assert.equal(bitsZuText(oktalZuBits('755')), 'rwxr-xr-x');
  assert.equal(bitsZuText(oktalZuBits('600')), 'rw-------');
  assert.equal(bitsZuOktal(oktalZuBits('640')), '640');
  assert.throws(() => oktalZuBits('8'));
});

test('chmod symbolisch: +x, go-w, u=rw, mehrere Teile', () => {
  assert.equal(bitsZuOktal(chmodSymbolisch(oktalZuBits('644'), '+x')), '755');
  assert.equal(bitsZuOktal(chmodSymbolisch(oktalZuBits('777'), 'go-w')), '755');
  assert.equal(bitsZuOktal(chmodSymbolisch(oktalZuBits('755'), 'u=rw')), '655');
  assert.equal(bitsZuOktal(chmodSymbolisch(oktalZuBits('600'), 'u+x,g+r')), '740');
  assert.throws(() => chmodSymbolisch(oktalZuBits('600'), 'x+u'));
});

test('Rabattrechner: 200 € Stammkunde → 15 % gedeckelt auf 12 % → 176 €', () => {
  const r = rabattMitSpur(200, true);
  assert.equal(r.ergebnis, 176);
  assert.ok(r.zweige.has('7w'));
});

test('Überdeckung: ein Test (200, Stammkunde) = 100 % Anweisungen, 50 % Zweige', () => {
  const u = ueberdeckung([{summe: 200, stammkunde: true}]);
  assert.equal(u.anweisung, 100);
  assert.equal(u.zweig, 50);
});

test('Überdeckung: (200, ja) + (50, nein) = 100 % Zweige', () => {
  const u = ueberdeckung([{summe: 200, stammkunde: true}, {summe: 50, stammkunde: false}]);
  assert.equal(u.zweig, 100);
});

test('Überdeckung: (50, nein) allein = 5 von 8 Anweisungen = 63 %, 3 von 6 Zweigen', () => {
  const u = ueberdeckung([{summe: 50, stammkunde: false}]);
  assert.equal(u.anweisung, 63);
  assert.equal(u.zweig, 50);
});

test('Grenzwerte 1–99: 2-Wert 0,1,99,100 und 3-Wert mit Nachbarn', () => {
  assert.deepEqual(grenzwerte(1, 99).zweiWert, [0, 1, 99, 100]);
  assert.deepEqual(grenzwerte(1, 99).dreiWert, [0, 1, 2, 98, 99, 100]);
});

test('Jede fehlerhafte Implementierung fällt mit den 2-Wert-Grenzwerten auf, die richtige nicht', () => {
  for (const impl of IMPLEMENTIERUNGEN) {
    const gefunden = pruefeWerte(impl, grenzwerte(1, 99).zweiWert).some((e) => e.gefunden);
    assert.equal(gefunden, impl.fehler, impl.code);
  }
});

test('Ein Wert aus der Mitte (50) findet keinen der Grenzfehler', () => {
  const grenzFehler = IMPLEMENTIERUNGEN.slice(1, 5);
  for (const impl of grenzFehler) assert.equal(pruefeWerte(impl, [50])[0].gefunden, false);
});

test('Softmax: T = 1 mit Logits [2, 1, 0] = 0,665 / 0,245 / 0,090', () => {
  const p = wahrscheinlichkeiten([2, 1, 0], 1);
  nahe(p[0], 0.665, 0.001);
  nahe(p[1], 0.245, 0.001);
  nahe(p[2], 0.09, 0.001);
});

test('Temperatur: 0 → greedy, hoch → fast gleichverteilt', () => {
  assert.deepEqual(wahrscheinlichkeiten([2, 1, 0], 0), [1, 0, 0]);
  const p = wahrscheinlichkeiten([2, 1, 0], 100);
  nahe(p[0], 1 / 3, 0.01);
});

test('Top-p 0,8 bei [0,665; 0,245; 0,090] behält die ersten zwei, neu normiert', () => {
  const p = topP([0.665, 0.245, 0.09], 0.8);
  nahe(p[0], 0.665 / 0.91, 0.001);
  assert.equal(p[2], 0);
});

test('Ziehen folgt den kumulierten Wahrscheinlichkeiten', () => {
  assert.equal(ziehe([0.5, 0.3, 0.2], 0.1), 0);
  assert.equal(ziehe([0.5, 0.3, 0.2], 0.6), 1);
  assert.equal(ziehe([0.5, 0.3, 0.2], 0.95), 2);
});

test('Perzentile der Lektion: p50 und p90 der zehn Antwortzeiten (Nearest-Rank)', () => {
  const w = [80, 85, 90, 90, 95, 100, 105, 110, 120, 2400];
  assert.equal(perzentil(w, 90), 120);
  assert.equal(perzentil(w, 100), 2400);
});

test('Warteschlange M/M/1: mittlere Antwortzeit ≈ S / (1 − ρ) = 100 / 0,5 = 200 ms', () => {
  const r = simuliereLast({rate: 5, bedienzeit: 100, worker: 1, anzahl: 40000, seed: 7});
  nahe(r.auslastung, 0.5, 1e-9);
  nahe(r.mittel, 200, 15);
  // Antwortzeit exponentialverteilt: p95 = 200 · ln 20 ≈ 599 ms
  nahe(r.p95, 599, 45);
});

test('Mehr Last → längere Antwortzeiten, mehr Worker → kürzere', () => {
  const wenig = simuliereLast({rate: 4, bedienzeit: 100, worker: 1, seed: 3});
  const viel = simuliereLast({rate: 9, bedienzeit: 100, worker: 1, seed: 3});
  const zwei = simuliereLast({rate: 9, bedienzeit: 100, worker: 2, seed: 3});
  assert.ok(viel.p95 > 2 * wenig.p95);
  assert.ok(zwei.p95 < viel.p95 / 2);
});

test('Fehlerbudget: 99,5 % über 30 Tage = 216 min; 1 % Fehler = Burn-Rate 2 → leer nach 15 Tagen', () => {
  const b = fehlerbudget({slo: 99.5, zeitraum: 30, anfragenProTag: 100000, fehlerrate: 1});
  nahe(b.budgetMinuten, 216, 1e-9);
  nahe(b.budgetAnfragen, 15000, 1e-6);
  nahe(b.burnRate, 2, 1e-9);
  nahe(b.tageBisLeer, 15, 1e-9);
});

test('Fehlerbudget: halb verbraucht, Burn-Rate 1 → noch 15 Tage', () => {
  const b = fehlerbudget({slo: 99.9, zeitraum: 30, anfragenProTag: 1000, fehlerrate: 0.1, verbraucht: 50});
  nahe(b.burnRate, 1, 1e-9);
  nahe(b.tageBisLeer, 15, 1e-9);
});
