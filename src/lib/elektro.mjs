// Rechenlogik für die Elektrotechnik-Rechner.
// Reine Funktionen ohne React – getestet in scripts/elektro.test.mjs (läuft bei jedem Deploy).
//
// Wichtig: Die Rechner sind Lernhilfen. Tabellenwerte sind Richtwerte nach IEC 60364-5-52, der Grundlage
// von DIN VDE 0298-4 und DIN VDE 0100-520. Für die Planung gilt die jeweils aktuelle Norm.

/** Leitfähigkeit bei 20 °C in m/(Ω·mm²) und Temperaturbeiwert α in 1/K */
export const LEITER = {
  Cu: {name: 'Kupfer', kappa20: 56, alpha: 0.00393},
  Al: {name: 'Aluminium', kappa20: 35, alpha: 0.00403},
};

export const QUERSCHNITTE = [1.5, 2.5, 4, 6, 10, 16, 25, 35];
export const LS_NENNSTROEME = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63];

/** Auslösefaktor der unverzögerten (magnetischen) Auslösung: sicher ausgelöst ab Ia = Faktor · In */
export const LS_CHARAKTERISTIK = {B: 5, C: 10, D: 20};

/**
 * Strombelastbarkeit Iz in A für Kupfer, PVC-Isolierung (70 °C), Umgebung 30 °C.
 * Richtwerte nach IEC 60364-5-52, Tabellen B.52.4 (2 belastete Adern) und B.52.5 (3 belastete Adern).
 * Reihenfolge wie QUERSCHNITTE.
 */
export const IZ_TABELLE = {
  A1: {2: [14.5, 19.5, 26, 34, 46, 61, 80, 99], 3: [13.5, 18, 24, 31, 42, 56, 73, 89]},
  A2: {2: [14, 18.5, 25, 32, 43, 57, 75, 92], 3: [13, 17.5, 23, 29, 39, 52, 68, 83]},
  B1: {2: [17.5, 24, 32, 41, 57, 76, 101, 125], 3: [15.5, 21, 28, 36, 50, 68, 89, 110]},
  B2: {2: [16.5, 23, 30, 38, 52, 69, 90, 111], 3: [15, 20, 27, 34, 46, 62, 80, 99]},
  C: {2: [19.5, 27, 36, 46, 63, 85, 112, 138], 3: [17.5, 24, 32, 41, 57, 76, 96, 119]},
};

export const VERLEGEARTEN = {
  A1: 'Aderleitungen im Elektroinstallationsrohr in wärmegedämmter Wand',
  A2: 'Mehradrige Leitung im Elektroinstallationsrohr in wärmegedämmter Wand',
  B1: 'Aderleitungen im Elektroinstallationsrohr auf oder in der Wand',
  B2: 'Mehradrige Leitung im Elektroinstallationsrohr auf oder in der Wand',
  C: 'Mehradrige Leitung direkt auf oder in der Wand (z. B. NYM unter Putz)',
};

/** Umrechnungsfaktor f1 für abweichende Umgebungstemperatur (PVC), IEC 60364-5-52 Tab. B.52.14 */
export const TEMPERATURFAKTOR = {10: 1.22, 15: 1.17, 20: 1.12, 25: 1.06, 30: 1.0, 35: 0.94, 40: 0.87, 45: 0.79, 50: 0.71, 55: 0.61, 60: 0.5};

/** Umrechnungsfaktor f2 für Häufung, gebündelt direkt auf der Wand, IEC 60364-5-52 Tab. B.52.17 Zeile 1 */
export const HAEUFUNGSFAKTOR = {1: 1.0, 2: 0.8, 3: 0.7, 4: 0.65, 5: 0.6, 6: 0.57, 7: 0.54, 8: 0.52, 9: 0.5, 12: 0.45, 16: 0.41, 20: 0.38};

function pruefeZahl(name, wert, {min = 0, ohneNull = true} = {}) {
  if (typeof wert !== 'number' || !Number.isFinite(wert)) throw new Error(`${name}: bitte eine Zahl eingeben.`);
  if (ohneNull ? wert <= min : wert < min) throw new Error(`${name} muss größer als ${min} sein.`);
}

/** Leitfähigkeit bei Betriebstemperatur ϑ: κϑ = κ20 / (1 + α · (ϑ − 20 °C)) */
export function leitfaehigkeit(leiter, temperatur = 20) {
  const l = LEITER[leiter];
  if (!l) throw new Error(`Unbekannter Leiterwerkstoff: ${leiter}`);
  return l.kappa20 / (1 + l.alpha * (temperatur - 20));
}

/**
 * Spannungsfall einer Leitung (ohne Blindwiderstand der Leitung – üblich bis etwa 16 mm²).
 *   Wechselstrom und Gleichstrom: ΔU = 2 · L · I · cos φ / (κ · A)
 *   Drehstrom (symmetrisch):      ΔU = √3 · L · I · cos φ / (κ · A)
 */
