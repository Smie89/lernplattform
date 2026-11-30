// Tests der Elektrotechnik-Rechner – Sollwerte von Hand nachgerechnet (siehe Kommentare).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  spannungsfall, querschnittFuerSpannungsfall, leitfaehigkeit, strombelastbarkeit, ueberlastschutz,
  leiterauswahl, abschaltbedingung, maxLaengeAbschaltung, kurzschlussZeit, kompensation, bewerteSteckdose, IZ_TABELLE, QUERSCHNITTE,
} from '../src/lib/elektro.mjs';

const nahe = (ist, soll, toleranz = 0.01) =>
  assert.ok(Math.abs(ist - soll) <= toleranz, `erwartet ${soll}, erhalten ${ist}`);

test('Spannungsfall Wechselstrom: 2 · 20 m · 16 A / (56 · 1,5 mm²) = 7,62 V = 3,31 %', () => {
  const r = spannungsfall({system: '1~', laenge: 20, strom: 16, querschnitt: 1.5, cosPhi: 1, spannung: 230});
  nahe(r.deltaU, 7.619);
  nahe(r.prozent, 3.313);
});

test('Spannungsfall Drehstrom: √3 · 30 m · 32 A · 0,85 / (56 · 6 mm²) = 4,21 V = 1,05 %', () => {
  const r = spannungsfall({system: '3~', laenge: 30, strom: 32, querschnitt: 6, cosPhi: 0.85, spannung: 400});
  nahe(r.deltaU, 4.207);
  nahe(r.prozent, 1.052);
});

test('Gleichstrom ignoriert cos φ', () => {
  const dc = spannungsfall({system: 'DC', laenge: 10, strom: 10, querschnitt: 4, cosPhi: 0.5, spannung: 48});
  nahe(dc.deltaU, (2 * 10 * 10) / (56 * 4));
});

test('Warme Leitung: Kupfer bei 70 °C leitet rund 16 % schlechter', () => {
  nahe(leitfaehigkeit('Cu', 70), 56 / 1.1965, 0.001);
  const kalt = spannungsfall({system: '1~', laenge: 20, strom: 16, querschnitt: 1.5, spannung: 230});
  const warm = spannungsfall({system: '1~', laenge: 20, strom: 16, querschnitt: 1.5, spannung: 230, temperatur: 70});
  nahe(warm.deltaU / kalt.deltaU, 1.1965, 0.001);
});

test('Aluminium braucht bei gleichem Spannungsfall den größeren Querschnitt', () => {
  const basis = {system: '3~', laenge: 40, strom: 50, cosPhi: 0.9, spannung: 400};
  assert.equal(querschnittFuerSpannungsfall({...basis, leiter: 'Cu'}, 3), 6);
  assert.equal(querschnittFuerSpannungsfall({...basis, leiter: 'Al'}, 3), 10);
  assert.equal(querschnittFuerSpannungsfall({...basis, laenge: 5000}, 3), null);
});

test('Eingaben werden geprüft', () => {
  assert.throws(() => spannungsfall({system: '1~', laenge: 0, strom: 16, querschnitt: 1.5, spannung: 230}), /Länge/);
  assert.throws(() => spannungsfall({system: '1~', laenge: 10, strom: 16, querschnitt: 1.5, cosPhi: 1.2, spannung: 230}), /cos φ/);
  assert.throws(() => spannungsfall({system: '2~', laenge: 10, strom: 16, querschnitt: 1.5, spannung: 230}), /System/);
  assert.throws(() => spannungsfall({system: '1~', laenge: NaN, strom: 16, querschnitt: 1.5, spannung: 230}), /Zahl/);
});

