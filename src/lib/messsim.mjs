/*
 * Messsimulation: Gleichstromkreis mit Quelle und zwei Widerständen (Reihe oder parallel)
 * und einem Multimeter, das an verschiedenen Stellen angeschlossen wird.
 *
 * Gerechnet wird mit Knotenpotentialen – so wirkt sich das Messgerät mit seinem
 * Innenwiderstand korrekt auf die Schaltung aus (Spannungsmesser 10 MΩ, Strompfad 0,1 Ω).
 */

export const R_VOLT = 10e6; // Innenwiderstand Spannungseingang
export const R_AMPERE = 0.1; // Shunt plus Sicherung im Strompfad
export const SICHERUNG_A = 10; // Gerätesicherung im A-Eingang
const LECK = 1e-12; // winziger Leitwert gegen Masse, damit offene Knoten lösbar bleiben

export const MESSORTE = {
  reihe: {
    quelle: {name: 'an der Quelle', art: 'parallel'},
    r1: {name: 'an R1', art: 'parallel'},
    r2: {name: 'an R2', art: 'parallel'},
    leitung: {name: 'in der Leitung (aufgetrennt)', art: 'reihe'},
  },
  parallel: {
    quelle: {name: 'an der Quelle', art: 'parallel'},
    r1: {name: 'an R1', art: 'parallel'},
    r2: {name: 'an R2', art: 'parallel'},
    zweig1: {name: 'im Zweig R1 (aufgetrennt)', art: 'reihe'},
    zweig2: {name: 'im Zweig R2 (aufgetrennt)', art: 'reihe'},
    zuleitung: {name: 'in der Zuleitung (aufgetrennt)', art: 'reihe'},
  },
};

/**
 * Netzliste. Knoten: q = Pluspol, m = Minuspol (Bezug 0 V).
 * Bei einer Messung "in Reihe" wird an der Messstelle ein zusätzlicher Knoten aufgetrennt;
 * sonst fallen die beiden Seiten der Trennstelle zu einem Knoten zusammen.
 * Messpunkte [rot, schwarz] – Rot liegt auf der Seite, aus der der Strom kommt.
 */
export function netz({schaltung, messort, r1, r2}) {
  const getrennt = (ort) => messort === ort;
  if (schaltung === 'reihe') {
    // q – R1 – b – R2 – c – (Leitung) – m
    const c = getrennt('leitung') ? 'c' : 'm';
    const widerstaende = [
      {name: 'R1', a: 'q', b: 'b', r: r1},
      {name: 'R2', a: 'b', b: c, r: r2},
    ];
    const punkte = {quelle: ['q', 'm'], r1: ['q', 'b'], r2: ['b', c], leitung: ['c', 'm']}[messort];
    return {widerstaende, punkte, knoten: unique(['q', 'b', c, 'm'])};
  }
  // parallel: q – R1 – d1 – (Zweig 1) – g, q – R2 – d2 – (Zweig 2) – g, g – (Zuleitung) – m
  const g = getrennt('zuleitung') ? 'g' : 'm';
  const d1 = getrennt('zweig1') ? 'd1' : g;
  const d2 = getrennt('zweig2') ? 'd2' : g;
  const widerstaende = [
    {name: 'R1', a: 'q', b: d1, r: r1},
    {name: 'R2', a: 'q', b: d2, r: r2},
  ];
  const punkte = {quelle: ['q', 'm'], r1: ['q', d1], r2: ['q', d2], zweig1: ['d1', g], zweig2: ['d2', g], zuleitung: ['g', 'm']}[messort];
  return {widerstaende, punkte, knoten: unique(['q', d1, d2, g, 'm'])};
}

const unique = (a) => [...new Set(a)];

/**
 * Knotenpotentiale lösen. elemente: [{a, b, r}], fest: {knoten: spannung}, einspeisung: {knoten: strom}.
 * Bezug ist Knoten "m" (0 V), außer er steht selbst in "fest".
 */
export function loese(knoten, elemente, fest = {}, einspeisung = {}) {
  const festAlle = {m: 0, ...fest};
  const frei = knoten.filter((k) => !(k in festAlle));
  const index = Object.fromEntries(frei.map((k, i) => [k, i]));
  const n = frei.length;
  const G = Array.from({length: n}, () => new Array(n).fill(0));
  const I = new Array(n).fill(0);
  frei.forEach((k, i) => {
    G[i][i] += LECK;
    I[i] += einspeisung[k] ?? 0;
  });
  for (const {a, b, r} of elemente) {
    const g = 1 / r;
    for (const [x, y] of [[a, b], [b, a]]) {
      if (!(x in index)) continue;
      const i = index[x];
      G[i][i] += g;
      if (y in index) G[i][index[y]] -= g;
      else I[i] += g * festAlle[y];
    }
  }
  // Gauß mit Pivotsuche
  for (let s = 0; s < n; s++) {
    let p = s;
    for (let z = s + 1; z < n; z++) if (Math.abs(G[z][s]) > Math.abs(G[p][s])) p = z;
    [G[s], G[p]] = [G[p], G[s]];
    [I[s], I[p]] = [I[p], I[s]];
    for (let z = s + 1; z < n; z++) {
      const f = G[z][s] / G[s][s];
      for (let k = s; k < n; k++) G[z][k] -= f * G[s][k];
      I[z] -= f * I[s];
    }
  }
  const x = new Array(n).fill(0);
  for (let s = n - 1; s >= 0; s--) {
    let summe = I[s];
    for (let k = s + 1; k < n; k++) summe -= G[s][k] * x[k];
    x[s] = summe / G[s][s];
  }
  const v = {...festAlle};
  frei.forEach((k, i) => (v[k] = x[i]));
  return v;
}

