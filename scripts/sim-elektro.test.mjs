// Tests der Elektrotechnik-Simulationen – Sollwerte von Hand gerechnet.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rlcReihe, drehstromLast, regelkreis, fehlerschutz, koerperstromWirkung} from '../src/lib/sim-elektro.mjs';

const nahe = (ist, soll, toleranz = 0.01) =>
  assert.ok(Math.abs(ist - soll) <= toleranz, `erwartet ${soll}, erhalten ${ist}`);

test('RL-Reihe wie in der Lektion: 20 Ω, 0,5 H, 50 Hz → Z = 158 Ω, I = 1,45 A, cos φ = 0,13', () => {
  const r = rlcReihe({r: 20, l: 500, c: 0, f: 50, u: 230});
  nahe(r.xl, 157.08, 0.01);
  nahe(r.z, 158.35, 0.01);
  nahe(r.i, 1.4525, 0.001);
  nahe(r.cosPhi, 0.1263, 0.001);
  assert.equal(r.art, 'induktiv');
});

test('Resonanz: 100 mH und 101,3 µF → f0 = 50 Hz, Z = R, φ ≈ 0', () => {
  const r = rlcReihe({r: 10, l: 100, c: 101.32, f: 50, u: 230});
  nahe(r.f0, 50, 0.01);
  nahe(r.z, 10, 0.01);
  nahe(r.i, 23, 0.02);
  assert.equal(r.art, 'ohmsch');
  // Spannung an L weit über der Netzspannung: 23 A · 31,4 Ω = 722 V
  nahe(r.ul, 722.6, 1);
});

test('RC-Reihe ist kapazitiv, Strom eilt vor (φ < 0)', () => {
  const r = rlcReihe({r: 100, l: 0, c: 10, f: 50, u: 230});
  nahe(r.xc, 318.31, 0.01);
  assert.ok(r.phi < 0);
  assert.equal(r.art, 'kapazitiv');
});

test('Drehstrom mit N: 16 A und 10 A ohmsch → N führt 14 A (Lektionsbeispiel)', () => {
  const r = drehstromLast({leistungen: [16 * 230, 10 * 230, 0], nIntakt: true});
  nahe(r.iN, 14, 0.001);
  nahe(r.spannungen[0], 230, 1e-9);
});

test('Drehstrom symmetrisch: N stromlos, N-Bruch ändert nichts', () => {
  const mit = drehstromLast({leistungen: [2000, 2000, 2000], nIntakt: true});
  const ohne = drehstromLast({leistungen: [2000, 2000, 2000], nIntakt: false});
  nahe(mit.iN, 0, 1e-9);
  ohne.spannungen.forEach((u) => nahe(u, 230, 1e-6));
});

test('N-Bruch mit zwei Lasten: in Reihe an 400 V, U1 = 398,4 · 14,375 / 37,375 = 153,2 V', () => {
  const r = drehstromLast({leistungen: [3680, 2300, 0], nIntakt: false});
  const uLL = 230 * Math.sqrt(3);
  nahe(r.spannungen[0], (uLL * 14.375) / 37.375, 0.01);
  nahe(r.spannungen[1], (uLL * 23) / 37.375, 0.01);
});

test('N-Bruch: kleine Lampe gegen großen Verbraucher bekommt fast die Leiterspannung', () => {
  const r = drehstromLast({leistungen: [100, 2000, 0], nIntakt: false});
  assert.ok(r.spannungen[0] > 375);
  assert.ok(r.leistungen[0] > 2.5 * 100);
});

const strecke = {ks: 1, t1: 10, t2: 3, tt: 1};

test('P-Regler: bleibende Regelabweichung 1 / (1 + Kp · Ks) = 0,5 bei Kp = 1', () => {
  const r = regelkreis({strecke, regler: {art: 'P', kp: 1}});
  nahe(r.kennwerte.bleibend, 0.5, 0.01);
});

test('PI-Regler: keine bleibende Abweichung, auch nach der Störung', () => {
  const r = regelkreis({strecke, regler: {art: 'PI', kp: 2, tn: 10}, dauer: 200});
  nahe(r.kennwerte.bleibend, 0, 0.01);
  nahe(r.kennwerte.endwertNachStoerung, 1, 0.02);
});

