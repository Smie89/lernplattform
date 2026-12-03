import {test} from 'node:test';
import assert from 'node:assert/strict';
import {flakySim, versuch, pyramide, pruefeLocators, seitenHtml, AENDERUNGEN, LOCATORS} from '../src/lib/sim-testautomation.mjs';

test('Sleep: grün nur, wenn die Antwort vor Ablauf der Wartezeit da ist; dauert immer die volle Zeit', () => {
  assert.deepEqual(versuch(400, {strategie: 'sleep', sleepMs: 1000}), {gruen: true, dauer: 1000});
  assert.equal(versuch(1200, {strategie: 'sleep', sleepMs: 1000}).gruen, false);
});

test('Explizites Warten endet beim nächsten Prüfzeitpunkt, Auto-Waiting fast sofort', () => {
  assert.equal(versuch(300, {strategie: 'poll', timeoutMs: 5000}).dauer, 500);
  assert.equal(versuch(300, {strategie: 'auto', timeoutMs: 5000}).dauer, 320);
  assert.equal(versuch(6000, {strategie: 'auto', timeoutMs: 5000}).gruen, false);
});

test('Sleep, der am Laptop reicht, wird in der CI flaky', () => {
  const laptop = flakySim({strategie: 'sleep', sleepMs: 1000, umgebung: 'laptop'});
  const ci = flakySim({strategie: 'sleep', sleepMs: 1000, umgebung: 'ci'});
  assert.ok(laptop.quote > 0.97, `Laptop ${laptop.quote}`);
  assert.ok(ci.quote < 0.8, `CI ${ci.quote}`);
});

test('Auto-Waiting ist stabiler und schneller als ein langer Sleep', () => {
  const sleep = flakySim({strategie: 'sleep', sleepMs: 3000, umgebung: 'ci'});
  const auto = flakySim({strategie: 'auto', timeoutMs: 10000, umgebung: 'ci'});
  assert.ok(auto.quote >= sleep.quote);
  assert.ok(auto.mittel < sleep.mittel / 2);
});

test('Retries machen Rot seltener, verstecken das Problem aber als „flaky“', () => {
  const ohne = flakySim({strategie: 'sleep', sleepMs: 1000, umgebung: 'ci'});
  const mit = flakySim({strategie: 'sleep', sleepMs: 1000, umgebung: 'ci', retries: 2});
  assert.ok(mit.rot < ohne.rot);
  assert.ok(mit.flaky > 0);
  assert.ok(mit.mittel > ohne.mittel);
});

test('Pyramide gegen Eistüte: schneller, weniger Fehlalarme, schnellere Diagnose', () => {
  const p = pyramide({unit: 500, api: 80, e2e: 10});
  const e = pyramide({unit: 30, api: 20, e2e: 150});
  assert.equal(p.form, 'Pyramide');
  assert.equal(e.form, 'Eistüte');
  assert.ok(p.laufzeit < e.laufzeit / 5);
  assert.ok(p.fehlalarm < e.fehlalarm);
  assert.ok(p.diagnose < e.diagnose);
  assert.ok(p.fehlerGefunden > 0.8);
});

test('ohne E2E-Tests bleiben Oberflächenfehler unentdeckt', () => {
  const nurUnit = pyramide({unit: 1000, api: 0, e2e: 0});
  assert.ok(nurUnit.fehlerGefunden <= 0.6 + 1e-9);
  assert.equal(pyramide({unit: 0, api: 0, e2e: 0}).form, 'leer');
});

test('Locators: nur data-testid übersteht alle Änderungen', () => {
  const alle = Object.keys(AENDERUNGEN);
  const r = pruefeLocators(alle);
  assert.deepEqual(r.filter((x) => x.haelt).map((x) => x.id), ['testid']);
  assert.ok(pruefeLocators([]).every((x) => x.haelt));
  assert.equal(pruefeLocators(['text']).find((x) => x.id === 'rolle').haelt, false);
  assert.equal(pruefeLocators(['layout']).find((x) => x.id === 'rolle').haelt, true);
  assert.equal(LOCATORS.length, 6);
});

test('Seiten-HTML zeigt die Änderungen', () => {
  assert.match(seitenHtml([]), /btn-4711.*Anmelden/);
  assert.match(seitenHtml(['englisch', 'build']), /btn-9c2e.*Sign in/);
  assert.match(seitenHtml(['zweiter']), /Registrieren/);
});