export function spannungsfall({system, laenge, strom, querschnitt, cosPhi = 1, leiter = 'Cu', temperatur = 20, spannung}) {
  pruefeZahl('Länge', laenge);
  pruefeZahl('Strom', strom);
  pruefeZahl('Querschnitt', querschnitt);
  pruefeZahl('Spannung', spannung);
  if (!(cosPhi > 0 && cosPhi <= 1)) throw new Error('cos φ muss zwischen 0 und 1 liegen.');
  const faktor = {'1~': 2, DC: 2, '3~': Math.sqrt(3)}[system];
  if (!faktor) throw new Error(`Unbekanntes System: ${system}`);
  const kappa = leitfaehigkeit(leiter, temperatur);
  const cos = system === 'DC' ? 1 : cosPhi;
  const deltaU = (faktor * laenge * strom * cos) / (kappa * querschnitt);
  return {deltaU, prozent: (deltaU / spannung) * 100, kappa};
}

/** Kleinster Normquerschnitt, der einen zulässigen Spannungsfall in % einhält (oder null). */
export function querschnittFuerSpannungsfall(eingabe, grenzeProzent) {
  pruefeZahl('Grenze', grenzeProzent);
  return QUERSCHNITTE.find((querschnitt) => spannungsfall({...eingabe, querschnitt}).prozent <= grenzeProzent) ?? null;
}

/** Nächstkleinerer Tabellenwert für Faktoren, die nur für bestimmte Stufen angegeben sind (sichere Seite). */
function faktorAusTabelle(tabelle, wert, richtung) {
  const schluessel = Object.keys(tabelle).map(Number).sort((a, b) => a - b);
  // Temperatur: nächsthöhere Stufe nehmen (kleinerer Faktor); Häufung: nächsthöhere Anzahl
  const passend = schluessel.find((s) => s >= wert);
  if (passend === undefined) throw new Error(`Wert ${wert} liegt außerhalb der Tabelle (bis ${schluessel.at(-1)}).`);
  return {stufe: passend, faktor: tabelle[passend], gerundet: passend !== wert, richtung};
}

/** Strombelastbarkeit unter Betriebsbedingungen: Iz = Iz,Tabelle · f1 (Temperatur) · f2 (Häufung) */
export function strombelastbarkeit({verlegeart, belasteteAdern, querschnitt, umgebung = 30, stromkreise = 1}) {
  const tabelle = IZ_TABELLE[verlegeart]?.[belasteteAdern];
  if (!tabelle) throw new Error('Verlegeart oder Anzahl belasteter Adern unbekannt.');
  const index = QUERSCHNITTE.indexOf(querschnitt);
  if (index < 0) throw new Error(`Querschnitt ${querschnitt} mm² ist nicht in der Tabelle.`);
  pruefeZahl('Anzahl Stromkreise', stromkreise);
  const f1 = faktorAusTabelle(TEMPERATURFAKTOR, umgebung, 'Temperatur');
  const f2 = faktorAusTabelle(HAEUFUNGSFAKTOR, stromkreise, 'Häufung');
  const izTabelle = tabelle[index];
  return {izTabelle, f1: f1.faktor, f2: f2.faktor, iz: izTabelle * f1.faktor * f2.faktor, hinweise: [f1, f2].filter((f) => f.gerundet)};
}

/**
 * Schutz bei Überlast nach DIN VDE 0100-430: Ib ≤ In ≤ Iz und I2 ≤ 1,45 · Iz.
 * Für LS-Schalter und gG-Sicherungen gilt I2 = 1,45 · In – die zweite Bedingung folgt dann aus In ≤ Iz.
 */
export function ueberlastschutz({ib, inenn, iz, i2Faktor = 1.45}) {
  pruefeZahl('Betriebsstrom Ib', ib);
  pruefeZahl('Nennstrom In', inenn);
  pruefeZahl('Strombelastbarkeit Iz', iz);
  const bedingungen = [
    {text: 'Ib ≤ In', erfuellt: ib <= inenn},
    {text: 'In ≤ Iz', erfuellt: inenn <= iz},
    {text: 'I2 ≤ 1,45 · Iz', erfuellt: i2Faktor * inenn <= 1.45 * iz},
  ];
  return {erfuellt: bedingungen.every((b) => b.erfuellt), bedingungen};
}

/** Kleinster Querschnitt (und passender größter LS-Nennstrom), der Ib ≤ In ≤ Iz erfüllt. */
export function leiterauswahl({ib, ...bedingungen}) {
  pruefeZahl('Betriebsstrom Ib', ib);
  for (const querschnitt of QUERSCHNITTE) {
    const {iz} = strombelastbarkeit({...bedingungen, querschnitt});
    const inenn = LS_NENNSTROEME.find((n) => n >= ib);
    if (inenn !== undefined && inenn <= iz) return {querschnitt, inenn, iz};
  }
  return null;
}

