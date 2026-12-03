import {test} from 'node:test';
import assert from 'node:assert/strict';
import {start, commit, revert, kubectl, sync, takt, status, kopf} from '../src/lib/sim-gitops.mjs';

const laufe = (z, n, opt) => {
  for (let i = 0; i < n; i += 1) z = takt(z, opt);
  return z;
};

test('Ausgangszustand ist synchron und gesund', () => {
  const s = status(start());
  assert.equal(s.sync, 'Synced');
  assert.equal(s.health, 'Healthy');
});

test('neuer Commit wird beim nächsten Polling angewendet', () => {
  let z = commit(start(), {version: 'v2'}, 'Version 2');
  assert.equal(status(z).sync, 'OutOfSync');
  z = laufe(z, 2, {intervall: 3});
  assert.equal(z.cluster.version, 'v1', 'vor dem Polling noch alt');
  z = laufe(z, 1, {intervall: 3});
  assert.equal(z.cluster.version, 'v2');
  assert.equal(status(z).sync, 'Synced');
});

test('ohne Auto-Sync passiert nichts, manueller Sync wendet an', () => {
  let z = commit(start(), {replikas: 5}, 'skalieren');
  z = laufe(z, 6, {autoSync: false});
  assert.equal(z.cluster.replikas, 3);
  z = sync(z);
  assert.equal(z.cluster.replikas, 5);
});

test('Drift bleibt ohne Self-Heal bestehen, mit Self-Heal wird sie zurückgedreht', () => {
  let z = kubectl(start(), {replikas: 1}, 'kubectl scale --replicas=1');
  z = laufe(z, 6, {selfHeal: false});
  assert.equal(z.cluster.replikas, 1);
  assert.equal(status(z).sync, 'OutOfSync');
  z = takt(z, {selfHeal: true});
  assert.equal(z.cluster.replikas, 3);
});

test('gelöschte Ressource bleibt ohne Prune stehen', () => {
  let z = sync(commit(start(), {entferne: 'ConfigMap'}, 'ConfigMap weg'));
  assert.ok(z.cluster.ressourcen.includes('ConfigMap'));
  assert.equal(status(z).sync, 'OutOfSync');
  z = sync(z, {prune: true});
  assert.ok(!z.cluster.ressourcen.includes('ConfigMap'));
  assert.equal(status(z).sync, 'Synced');
});

test('ungültiges Manifest: Sync schlägt fehl, Cluster bleibt unverändert', () => {
  let z = commit(start(), {gueltig: false}, 'Tippfehler im YAML');
  z = laufe(z, 3, {});
  assert.equal(z.cluster.version, 'v1');
  assert.equal(z.fehlgeschlagen, 2);
  assert.match(z.ereignisse.at(-1)[1], /fehlgeschlagen/);
});

test('fehlerhafte Version macht den Cluster Degraded, Revert repariert', () => {
  let z = sync(commit(start(), {version: 'v3'}, 'Version 3'));
  assert.equal(status(z).health, 'Degraded');
  assert.equal(status(z).sync, 'Synced', 'synchron, aber krank');
  z = sync(revert(z));
  assert.equal(z.cluster.version, 'v1');
  assert.equal(kopf(z).nr, 3, 'Revert ist ein neuer Commit');
  assert.equal(status(z).health, 'Healthy');
});