/** Deutsche Zahl mit sinnvoller Einheit (mA/A, Ω/kΩ/MΩ), drei gültige Stellen. */
export function formatiere(wert, grundeinheit) {
  const a = Math.abs(wert);
  let faktor = 1;
  let einheit = grundeinheit;
  if (grundeinheit === 'A' && a < 1 && a > 0) [faktor, einheit] = [1000, 'mA'];
  if (grundeinheit === 'Ω' && a >= 1e6) [faktor, einheit] = [1e-6, 'MΩ'];
  else if (grundeinheit === 'Ω' && a >= 1000) [faktor, einheit] = [1e-3, 'kΩ'];
  // wie ein Multimeter mit 4 Stellen: 4,000 · 40,00 · 400,0 · 4000
  let w = Number((wert * faktor).toPrecision(6));
  if (Math.abs(w) < 0.0005) w = 0;
  const b = Math.abs(w);
  const stellen = b < 10 ? 3 : b < 100 ? 2 : b < 1000 ? 1 : 0;
  return {text: w.toFixed(stellen).replace('.', ','), einheit};
}

/**
 * Eine Messung simulieren.
 * modus: 'V' | 'A' | 'Ω' (Drehschalter), buchse: 'VΩ' | 'A' (rote Messleitung)
 * Ergebnis: {anzeige, einheit, zustand: 'ok'|'warnung'|'gefahr', hinweis, sicherung, werte: {u1, u2, i1, i2, iq}}
 */
