import {test} from 'node:test';
import assert from 'node:assert/strict';
import {serverless, vm, egress, gleichstand, ARBEITSZEIT_STUNDEN} from '../src/lib/sim-cloudkosten.mjs';

const e = {dauerMs: 120, speicherMb: 512};

test('wenig Verkehr: Serverless fast kostenlos dank Freikontingent', () => {
  assert.equal(serverless({...e, aufrufe: 500_000}).gesamt, 0);
  assert.ok(vm({aufrufe: 500_000}).gesamt > 100);
});

test('Serverless rechnet Aufrufe und GB-Sekunden getrennt', () => {
  const k = serverless({...e, aufrufe: 11_000_000});
  assert.ok(Math.abs(k.aufrufKosten - 2) < 1e-9);
  assert.ok(Math.abs(k.gbSekunden - 660_000) < 1e-6);
  assert.ok(k.laufzeitKosten > 4 && k.laufzeitKosten < 5);
});

test('es gibt einen Gleichstand, ab dem die VM billiger ist', () => {
  const n = gleichstand(e);
  assert.ok(n > 10_000_000 && n < 1_000_000_000, String(n));
  assert.ok(serverless({...e, aufrufe: n * 2}).gesamt > vm({...e, aufrufe: n * 2}).gesamt);
});

test('längere oder speicherhungrige Funktionen verschieben den Gleichstand nach unten', () => {
  assert.ok(gleichstand({dauerMs: 1000, speicherMb: 2048}) < gleichstand(e));
});

test('VMs nur zur Arbeitszeit sparen rund 70 %', () => {
  const immer = vm({aufrufe: 1e6}).gesamt;
  const arbeitszeit = vm({aufrufe: 1e6, stunden: ARBEITSZEIT_STUNDEN}).gesamt;
  assert.ok(arbeitszeit / immer < 0.31);
});

test('Egress: erste 100 GB frei', () => {
  assert.equal(egress(80), 0);
  assert.ok(Math.abs(egress(1100) - 90) < 1e-9);
});

test('längere Anfragen brauchen mehr VMs', () => {
  assert.ok(vm({aufrufe: 3e8, dauerMs: 1000}).anzahl > vm({aufrufe: 3e8, dauerMs: 120}).anzahl);
});

test('KI-Kosten: Beispiel Support-Assistent', async () => {
  const {kiKosten, KI_PREISE} = await import('../src/lib/sim-cloudkosten.mjs');
  const k = kiKosten({anfragenProTag: 20_000, eingabeTokens: 2000, ausgabeTokens: 300, preis: KI_PREISE.gross});
  assert.equal(Math.round(k.eingabeTag), 120);
  assert.equal(Math.round(k.ausgabeTag), 90);
  assert.equal(Math.round(k.monat), 6300);
  const mitCache = kiKosten({anfragenProTag: 20_000, eingabeTokens: 2000, ausgabeTokens: 300, preis: KI_PREISE.gross, cacheAnteil: 0.75});
  assert.equal(Math.round(mitCache.eingabeTag), 39, '25 % voll + 75 % zu 10 %');
  const batch = kiKosten({anfragenProTag: 20_000, eingabeTokens: 2000, ausgabeTokens: 300, preis: KI_PREISE.gross, batch: true});
  assert.equal(Math.round(batch.tag), 105);
});