test('Tabelle Iz: jede Zeile steigt mit dem Querschnitt, 3 belastete Adern nie mehr als 2', () => {
  for (const [art, zeilen] of Object.entries(IZ_TABELLE)) {
    for (const adern of [2, 3]) {
      assert.equal(zeilen[adern].length, QUERSCHNITTE.length, `${art}/${adern}`);
      zeilen[adern].forEach((w, i) => i > 0 && assert.ok(w > zeilen[adern][i - 1], `${art}/${adern} bei Index ${i}`));
    }
    zeilen[3].forEach((w, i) => assert.ok(w <= zeilen[2][i], `${art} Index ${i}`));
  }
});

test('Strombelastbarkeit: B2, 1,5 mm², 2 Adern, 35 °C, 3 Stromkreise → 16,5 · 0,94 · 0,70 = 10,86 A', () => {
  const r = strombelastbarkeit({verlegeart: 'B2', belasteteAdern: 2, querschnitt: 1.5, umgebung: 35, stromkreise: 3});
  assert.equal(r.izTabelle, 16.5);
  nahe(r.iz, 10.857);
  assert.deepEqual(r.hinweise, []);
});

test('Zwischenwerte werden zur sicheren Seite gerundet (32 °C → 35 °C, 10 Stromkreise → 12)', () => {
  const r = strombelastbarkeit({verlegeart: 'C', belasteteAdern: 3, querschnitt: 2.5, umgebung: 32, stromkreise: 10});
  assert.equal(r.f1, 0.94);
  assert.equal(r.f2, 0.45);
  assert.equal(r.hinweise.length, 2);
  assert.throws(() => strombelastbarkeit({verlegeart: 'C', belasteteAdern: 3, querschnitt: 2.5, umgebung: 70}), /außerhalb/);
});

test('Überlastschutz: 1,5 mm² in A1 mit 3 belasteten Adern verträgt keinen 16-A-LS', () => {
  const {iz} = strombelastbarkeit({verlegeart: 'A1', belasteteAdern: 3, querschnitt: 1.5});
  assert.equal(iz, 13.5);
  const r = ueberlastschutz({ib: 12, inenn: 16, iz});
  assert.equal(r.erfuellt, false);
  assert.deepEqual(r.bedingungen.map((b) => b.erfuellt), [true, false, false]);
  assert.equal(ueberlastschutz({ib: 12, inenn: 13, iz}).erfuellt, true);
});

test('Leiterauswahl: Durchlauferhitzer 21 kW, Ib ≈ 30 A, C, 3 Adern → 4 mm² mit 32 A', () => {
  const ib = 21000 / (Math.sqrt(3) * 400);
  nahe(ib, 30.31);
  const r = leiterauswahl({ib, verlegeart: 'C', belasteteAdern: 3});
  assert.deepEqual({querschnitt: r.querschnitt, inenn: r.inenn}, {querschnitt: 4, inenn: 32});
  // gehäuft mit 4 Stromkreisen reicht 4 mm² nicht mehr: 32 · 0,65 = 20,8 A
  assert.equal(leiterauswahl({ib, verlegeart: 'C', belasteteAdern: 3, stromkreise: 4}).querschnitt, 10);
});

test('Abschaltbedingung: B16 → Ia 80 A, Zs max 2,875 Ω, Messgrenze 1,92 Ω', () => {
  const r = abschaltbedingung({charakteristik: 'B', inenn: 16, zs: 1.2});
  assert.equal(r.ia, 80);
  nahe(r.zsMax, 2.875);
  nahe(r.zsMaxMessung, 1.917);
  nahe(r.ik, 191.67);
  assert.equal(r.erfuellt, true);
  // derselbe Messwert reicht bei C16 nicht: Grenze 0,958 Ω
  assert.equal(abschaltbedingung({charakteristik: 'C', inenn: 16, zs: 1.2}).erfuellt, false);
});

test('Maximale Leitungslänge: B16, 2,5 mm², Zs am Verteiler 0,4 Ω → (1,917 − 0,4) · 56 · 2,5 / 2 = 106 m', () => {
  const r = maxLaengeAbschaltung({charakteristik: 'B', inenn: 16, zsVorgeschaltet: 0.4, querschnitt: 2.5});
  nahe(r.laenge, 106.17, 0.05);
  assert.equal(maxLaengeAbschaltung({charakteristik: 'D', inenn: 63, zsVorgeschaltet: 0.4, querschnitt: 16}).laenge, 0);
});

