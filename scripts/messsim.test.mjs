// Tests der Messsimulation – Sollwerte von Hand gerechnet.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {simuliere, loese, formatiere} from '../src/lib/messsim.mjs';

const nahe = (ist, soll, toleranz = 0.01) =>
  assert.ok(Math.abs(ist - soll) <= toleranz, `erwartet ${soll}, erhalten ${ist}`);

const basis = {u: 12, r1: 100, r2: 200, quelleEin: true};

test('Knotenpotentiale: Spannungsteiler 12 V an 100 Ω + 200 Ω → 8 V in der Mitte', () => {
  const v = loese(['q', 'b', 'm'], [{a: 'q', b: 'b', r: 100}, {a: 'b', b: 'm', r: 200}], {q: 12});
  nahe(v.b, 8, 1e-9);
});

test('Reihe: Spannung an R1 = 12 V · 100 / 300 = 4,000 V', () => {
  const r = simuliere({...basis, schaltung: 'reihe', messort: 'r1', modus: 'V', buchse: 'VΩ'});
  assert.equal(r.anzeige, '4,000');
  assert.equal(r.zustand, 'ok');
});

test('Reihe: Strom in der Leitung = 12 V / 300,1 Ω = 39,99 mA (0,1 Ω Shunt im Messgerät)', () => {
  const r = simuliere({...basis, schaltung: 'reihe', messort: 'leitung', modus: 'A', buchse: 'A'});
  assert.equal(r.anzeige, '39,99');
  assert.equal(r.einheit, 'mA');
  assert.equal(r.zustand, 'ok');
});

test('Reihe: Spannungsmesser in Reihe zeigt fast die Quellenspannung, Strom bricht zusammen', () => {
  const r = simuliere({...basis, schaltung: 'reihe', messort: 'leitung', modus: 'V', buchse: 'VΩ'});
  assert.equal(r.anzeige, '12,00');
  assert.equal(r.zustand, 'warnung');
  assert.ok(Math.abs(r.werte.i1) < 2e-6);
});

test('Reihe: Widerstand an R1 spannungsfrei = 100 Ω (R2 hängt offen)', () => {
  const r = simuliere({...basis, quelleEin: false, schaltung: 'reihe', messort: 'r1', modus: 'Ω', buchse: 'VΩ'});
  assert.equal(r.anzeige, '100,0');
  assert.equal(r.einheit, 'Ω');
  assert.equal(r.zustand, 'ok');
});

test('Reihe: Widerstand an der Quelle spannungsfrei = R1 + R2 = 300 Ω', () => {
  const r = simuliere({...basis, quelleEin: false, schaltung: 'reihe', messort: 'quelle', modus: 'Ω', buchse: 'VΩ'});
  assert.equal(r.anzeige, '300,0');
});

test('Widerstand unter Spannung → Gefahr', () => {
  const r = simuliere({...basis, schaltung: 'reihe', messort: 'r1', modus: 'Ω', buchse: 'VΩ'});
  assert.equal(r.zustand, 'gefahr');
});

test('Widerstand über offener Trennstelle → OL', () => {
  const r = simuliere({...basis, quelleEin: false, schaltung: 'reihe', messort: 'leitung', modus: 'Ω', buchse: 'VΩ'});
  assert.equal(r.anzeige, 'OL');
});

test('Parallel: R1 gemessen ergibt R1 ∥ R2 = 66,7 Ω mit Warnung', () => {
  const r = simuliere({...basis, quelleEin: false, schaltung: 'parallel', messort: 'r1', modus: 'Ω', buchse: 'VΩ'});
  assert.equal(r.anzeige, '66,67');
  assert.equal(r.zustand, 'warnung');
});

test('Parallel: Zweigströme 12 V / 100,1 Ω = 119,9 mA und 12 V / 200,1 Ω = 59,97 mA; Zuleitung 12 V / (66,67 + 0,1) Ω = 179,7 mA', () => {
  const z1 = simuliere({...basis, schaltung: 'parallel', messort: 'zweig1', modus: 'A', buchse: 'A'});
  const z2 = simuliere({...basis, schaltung: 'parallel', messort: 'zweig2', modus: 'A', buchse: 'A'});
  const zu = simuliere({...basis, schaltung: 'parallel', messort: 'zuleitung', modus: 'A', buchse: 'A'});
  assert.equal(z1.anzeige, '119,9');
  assert.equal(z2.anzeige, '59,97');
  assert.equal(zu.anzeige, '179,7');
});

test('A-Buchse an der Quelle: 12 V / 0,1 Ω = 120 A → Sicherung', () => {
  const r = simuliere({...basis, schaltung: 'reihe', messort: 'quelle', modus: 'A', buchse: 'A'});
  assert.equal(r.anzeige, 'FUSE');
  assert.equal(r.sicherung, true);
});

test('A-Buchse an R1 in Reihe: überbrückt R1: 12 V / (200 + 100∥0,1) Ω = 59,97 mA, davon 100/100,1 durchs Messgerät = 59,91 mA', () => {
  const r = simuliere({...basis, schaltung: 'reihe', messort: 'r1', modus: 'A', buchse: 'A'});
  assert.equal(r.anzeige, '59,91');
  assert.equal(r.zustand, 'gefahr');
  assert.equal(r.sicherung, false);
});

test('Parallel: Spannung an R2 = Quellenspannung 12 V', () => {
  const r = simuliere({...basis, schaltung: 'parallel', messort: 'r2', modus: 'V', buchse: 'VΩ'});
  assert.equal(r.anzeige, '12,00');
});

test('Formatierung: kΩ und mA', () => {
  assert.deepEqual(formatiere(4700, 'Ω'), {text: '4,700', einheit: 'kΩ'});
  assert.deepEqual(formatiere(0.0123, 'A'), {text: '12,30', einheit: 'mA'});
});
