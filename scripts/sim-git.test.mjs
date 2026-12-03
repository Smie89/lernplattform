import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startZustand, commit, branch, wechsle, merge, rebase, unerreichbar, mergeBasis, log, vorfahren} from '../src/lib/sim-git.mjs';

const kette = (z, ...schritte) => schritte.reduce((acc, f) => f(acc).zustand, z);

test('Start: main mit zwei Commits', () => {
  const z = startZustand();
  assert.equal(z.head, 'main');
  assert.equal(log(z).length, 2);
  assert.match(log(z)[0], /Startseite$/);
});

test('Branch zeigt auf denselben Commit, neue Commits nur auf dem Branch', () => {
  let z = startZustand();
  const vorher = z.branches.main;
  z = kette(z, (s) => branch(s, 'feature'), (s) => commit(s, 'Login'));
  assert.equal(z.branches.main, vorher);
  assert.notEqual(z.branches.feature, vorher);
  assert.equal(z.commits[z.branches.feature].eltern[0], vorher);
});

test('doppelter oder ungültiger Branch-Name wird abgelehnt', () => {
  const z = startZustand();
  assert.throws(() => branch(z, 'main'), /already exists/);
  assert.throws(() => branch(z, 'mit leerzeichen'), /kein gültiger/);
});

test('Merge ohne eigene Commits auf main ist ein Fast-Forward', () => {
  let z = kette(startZustand(), (s) => branch(s, 'feature'), (s) => commit(s, 'Login'), (s) => wechsle(s, 'main'));
  const r = merge(z, 'feature');
  assert.equal(r.art, 'fast-forward');
  assert.equal(r.zustand.branches.main, z.branches.feature);
});

test('Merge nach paralleler Arbeit erzeugt einen Merge-Commit mit zwei Eltern', () => {
  const z = kette(startZustand(), (s) => branch(s, 'feature'), (s) => commit(s, 'Login'), (s) => wechsle(s, 'main'), (s) => commit(s, 'Hotfix'));
  const r = merge(z, 'feature');
  assert.equal(r.art, 'merge-commit');
  const m = r.zustand.commits[r.zustand.branches.main];
  assert.deepEqual(m.eltern, [z.branches.main, z.branches.feature]);
  assert.equal(merge(r.zustand, 'feature').art, 'nichts');
});

test('Rebase erzeugt neue Commits mit neuen IDs; die alten werden unerreichbar', () => {
  const z = kette(
    startZustand(),
    (s) => branch(s, 'feature'),
    (s) => commit(s, 'Login'),
    (s) => commit(s, 'Logout'),
    (s) => wechsle(s, 'main'),
    (s) => commit(s, 'Hotfix'),
    (s) => wechsle(s, 'feature'),
  );
  const alt = [...vorfahren(z, z.branches.feature)];
  const r = rebase(z, 'main');
  assert.equal(r.alt.length, 2);
  const neu = r.zustand;
  assert.ok(vorfahren(neu, neu.branches.feature).has(neu.branches.main));
  assert.ok(!alt.includes(neu.branches.feature));
  assert.deepEqual([...unerreichbar(neu)].sort(), [...r.alt].sort());
  // Nach dem Rebase ist der Merge in main ein Fast-Forward – lineare Historie.
  const m = merge(wechsle(neu, 'main').zustand, 'feature');
  assert.equal(m.art, 'fast-forward');
  assert.deepEqual(log(m.zustand).map((l) => l.slice(8)), ['Logout', 'Login', 'Hotfix', 'Startseite', 'Projekt anlegen']);
});

test('merge-base findet den Abzweigpunkt', () => {
  const z0 = startZustand();
  const z = kette(z0, (s) => branch(s, 'feature'), (s) => commit(s, 'A'), (s) => wechsle(s, 'main'), (s) => commit(s, 'B'));
  assert.equal(mergeBasis(z, z.branches.main, z.branches.feature), z0.branches.main);
});