test('Kurzschlussfestigkeit: 1,5 mm² Cu/PVC bei 500 A darf höchstens 0,119 s anstehen', () => {
  nahe(kurzschlussZeit({querschnitt: 1.5, ik: 500}), 0.119, 0.001);
});

test('Kompensation: 10 kW von cos φ 0,7 auf 0,95 → 6,92 kvar, im Dreieck an 400 V je 45,9 µF', () => {
  const r = kompensation({p: 10000, cosIst: 0.7, cosZiel: 0.95, spannung: 400});
  nahe(r.qc, 6915, 1);
  nahe(r.c * 1e6, 45.86, 0.05);
  const stern = kompensation({p: 10000, cosIst: 0.7, cosZiel: 0.95, spannung: 400, schaltung: 'stern'});
  nahe(stern.c / r.c, 3, 1e-9);
  nahe(r.sVorher, 14285.7, 0.1);
  assert.throws(() => kompensation({p: 1000, cosIst: 0.9, cosZiel: 0.8, spannung: 230}), /größer/);
});

test('Steckdose: plausible Werte sind ok', () => {
  assert.equal(bewerteSteckdose({uLN: 231, uLPE: 232, uNPE: 1.2}).zustand, 'ok');
});

test('Steckdose: keine Spannung', () => {
  assert.equal(bewerteSteckdose({uLN: 0, uLPE: 0.4, uNPE: 0}).zustand, 'aus');
});

test('Steckdose: fehlender Schutzleiter – auch mit Phantomspannung', () => {
  assert.equal(bewerteSteckdose({uLN: 230, uLPE: 0, uNPE: 0}).zustand, 'gefahr');
  const phantom = bewerteSteckdose({uLN: 230, uLPE: 95, uNPE: 88});
  assert.equal(phantom.zustand, 'gefahr');
  assert.match(phantom.befund, /Schutzleiter fehlt/);
});

test('Steckdose: Schutzkontakt unter Spannung (L/PE vertauscht oder N-Bruch)', () => {
  const r = bewerteSteckdose({uLN: 0, uLPE: 229, uNPE: 230});
  assert.equal(r.zustand, 'gefahr');
  assert.match(r.massnahme, /spannungsfrei/);
});

test('Steckdose: L und N andersherum ist bei Schuko kein Fehler', () => {
  const r = bewerteSteckdose({uLN: 230, uLPE: 0.3, uNPE: 230});
  assert.equal(r.zustand, 'ok');
  assert.match(r.befund, /andersherum/);
});

test('Steckdose: 400 V bedeutet Gefahr', () => {
  assert.equal(bewerteSteckdose({uLN: 398, uLPE: 230, uNPE: 230}).zustand, 'gefahr');
});

test('Steckdose: Unter- und Überspannung, erhöhte N-PE-Spannung', () => {
  assert.match(bewerteSteckdose({uLN: 196, uLPE: 197, uNPE: 2}).befund, /unter/);
  assert.match(bewerteSteckdose({uLN: 262, uLPE: 262, uNPE: 2}).befund, /über/);
  assert.equal(bewerteSteckdose({uLN: 226, uLPE: 230, uNPE: 14}).zustand, 'warnung');
});

test('Steckdose: N–PE genau null unter Last gibt einen Hinweis auf Nullung', () => {
  assert.match(bewerteSteckdose({uLN: 228, uLPE: 228, uNPE: 0, last: true}).hinweis, /Nullung/);
  assert.equal(bewerteSteckdose({uLN: 228, uLPE: 228, uNPE: 0}).hinweis, undefined);
  assert.equal(bewerteSteckdose({uLN: 228, uLPE: 228, uNPE: 1.5, last: true}).hinweis, undefined);
});
