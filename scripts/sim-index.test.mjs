import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planen, nutzbareSpalten, baumHoehe, insertKosten, INDIZES, ABFRAGEN} from '../src/lib/sim-index.mjs';

const N = 1_000_000;

test('ohne Index: kompletter Scan', () => {
  const p = planen('kunde', [], N);
  assert.equal(p.plan, 'SCAN bestellungen');
  assert.equal(p.zeilenGelesen, N);
  assert.equal(p.treffer, 20);
});

test('mit passendem Index: SEARCH, viel schneller', () => {
  const p = planen('kunde', ['kunde'], N);
  assert.match(p.plan, /SEARCH .* idx_kunde \(kunde_id=\?\)/);
  assert.ok(p.ms < planen('kunde', [], N).ms / 100);
});

test('wenig selektive Bedingung: Planer bleibt beim Scan', () => {
  assert.equal(planen('status', ['status'], N).plan, 'SCAN bestellungen');
});

test('Funktion auf der Spalte verhindert die Indexnutzung', () => {
  assert.equal(planen('funktion', ['datum'], N).plan, 'SCAN bestellungen');
  assert.equal(nutzbareSpalten(INDIZES.datum, ABFRAGEN.funktion), 0);
});

test('zusammengesetzter Index: Linkspräfix', () => {
  assert.equal(nutzbareSpalten(INDIZES.kundeDatum, ABFRAGEN.kombi), 2);
  assert.equal(nutzbareSpalten(INDIZES.kundeDatum, ABFRAGEN.nurDatumTag), 0);
  assert.equal(nutzbareSpalten(INDIZES.kundeDatum, ABFRAGEN.kunde), 1);
  const p = planen('kombi', ['kunde', 'kundeDatum'], N);
  assert.match(p.plan, /idx_kunde_datum \(kunde_id=\? AND datum>\?\)/);
  assert.equal(planen('nurDatumTag', ['kundeDatum'], N).plan, 'SCAN bestellungen');
});

test('Bereichsabfrage nutzt den Index, solange der Bereich klein ist', () => {
  assert.match(planen('tage', ['datum'], N).plan, /idx_datum/);
  // Ein ganzer Monat (2,7 % der Zeilen) ist schon zu viel: einzeln nachschlagen wäre teurer als durchlesen.
  assert.equal(planen('monat', ['datum'], N).plan, 'SCAN bestellungen');
});

test('Baumhöhe wächst logarithmisch, Indizes kosten beim Schreiben', () => {
  assert.equal(baumHoehe(1_000), 2);
  assert.equal(baumHoehe(1_000_000), 3);
  assert.equal(baumHoehe(10_000_000), 4);
  assert.ok(insertKosten(['kunde', 'datum', 'status'], N) > insertKosten([], N) * 5);
});