export function simuliere({u, r1, r2, schaltung, messort, modus, buchse, quelleEin = true}) {
  const ort = MESSORTE[schaltung][messort];
  const {widerstaende, punkte, knoten} = netz({schaltung, messort, r1, r2});
  const [rot, schwarz] = punkte;
  const fest = quelleEin ? {q: u} : {};
  const amElement = ort.art === 'parallel' ? ort.name.replace('an ', '') : null;

  // --- Widerstandsmessung mit der VΩ-Buchse: das Gerät speist selbst einen Messstrom ein ---
  if (modus === 'Ω' && buchse === 'VΩ') {
    const offen = loese(knoten, [...widerstaende, {a: rot, b: schwarz, r: R_VOLT}], fest);
    const fremd = offen[rot] - offen[schwarz];
    const werte = kreiswerte(widerstaende, offen, quelleEin);
    if (Math.abs(fremd) > 0.05) {
      return {
        anzeige: '- - -', einheit: '', zustand: 'gefahr', sicherung: false, werte,
        hinweis: `Hier liegen ${formatiere(fremd, 'V').text} V an. Widerstand nur spannungsfrei messen – die Anzeige ist falsch, und bei Netzspannung kann das Messgerät Schaden nehmen.`,
      };
    }
    // Messstrom 1 A einspeisen, Quelle aus (offen) bzw. ohne Spannung
    const v = loese(knoten, widerstaende, {}, {[rot]: 1, [schwarz]: -1});
    const r = v[rot] - v[schwarz];
    if (r > 40e6) {
      return {
        anzeige: 'OL', einheit: 'Ω', zustand: 'warnung', sicherung: false, werte,
        hinweis: 'Überlauf: Zwischen den Messspitzen gibt es keinen geschlossenen Weg – der Widerstand ist „unendlich“.',
      };
    }
    const f = formatiere(r, 'Ω');
    const eigen = amElement === 'R1' ? r1 : amElement === 'R2' ? r2 : null;
    if (eigen && r < eigen * 0.99) {
      return {
        anzeige: f.text, einheit: f.einheit, zustand: 'warnung', sicherung: false, werte,
        hinweis: `Angezeigt wird nicht ${amElement} allein, sondern R1 ∥ R2 – der andere Zweig liegt parallel. Zum Messen ${amElement} einseitig abklemmen.`,
      };
    }
    return {
      anzeige: f.text, einheit: f.einheit, zustand: 'ok', sicherung: false, werte,
      hinweis: messort === 'quelle'
        ? 'Spannungsfrei gemessen: der Widerstand, den die Quelle „sieht“ – der Gesamtwiderstand der Schaltung.'
        : 'Spannungsfrei gemessen, kein paralleler Zweig – der Wert stimmt.',
    };
  }

  // --- alle anderen Fälle: Messgerät als Widerstand in der Schaltung ---
  const rMess = buchse === 'A' ? R_AMPERE : R_VOLT;
  let v = loese(knoten, [...widerstaende, {a: rot, b: schwarz, r: rMess}], fest);
  let iMess = (v[rot] - v[schwarz]) / rMess;
  let sicherung = false;
  if (buchse === 'A' && Math.abs(iMess) > SICHERUNG_A) {
    sicherung = true;
    v = loese(knoten, widerstaende, fest); // Sicherung offen – Messgerät ist raus
  }
  const werte = kreiswerte(widerstaende, v, quelleEin);
  const uMess = v[rot] - v[schwarz];

  if (sicherung) {
    return {
      anzeige: 'FUSE', einheit: '', zustand: 'gefahr', sicherung, werte,
      hinweis: `Kurzschluss über den Strompfad des Messgeräts: rechnerisch ${formatiere(iMess, 'A').text} A. Die 10-A-Sicherung im Gerät ist durchgebrannt – im Hausnetz entstünde ein Lichtbogen.`,
    };
  }
  if (!quelleEin && modus !== 'Ω') {
    return {
      anzeige: modus === 'V' ? '0,00' : '0,00', einheit: modus === 'V' ? 'V' : 'A', zustand: 'ok', sicherung, werte,
      hinweis: 'Die Quelle ist aus – es gibt nichts zu messen.',
    };
  }

  if (modus === 'Ω') {
    // A-Buchse bei Schalterstellung Ω
    return {
      anzeige: 'Err', einheit: '', zustand: 'warnung', sicherung, werte,
      hinweis: 'Für Widerstand gehört Rot in die VΩ-Buchse.' + (amElement && quelleEin ? ` Der Strompfad überbrückt gerade ${amElement}.` : ''),
    };
  }

  if (modus === 'V') {
    if (buchse === 'A') {
      return {
        anzeige: '0,00', einheit: 'V', zustand: 'gefahr', sicherung, werte,
        hinweis: ort.art === 'parallel'
          ? `Rot steckt in der A-Buchse: Der Spannungseingang ist gar nicht angeschlossen, dafür überbrückt der Strompfad ${amElement} – ${formatiere(iMess, 'A').text} ${formatiere(iMess, 'A').einheit} fließen durch das Messgerät.`
          : 'Rot steckt in der A-Buchse: Das Gerät liegt zwar richtig in Reihe, misst aber keine Spannung. Für Strom den Drehschalter auf A stellen.',
      };
    }
    const f = formatiere(uMess, 'V');
    if (ort.art === 'reihe') {
      return {
        anzeige: f.text, einheit: 'V', zustand: 'warnung', sicherung, werte,
        hinweis: 'Spannungsmesser in Reihe: Sein Innenwiderstand von 10 MΩ unterbricht den Stromkreis praktisch. Er zeigt fast die ganze Quellenspannung, an den Widerständen bleibt nichts.',
      };
    }
    return {
      anzeige: f.text, einheit: 'V', zustand: 'ok', sicherung, werte,
      hinweis: uMess < 0
        ? `Richtig parallel ${ort.name} – das Minus heißt nur: Rot und Schwarz sind vertauscht.`
        : `Richtig parallel ${ort.name} gemessen. Der hohe Innenwiderstand verändert die Schaltung nicht.`,
    };
  }

  // modus A
  if (buchse === 'VΩ') {
    return {
      anzeige: '0,00', einheit: 'A', zustand: 'warnung', sicherung, werte,
      hinweis: 'Für Strom gehört Rot in die A-Buchse. Über die VΩ-Buchse fließt praktisch kein Strom' + (ort.art === 'reihe' ? ' – der Stromkreis ist dadurch unterbrochen.' : '.'),
    };
  }
  const f = formatiere(iMess, 'A');
  if (ort.art === 'parallel') {
    return {
      anzeige: f.text, einheit: f.einheit, zustand: 'gefahr', sicherung, werte,
      hinweis: `Strommesser parallel ${ort.name}: Er überbrückt ${amElement} fast widerstandslos. Angezeigt wird der Strom durch das Messgerät – die Schaltung ist dadurch verändert. Bei einer Quelle mit kleinem Innenwiderstand wäre das ein Kurzschluss.`,
    };
  }
  return {
    anzeige: f.text, einheit: f.einheit, zustand: 'ok', sicherung, werte,
    hinweis: `Richtig in Reihe ${ort.name.replace(' (aufgetrennt)', '')}: Der ganze Strom an dieser Stelle fließt durch das Messgerät.`,
  };
}

function kreiswerte(widerstaende, v, quelleEin) {
  const [w1, w2] = widerstaende;
  const u1 = v[w1.a] - v[w1.b];
  const u2 = v[w2.a] - v[w2.b];
  const i1 = u1 / w1.r;
  const i2 = u2 / w2.r;
  return {u1, u2, i1, i2, quelleEin};
}
