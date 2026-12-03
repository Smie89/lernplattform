/*
 * Prüf-Simulator: Ein Haus mit mehreren Stromkreisen, in denen zufällig Fehler versteckt sind.
 * Messungen nach DIN VDE 0100-600: Niederohm (Schutzleiter), Isolation, Schleifenimpedanz, RCD, Polarität/Drehfeld.
 * Reine Funktionen ohne React – getestet in scripts/pruefsim.test.mjs.
 */

export const RHO_CU = 0.0178; // Ω·mm²/m bei 20 °C
export const ZE = 0.35; // Impedanz des vorgelagerten Netzes am Verteiler in Ω
export const U0 = 230;

export const STROMKREISE = [
  {id: 1, name: 'Küche Steckdosen', ls: 'B', in: 16, a: 2.5, l: 16, phasen: 1},
  {id: 2, name: 'Wohnzimmer Steckdosen', ls: 'B', in: 16, a: 1.5, l: 20, phasen: 1},
  {id: 3, name: 'Licht EG', ls: 'B', in: 10, a: 1.5, l: 24, phasen: 1},
  {id: 4, name: 'Bad', ls: 'B', in: 16, a: 2.5, l: 12, phasen: 1},
  {id: 5, name: 'Herd', ls: 'B', in: 16, a: 2.5, l: 10, phasen: 3},
  {id: 6, name: 'Garage Außensteckdose', ls: 'C', in: 16, a: 2.5, l: 25, phasen: 1},
];

export const KATEGORIEN = [
  ['io', 'in Ordnung'],
  ['pe', 'Schutzleiter fehlerhaft'],
  ['iso', 'Isolationsfehler'],
  ['zs', 'Schleifenimpedanz zu hoch'],
  ['rcd', 'RCD fehlerhaft'],
  ['ls', 'Schutzorgan passt nicht zur Leitung'],
  ['polaritaet', 'Polarität bzw. Drehfeld falsch'],
];

export const FEHLER = {
  'pe-unterbrochen': {kategorien: ['pe'], text: 'Schutzleiter an einer Klemmstelle unterbrochen. Gefährlich: Ohne Schutzleiter gibt es keinen Fehlerschutz – deshalb wird die Durchgängigkeit vor allen Messungen unter Spannung geprüft.'},
  'pe-hochohmig': {kategorien: ['pe', 'zs'], text: 'Schutzleiter-Klemme lose bzw. oxidiert: Der Niederohmwert ist viel größer als nach Länge und Querschnitt zu erwarten, dadurch ist auch Zs zu hoch.'},
  'l-klemme-lose': {kategorien: ['zs'], text: 'Lose Klemme im Außenleiter: Der Schutzleiter ist in Ordnung, aber die Schleifenimpedanz ist zu hoch – der LS würde im Fehlerfall nicht rechtzeitig auslösen. Außerdem Brandgefahr an der Klemmstelle.'},
  'iso-feuchte': {kategorien: ['iso'], text: 'Feuchtigkeit in einer Dose: Isolationswiderstand unter 1 MΩ.'},
  'n-pe-schluss': {kategorien: ['iso', 'rcd'], text: 'N und PE hinter dem RCD verbunden (z. B. Brücke in einer Steckdose). Die Isolationsmessung N–PE zeigt fast 0 MΩ; der Prüfstrom fließt teilweise über N zurück, der RCD löst nicht sicher aus.'},
  'rcd-traege': {kategorien: ['rcd'], text: 'RCD löst zu langsam aus (über 300 ms bei IΔn).'},
  'rcd-unempfindlich': {kategorien: ['rcd'], text: 'RCD löst bei IΔn nicht aus – der Auslösestrom liegt über 30 mA.'},
  'ls-zu-gross': {kategorien: ['ls'], text: 'Der Leitungsschutzschalter ist zu groß für den Querschnitt – die Leitung ist nicht gegen Überlast geschützt. Das fällt schon beim Besichtigen auf.'},
  'polaritaet': {kategorien: ['polaritaet'], text: 'L und N vertauscht – der Schalter bzw. die Sicherung liegt im Neutralleiter.'},
  'drehfeld-links': {kategorien: ['polaritaet'], text: 'Linksdrehfeld am Herdanschluss – zwei Außenleiter vertauscht.'},
};

export const MESSUNGEN = [
  ['niederohm', 'Niederohm (PE)'],
  ['iso', 'Isolation'],
  ['zs', 'Schleifenimpedanz'],
  ['rcd', 'RCD'],
  ['polaritaet', 'Polarität/Drehfeld'],
];