/**
 * Abschaltbedingung im TN-System mit LS-Schalter: Zs · Ia ≤ U0.
 * Ia = Faktor · In (B 5, C 10, D 20) – damit werden 0,4 s und 5 s sicher eingehalten.
 * Messwerte werden mit 2/3 des Grenzwerts verglichen, weil die Leitung im Betrieb warm wird und ihr
 * Widerstand steigt (DIN VDE 0100-600, Anhang).
 */
export function abschaltbedingung({charakteristik, inenn, zs, u0 = 230}) {
  const faktor = LS_CHARAKTERISTIK[charakteristik];
  if (!faktor) throw new Error(`Unbekannte Charakteristik: ${charakteristik}`);
  pruefeZahl('Nennstrom', inenn);
  pruefeZahl('Schleifenimpedanz', zs);
  const ia = faktor * inenn;
  const zsMax = u0 / ia;
  const zsMaxMessung = (2 / 3) * zsMax;
  return {ia, zsMax, zsMaxMessung, ik: u0 / zs, erfuellt: zs <= zsMaxMessung};
}

/**
 * Größte Leitungslänge, bei der die Abschaltbedingung noch erfüllt ist.
 * Schleife = Außenleiter hin + Schutzleiter zurück, beide mit Querschnitt A: R = 2 · L / (κ · A).
 * Mit κ bei 20 °C, weil der 2/3-Abschlag die Erwärmung bereits berücksichtigt.
 */
export function maxLaengeAbschaltung({charakteristik, inenn, zsVorgeschaltet, querschnitt, leiter = 'Cu', u0 = 230}) {
  pruefeZahl('Vorgeschaltete Schleifenimpedanz', zsVorgeschaltet, {ohneNull: false});
  pruefeZahl('Querschnitt', querschnitt);
  const {zsMaxMessung} = abschaltbedingung({charakteristik, inenn, zs: 1, u0});
  const rest = zsMaxMessung - zsVorgeschaltet;
  if (rest <= 0) return {laenge: 0, zsMaxMessung};
  return {laenge: (rest * leitfaehigkeit(leiter, 20) * querschnitt) / 2, zsMaxMessung};
}

/** Zulässige Abschaltzeit im Kurzschluss, damit die Leitung nicht zu heiß wird: t = (k · S / I)² */
export function kurzschlussZeit({k = 115, querschnitt, ik}) {
  pruefeZahl('Querschnitt', querschnitt);
  pruefeZahl('Kurzschlussstrom', ik);
  return ((k * querschnitt) / ik) ** 2;
}

/**
 * Blindleistungskompensation: Qc = P · (tan φ1 − tan φ2)
 *   Wechselstrom: C = Qc / (ω · U²)
 *   Drehstrom Dreieck: C je Kondensator = Qc / (3 · ω · U²), U = Leiterspannung
 *   Drehstrom Stern:   C je Kondensator = Qc / (ω · U²) – dreimal so groß wie im Dreieck
 */
export function kompensation({p, cosIst, cosZiel, spannung, schaltung = 'dreieck', frequenz = 50}) {
  pruefeZahl('Wirkleistung', p);
  pruefeZahl('Spannung', spannung);
  for (const [name, c] of [['cos φ ist', cosIst], ['cos φ Ziel', cosZiel]]) {
    if (!(c > 0 && c <= 1)) throw new Error(`${name} muss zwischen 0 und 1 liegen.`);
  }
  if (cosZiel < cosIst) throw new Error('Der Ziel-cos φ muss größer als der vorhandene sein.');
  const tan = (c) => Math.tan(Math.acos(c));
  const qc = p * (tan(cosIst) - tan(cosZiel));
  const omega = 2 * Math.PI * frequenz;
  const teiler = {wechselstrom: 1, stern: 1, dreieck: 3}[schaltung];
  if (!teiler) throw new Error(`Unbekannte Schaltung: ${schaltung}`);
  const c = qc / (teiler * omega * spannung ** 2);
  return {qc, c, sVorher: p / cosIst, sNachher: p / cosZiel};
}

/**
 * Bewertet die drei Spannungsmessungen an einer Schutzkontaktsteckdose (L–N, L–PE, N–PE).
 * Liefert {zustand: 'aus' | 'ok' | 'warnung' | 'gefahr', befund, massnahme, hinweis?}.
 * Grundlage: Nennspannung 230 V, zulässiges Band ±10 % (207–253 V).
 * Hinweis: Bei Schutzkontaktsteckdosen ist die Lage von L und N in Deutschland nicht festgelegt.
 */
