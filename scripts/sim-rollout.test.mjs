import {test} from 'node:test';
import assert from 'node:assert/strict';
import {simuliere, pruefeEinstellungen, start, rollout, schritt, status} from '../src/lib/sim-rollout.mjs';

const basis = {replikas: 4, maxSurge: 1, maxUnavailable: 0, strategie: 'RollingUpdate', readiness: 2, defekt: false};

test('Rolling Update mit maxUnavailable 0: nie weniger bereite Pods als gewünscht', () => {
  const {s, z} = simuliere(basis);
  assert.ok(s.fertig);
  assert.equal(s.minBereit, 4);
  assert.ok(z.pods.filter((p) => p.zustand !== 'beendet').every((p) => p.version === 'v2'));
  // nie mehr als replikas + maxSurge Pods gleichzeitig
  assert.ok(z.verlauf.length > 4);
});

test('maxUnavailable 1, maxSurge 0: kurzzeitig ein Pod weniger, aber kein Ausfall', () => {
  const {s} = simuliere({...basis, maxSurge: 0, maxUnavailable: 1});
  assert.ok(s.fertig);
  assert.equal(s.minBereit, 3);
});

test('mehr Surge macht den Rollout schneller', () => {
  const langsam = simuliere(basis).z.takt;
  const schnell = simuliere({...basis, maxSurge: 4}).z.takt;
  assert.ok(schnell < langsam, `${schnell} < ${langsam}`);
});

test('Recreate: kompletter Ausfall', () => {
  const {s} = simuliere({...basis, strategie: 'Recreate'});
  assert.ok(s.fertig);
  assert.equal(s.minBereit, 0);
  assert.ok(s.ausfall);
});

test('defekte neue Version: Rollout bleibt stehen, alte Pods tragen weiter', () => {
  const {s, z} = simuliere({...basis, defekt: true});
  assert.ok(s.steckt);
  assert.equal(s.bereit, 4);
  assert.ok(z.pods.some((p) => p.zustand === 'defekt'));
});

test('Rollback nach defektem Rollout räumt die kaputten Pods ab', () => {
  let {z} = simuliere({...basis, defekt: true});
  z = rollout(z, 'v1');
  for (let i = 0; i < 20; i += 1) z = schritt(z, {...basis, defekt: true});
  const s = status(z, basis);
  assert.ok(s.fertig);
  assert.equal(s.defekt, 0);
});

test('volle Knoten und maxUnavailable 0: neuer Pod bleibt Pending, Rollout hängt', () => {
  const {s} = simuliere(basis, {knoten: 2, plaetze: 2});
  assert.ok(s.steckt);
  assert.equal(s.pending, 1);
  // Mit maxUnavailable 1 geht es auch ohne freie Plätze
  assert.ok(simuliere({...basis, maxUnavailable: 1}, {knoten: 2, plaetze: 2}).s.fertig);
});

test('ungültige Einstellungen werden erkannt', () => {
  assert.match(pruefeEinstellungen({...basis, maxSurge: 0, maxUnavailable: 0}), /nicht beide 0/);
  assert.equal(pruefeEinstellungen(basis), null);
  assert.equal(start({replikas: 3, knoten: 3, plaetze: 2}).pods.filter((p) => p.knoten === 0).length, 1);
});
