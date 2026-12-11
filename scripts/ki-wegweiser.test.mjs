import {test} from 'node:test';
import assert from 'node:assert/strict';
import {empfehleMechanismus, rollenPassung, ROLLEN} from '../src/lib/ki-wegweiser.mjs';

test('einmaliger Wunsch braucht keine Erweiterung', () => {
  assert.equal(empfehleMechanismus({dauer: 'einmal', art: 'wissen'}).haupt, 'prompt');
});

test('Garantie verlangt einen Hook, auch wenn es um einen Ablauf geht', () => {
  assert.equal(empfehleMechanismus({dauer: 'immer', art: 'zwang'}).haupt, 'hook');
});

test('externes System bedeutet MCP – auch einmalig', () => {
  assert.equal(empfehleMechanismus({dauer: 'einmal', art: 'extern'}).haupt, 'mcp');
});

test('Ablauf → Skill, mit Team teilen → zusätzlich Plugin', () => {
  const e = empfehleMechanismus({dauer: 'immer', art: 'ablauf', teilen: true});
  assert.equal(e.haupt, 'skill');
  assert.deepEqual(e.zusatz, ['plugin']);
});

test('Projektwissen zum Teilen bleibt CLAUDE.md, ohne Plugin', () => {
  const e = empfehleMechanismus({dauer: 'immer', art: 'wissen', teilen: true});
  assert.equal(e.haupt, 'claudemd');
  assert.deepEqual(e.zusatz, []);
});

test('Interessen an Testen führen zur KI-Tester-Rolle', () => {
  const r = rollenPassung({testen: 3, programmieren: 2, daten: 1, betrieb: 1, recht: 0, sicherheit: 1, produkt: 1});
  assert.equal(r[0].key, 'tester');
});

test('Recht und Fachbereich führen zum KI-Beauftragten', () => {
  const r = rollenPassung({testen: 0, programmieren: 0, daten: 0, betrieb: 0, recht: 3, sicherheit: 0, produkt: 3});
  assert.equal(r[0].key, 'beauftragter');
});

test('Passung liegt zwischen 0 und 1, alle Rollen enthalten', () => {
  const alle3 = rollenPassung({testen: 3, programmieren: 3, daten: 3, betrieb: 3, recht: 3, sicherheit: 3, produkt: 3});
  assert.equal(alle3.length, Object.keys(ROLLEN).length);
  for (const x of alle3) assert.ok(x.passung > 0 && x.passung <= 1);
  for (const x of rollenPassung({})) assert.equal(x.passung, 0);
});