export function zufall(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Welche Fehler zu einem Stromkreis passen. */
export function moeglicheFehler(kreis) {
  const alle = ['pe-unterbrochen', 'pe-hochohmig', 'l-klemme-lose', 'iso-feuchte', 'n-pe-schluss', 'rcd-traege', 'rcd-unempfindlich'];
  // Ein zu großer C-Automat würde zusätzlich die Schleifenimpedanz reißen – das Fehlerbild wäre nicht eindeutig.
  if (kreis.ls === 'B') alle.push('ls-zu-gross');
  alle.push(kreis.phasen === 3 ? 'drehfeld-links' : 'polaritaet');
  return alle;
}

/** Erzeugt ein Haus: 2 bis 3 Stromkreise mit je einem Fehler, die übrigen fehlerfrei. */
export function erzeugeHaus(seed) {
  const r = zufall(seed);
  const anzahl = 2 + Math.floor(r() * 2);
  const ids = STROMKREISE.map((k) => k.id);
  const gewaehlt = [];
  while (gewaehlt.length < anzahl) {
    const id = ids[Math.floor(r() * ids.length)];
    if (!gewaehlt.includes(id)) gewaehlt.push(id);
  }
  const benutzt = new Set();
  const kreise = STROMKREISE.map((k) => {
    let fehler = null;
    if (gewaehlt.includes(k.id)) {
      const kandidaten = moeglicheFehler(k).filter((f) => !benutzt.has(f));
      fehler = kandidaten[Math.floor(r() * kandidaten.length)];
      benutzt.add(fehler);
    }
    const kreis = {...k, fehler, rauschen: r()};
    if (fehler === 'ls-zu-gross') kreis.in = k.a <= 1.5 ? 20 : 32;
    return kreis;
  });
  return {seed, kreise};
}

/** Auslösestrom für die Abschaltbedingung: B = 5 · In, C = 10 · In. */
export function abschaltstrom(kreis) {
  return (kreis.ls === 'C' ? 10 : 5) * kreis.in;
}

/** Grenzwert für Messwerte nach der 2/3-Regel (DIN VDE 0100-600, Anhang C). */
export function grenzwertZs(kreis) {
  return ((2 / 3) * U0) / abschaltstrom(kreis);
}

/** Erwarteter Schutzleiterwiderstand aus Länge und Querschnitt. */
export function erwartetRpe(kreis) {
  return (RHO_CU * kreis.l) / kreis.a;
}

const runde = (x, stellen) => Math.round(x * 10 ** stellen) / 10 ** stellen;

/**
 * Führt eine Messung aus. Ergebnis: {werte: {...}, anzeige: 'Text', bewertung: 'ok'|'mangel'|'gefahr'|'info'}.
 * Die Bewertung ist das, was ein Installationstester mit eingestelltem Grenzwert anzeigen würde;
 * Schutzorgan und Polarität muss man selbst beurteilen.
 */
export function messe(kreis, art) {
  const f = kreis.fehler;
  const s = 1 + (kreis.rauschen - 0.5) * 0.06; // ±3 % Streuung, je Kreis fest
  const rpe = erwartetRpe(kreis) + 0.03;
  const rl = erwartetRpe(kreis) + 0.03;

  if (art === 'niederohm') {
    if (f === 'pe-unterbrochen') return {werte: {r: Infinity}, anzeige: 'R(PE) > 2000 Ω – keine Verbindung', bewertung: 'gefahr'};
    const r = runde((f === 'pe-hochohmig' ? rpe + 3.1 : rpe) * s, 2);
    return {werte: {r, erwartet: runde(erwartetRpe(kreis), 2)}, anzeige: `R(PE) = ${r.toFixed(2).replace('.', ',')} Ω`, bewertung: 'info'};
  }

  if (art === 'iso') {
    let lpe = runde(180 + kreis.rauschen * 400, 0);
    let npe = runde(220 + kreis.rauschen * 350, 0);
    if (f === 'iso-feuchte') {
      lpe = runde(0.2 + kreis.rauschen * 0.4, 2);
      npe = runde(0.3 + kreis.rauschen * 0.4, 2);
    }
    if (f === 'n-pe-schluss') npe = 0.01;
    const ok = lpe >= 1 && npe >= 1;
    const t = (x) => (x >= 1 ? `${x.toLocaleString('de-DE')} MΩ` : `${x.toLocaleString('de-DE', {minimumFractionDigits: 2})} MΩ`);
    return {werte: {lpe, npe}, anzeige: `L–PE ${t(lpe)} · N–PE ${t(npe)} (500 V DC)`, bewertung: ok ? 'ok' : 'mangel'};
  }

  if (art === 'zs') {
    if (f === 'pe-unterbrochen') return {werte: {zs: Infinity}, anzeige: 'Keine Messung möglich: kein Schutzleiter erkannt!', bewertung: 'gefahr'};
    let zs = ZE + rl + rpe;
    if (f === 'pe-hochohmig') zs += 3.1;
    if (f === 'l-klemme-lose') zs += 2.4;
    zs = runde(zs * s, 2);
    const ik = Math.round(U0 / zs);
    const grenze = grenzwertZs(kreis);
    return {
      werte: {zs, ik, grenze: runde(grenze, 2)},
      anzeige: `Zs = ${zs.toFixed(2).replace('.', ',')} Ω · Ik = ${ik} A (Grenzwert für ${kreis.ls}${kreis.in} nach 2/3-Regel: ${grenze.toFixed(2).replace('.', ',')} Ω)`,
      bewertung: zs <= grenze ? 'ok' : 'mangel',
    };
  }

  if (art === 'rcd') {
    if (f === 'pe-unterbrochen') return {werte: {}, anzeige: 'Keine Messung möglich: kein Schutzleiter erkannt!', bewertung: 'gefahr'};
    let t = Math.round(18 + kreis.rauschen * 15);
    let ia = Math.round(18 + kreis.rauschen * 8);
    let ausgeloest = true;
    if (f === 'rcd-traege') t = Math.round(340 + kreis.rauschen * 60);
    if (f === 'rcd-unempfindlich' || f === 'n-pe-schluss') ausgeloest = false;
    const ub = runde(0.03 * (ZE + rpe) * 10 + (f === 'pe-hochohmig' ? 0.1 : 0), 1);
    if (!ausgeloest) {
      return {werte: {ausgeloest: false, ub}, anzeige: `Bei IΔn = 30 mA nicht ausgelöst · Rampe bis 30 mA ohne Auslösung · UB = ${ub.toLocaleString('de-DE')} V`, bewertung: 'mangel'};
    }
    return {
      werte: {ausgeloest: true, t, ia, ub},
      anzeige: `t(IΔn) = ${t} ms · IΔ = ${ia} mA · UB = ${ub.toLocaleString('de-DE')} V (Grenzwerte: t ≤ 300 ms, IΔ ≤ 30 mA)`,
      bewertung: t <= 300 && ia <= 30 ? 'ok' : 'mangel',
    };
  }

  if (art === 'polaritaet') {
    if (kreis.phasen === 3) {
      const links = f === 'drehfeld-links';
      return {werte: {rechts: !links}, anzeige: links ? 'Drehfeld: links (L1–L3–L2)' : 'Drehfeld: rechts (L1–L2–L3)', bewertung: 'info'};
    }
    const vertauscht = f === 'polaritaet';
    return {werte: {vertauscht}, anzeige: vertauscht ? 'Spannung L–PE ≈ 0 V, N–PE ≈ 230 V: L und N vertauscht' : 'L–PE 230 V, N–PE ≈ 0 V: Polarität richtig', bewertung: 'info'};
  }
  throw new Error(`Unbekannte Messung: ${art}`);
}

/**
 * Wertet das Protokoll aus.
 * urteile: {kreisId: kategorie}; messfolge: [[kreisId, art], …] in der Reihenfolge der Messungen.
 */
export function auswerten(haus, urteile, messfolge = []) {
  const ergebnisse = haus.kreise.map((k) => {
    const urteil = urteile[k.id] ?? null;
    const richtig = k.fehler ? FEHLER[k.fehler].kategorien.includes(urteil) : urteil === 'io';
    const gemessen = new Set(messfolge.filter(([id]) => id === k.id).map(([, art]) => art));
    const fehlend = MESSUNGEN.map(([art]) => art).filter((art) => !gemessen.has(art));
    const folge = messfolge.filter(([id]) => id === k.id).map(([, art]) => art);
    const iNieder = folge.indexOf('niederohm');
    const unterSpannungZuerst = folge.findIndex((art) => art === 'zs' || art === 'rcd');
    const reihenfolgeFalsch = unterSpannungZuerst !== -1 && (iNieder === -1 || iNieder > unterSpannungZuerst);
    return {id: k.id, name: k.name, fehler: k.fehler, urteil, richtig, fehlend, reihenfolgeFalsch};
  });
  const punkte = ergebnisse.filter((e) => e.richtig).length;
  return {ergebnisse, punkte, von: ergebnisse.length};
}