test('Zu großes Kp bei Totzeit: der Kreis schwingt dauerhaft', () => {
  const r = regelkreis({strecke: {ks: 1, t1: 10, t2: 3, tt: 3}, regler: {art: 'PI', kp: 12, tn: 5}, ymax: 100});
  assert.equal(r.kennwerte.schwingt, true);
});

test('Zweipunktregler pendelt um den Sollwert', () => {
  const r = regelkreis({strecke, regler: {art: 'Zweipunkt', hysterese: 0.1}});
  const ende = r.x.slice(-200);
  assert.ok(Math.min(...ende) < 1 && Math.max(...ende) > 1);
});

const ls = {char: 'B', in: 16};

test('Körperschluss bei Zs = 0,8 Ω: 287,5 A ≥ 80 A → LS sofort', () => {
  const r = fehlerschutz({fehler: 'koerperschluss', zs: 0.8, ls, rcd: 0, standort: 'beton'});
  nahe(r.fehlerstrom, 287.5, 0.01);
  assert.equal(r.lsAus, 'sofort');
  assert.equal(r.zustand, 'ok');
});

test('Körperschluss bei Zs = 4 Ω: 57,5 A < 80 A → LS zu langsam; mit RCD abgeschaltet', () => {
  const ohne = fehlerschutz({fehler: 'koerperschluss', zs: 4, ls, rcd: 0, standort: 'beton'});
  const mit = fehlerschutz({fehler: 'koerperschluss', zs: 4, ls, rcd: 30, standort: 'beton'});
  assert.equal(ohne.lsAus, 'traege');
  assert.equal(ohne.zustand, 'gefahr');
  assert.equal(mit.rcdAus, 'ja');
  assert.equal(mit.zustand, 'warnung');
  // Gehäuse: 57,5 A · (4 − 0,3) / 2 Ω = 106,4 V
  nahe(ohne.ub, 106.375, 0.01);
});

test('PE unterbrochen, nasser Boden: 230 / 1200 = 192 mA – nur der 30-mA-RCD schützt', () => {
  const ohne = fehlerschutz({fehler: 'peOffen', zs: 0.8, ls, rcd: 0, standort: 'nass'});
  const r300 = fehlerschutz({fehler: 'peOffen', zs: 0.8, ls, rcd: 300, standort: 'nass'});
  const r30 = fehlerschutz({fehler: 'peOffen', zs: 0.8, ls, rcd: 30, standort: 'nass'});
  nahe(ohne.koerperstrom, 0.19167, 1e-4);
  assert.equal(ohne.zustand, 'gefahr');
  assert.equal(r300.rcdAus, 'moeglich');
  assert.equal(r30.rcdAus, 'ja');
  assert.equal(r30.wirkung.stufe, 2);
});

test('Berührung zwischen L und N: RCD sieht keinen Differenzstrom', () => {
  const r = fehlerschutz({fehler: 'beruehrungLN', zs: 0.8, ls, rcd: 30, standort: 'trocken'});
  nahe(r.koerperstrom, 0.23, 1e-9);
  assert.equal(r.rcdAus, 'nein');
  assert.equal(r.zustand, 'gefahr');
  assert.equal(r.wirkung.stufe, 3);
});

test('Isolationsfehler 10 kΩ: 23 mA → 30-mA-RCD kann auslösen; 5 kΩ → löst aus', () => {
  const a = fehlerschutz({fehler: 'isolation', zs: 0.8, ls, rcd: 30, standort: 'beton', rIso: 10000});
  const b = fehlerschutz({fehler: 'isolation', zs: 0.8, ls, rcd: 30, standort: 'beton', rIso: 5000});
  nahe(a.fehlerstrom * 1000, 23, 0.01);
  assert.equal(a.rcdAus, 'moeglich');
  assert.equal(b.rcdAus, 'ja');
  assert.equal(a.lsAus, 'nein');
});

test('Körperstromwirkung: Stufen nach Stromstärke', () => {
  assert.equal(koerperstromWirkung(0.0003, null).stufe, 0);
  assert.equal(koerperstromWirkung(0.005, null).stufe, 1);
  assert.equal(koerperstromWirkung(0.02, null).stufe, 2);
  assert.equal(koerperstromWirkung(0.1, null).stufe, 3);
  assert.equal(koerperstromWirkung(0.1, 30).stufe, 2);
});