export function bewerteSteckdose({uLN, uLPE, uNPE, last = false}) {
  for (const [name, wert] of [['L–N', uLN], ['L–PE', uLPE], ['N–PE', uNPE]]) {
    pruefeZahl(`Spannung ${name}`, wert, {ohneNull: false});
  }
  const netz = (u) => u >= 180 && u <= 270;   // eindeutig "Netzspannung liegt an"
  const klein = (u) => u < 15;                // praktisch keine Spannung
  const imBand = (u) => u >= 207 && u <= 253;

  if (klein(uLN) && klein(uLPE) && klein(uNPE)) {
    return {zustand: 'aus', befund: 'Keine Spannung an der Steckdose.', massnahme: 'LS-Schalter, RCD und Sicherung prüfen; dann Klemmen in der vorgeschalteten Dose.'};
  }
  if (uLN > 300 || uLPE > 300 || uNPE > 300) {
    return {zustand: 'gefahr', befund: 'Spannung über 300 V – an der Steckdose liegen zwei Außenleiter, oder der Neutralleiter im Drehstromnetz ist unterbrochen.', massnahme: 'Sofort abschalten, Verbraucher trennen, Hausanschluss und N-Klemmen prüfen lassen.'};
  }
  if (klein(uLN) && netz(uLPE) && netz(uNPE)) {
    return {zustand: 'gefahr', befund: 'Der Schutzkontakt führt gegenüber beiden Polen Spannung – entweder sind Außenleiter und Schutzleiter vertauscht, oder der Neutralleiter ist unterbrochen und eingeschaltete Verbraucher ziehen ihn auf Außenleiterpotential.', massnahme: 'Sofort spannungsfrei schalten. Schutzkontakt gegen eine sichere Erde (Heizkörper, Wasserrohr) messen und Anschlüsse von Steckdose bis Verteiler prüfen.'};
  }
  if (netz(uLN) && klein(uLPE) && netz(uNPE)) {
    return {zustand: 'ok', befund: 'L und N liegen andersherum als angenommen – bei Schutzkontaktsteckdosen zulässig, weil die Lage nicht festgelegt ist.', massnahme: 'Für Steckdosen nichts zu tun. Bei Festanschlüssen, Schaltern und Lampenfassungen muss dagegen der Außenleiter an der richtigen Klemme liegen.'};
  }
  if (netz(uLN) && uLPE < uLN - 20 && uNPE < uLN - 20) {
    return {zustand: 'gefahr', befund: 'Zwischen L und N liegt Spannung, gegen den Schutzkontakt aber deutlich weniger – der Schutzleiter fehlt oder ist unterbrochen. Zwischenwerte sind Phantomspannungen hochohmiger Messgeräte.', massnahme: 'Steckdose nicht benutzen. Schutzleiter von der Steckdose bis zur PE-Schiene verfolgen (Niederohmmessung). In Altbauten: Leitung ohne Schutzleiter? Siehe Lektion Altbau.'};
  }
  if (netz(uLN) && netz(uLPE)) {
    if (!imBand(uLN)) {
      const zuHoch = uLN > 253;
      return {zustand: 'warnung', befund: `Netzspannung ${zuHoch ? 'über' : 'unter'} dem Toleranzband 207–253 V.`, massnahme: zuHoch ? 'Messung an anderen Außenleitern wiederholen – Verdacht auf Neutralleiterunterbrechung oder Netzproblem (Netzbetreiber).' : 'Spannung ohne Last messen: Sinkt sie nur unter Last, ist der Spannungsfall zu groß (lange Leitung, lose Klemme).'};
    }
    if (uNPE > 10) {
      return {zustand: 'warnung', befund: `Zwischen N und PE liegen ${uNPE} V – deutlich mehr als die üblichen wenigen Volt.`, massnahme: 'Hohe Last auf dem Stromkreis, lose N-Klemme oder N über einen anderen Stromkreis geführt. N-Klemmen prüfen, Last abschalten und erneut messen.'};
    }
    const ergebnis = {zustand: 'ok', befund: 'Spannungen plausibel: L–N und L–PE im Toleranzband, kaum Spannung zwischen N und PE.', massnahme: 'Weiter mit Schleifenimpedanz und RCD-Prüfung.'};
    if (last && uNPE < 0.2) {
      ergebnis.hinweis = 'Unter Last ist N–PE genau null. Das kann auf eine Verbindung von N und PE kurz vor der Steckdose hindeuten – etwa eine klassische Nullung im Altbau. Steckdose öffnen und nachsehen.';
    }
    return ergebnis;
  }
  return {zustand: 'warnung', befund: 'Unplausible Kombination der Messwerte.', massnahme: 'Messgerät an einer bekannten Steckdose prüfen, Messung wiederholen und dabei die Prüfspitzen sicher kontaktieren.'};
}