import {energiefluss, pvLeistung, hausLast, stopSignal, selbsthaltungZyklus} from '../src/lib/sim-elektro.mjs';

test('PV: nachts 0, mittags im Sommer 10 kWp · 0,78 = 7,8 kW', () => {
  assert.equal(pvLeistung(2, 10, 'sommer'), 0);
  nahe(pvLeistung((5.5 + 21) / 2, 10, 'sommer'), 7.8, 1e-9);
});

test('Haushalt: rund 10 kWh am Tag', () => {
  let e = 0;
  for (let n = 0; n < 96; n++) e += hausLast(n * 0.25 + 0.125) * 0.25;
  nahe(e, 10.35, 0.01);
});

test('Ohne PV: alles aus dem Netz, Autarkie 0', () => {
  const r = energiefluss({kwp: 0, jahreszeit: 'sommer'});
  nahe(r.summe.bezug, r.summe.verbrauch, 1e-9);
  assert.equal(r.autarkie, 0);
});

test('Energiebilanz geht auf: PV = direkt + Ladung + Einspeisung; Verbrauch = direkt + Entladung + Bezug', () => {
  const r = energiefluss({kwp: 10, jahreszeit: 'uebergang', speicher: 10, auto: 20, laden: 'pv'});
  const s = r.summe;
  nahe(s.pv, s.direkt + s.ladung + s.einspeisung, 1e-6);
  nahe(s.verbrauch, s.direkt + s.entladung + s.bezug, 1e-6);
});

test('Speicher erhöht Autarkie und Eigenverbrauch', () => {
  const ohne = energiefluss({kwp: 10, jahreszeit: 'sommer'});
  const mit = energiefluss({kwp: 10, jahreszeit: 'sommer', speicher: 10});
  assert.ok(mit.autarkie > ohne.autarkie + 0.2);
  assert.ok(mit.eigenverbrauchsquote > ohne.eigenverbrauchsquote);
});

test('PV-Überschussladen statt Sofortladen: mehr Eigenverbrauch, weniger Netzbezug, Auto trotzdem voll', () => {
  const sofort = energiefluss({kwp: 10, jahreszeit: 'sommer', auto: 15, laden: 'sofort'});
  const pv = energiefluss({kwp: 10, jahreszeit: 'sommer', auto: 15, laden: 'pv'});
  assert.ok(pv.eigenverbrauchsquote > sofort.eigenverbrauchsquote + 0.1);
  assert.ok(pv.summe.bezug < sofort.summe.bezug - 8);
  nahe(pv.summe.auto, 15, 1e-6);
  nahe(sofort.summe.auto, 15, 1e-6);
});

test('Selbsthaltung: Start setzt, K1 hält sich, Stop löscht', () => {
  const opt = {stopAlsOeffner: true, f1Ausgeloest: false};
  const frei = stopSignal({gedrueckt: false, drahtbruch: false, stopAlsOeffner: true});
  let k1 = selbsthaltungZyklus({...opt, k1: false, s1: true, s0Signal: frei});
  assert.equal(k1, true);
  k1 = selbsthaltungZyklus({...opt, k1, s1: false, s0Signal: frei});
  assert.equal(k1, true);
  const stop = stopSignal({gedrueckt: true, drahtbruch: false, stopAlsOeffner: true});
  k1 = selbsthaltungZyklus({...opt, k1, s1: false, s0Signal: stop});
  assert.equal(k1, false);
});

test('Drahtbruch im Stop-Kreis: Öffner schaltet ab, Schließer läuft weiter (gefährlich)', () => {
  const oe = selbsthaltungZyklus({k1: true, s1: false, f1Ausgeloest: false, stopAlsOeffner: true,
    s0Signal: stopSignal({gedrueckt: false, drahtbruch: true, stopAlsOeffner: true})});
  const sl = selbsthaltungZyklus({k1: true, s1: false, f1Ausgeloest: false, stopAlsOeffner: false,
    s0Signal: stopSignal({gedrueckt: true, drahtbruch: true, stopAlsOeffner: false})});
  assert.equal(oe, false);
  assert.equal(sl, true);
});

test('Motorschutz ausgelöst: K1 fällt ab, auch wenn Start gedrückt', () => {
  const k1 = selbsthaltungZyklus({k1: true, s1: true, s0Signal: true, f1Ausgeloest: true, stopAlsOeffner: true});
  assert.equal(k1, false);
});
