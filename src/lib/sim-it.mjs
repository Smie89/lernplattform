/*
 * Rechenkerne der Simulationen in den IT-Kapiteln. Getestet in scripts/sim-it.test.mjs.
 */

// ---------- Netzwerke: Subnetze ----------

export function ipZuZahl(ip) {
  const teile = String(ip).trim().split('.');
  if (teile.length !== 4) throw new Error('Eine IPv4-Adresse hat vier Zahlen, getrennt durch Punkte.');
  return teile.reduce((summe, t) => {
    if (!/^\d{1,3}$/.test(t) || Number(t) > 255) throw new Error(`„${t}“ ist keine Zahl von 0 bis 255.`);
    return summe * 256 + Number(t);
  }, 0);
}

export const zahlZuIp = (n) => [24, 16, 8, 0].map((s) => Math.floor(n / 2 ** s) % 256).join('.');
export const zahlZuBinaer = (n) => [24, 16, 8, 0].map((s) => (Math.floor(n / 2 ** s) % 256).toString(2).padStart(8, '0')).join('.');

export function subnetz(ip, praefix) {
  if (!Number.isInteger(praefix) || praefix < 0 || praefix > 32) throw new Error('Das Präfix liegt zwischen /0 und /32.');
  const adresse = ipZuZahl(ip);
  const adressen = 2 ** (32 - praefix);
  const netz = Math.floor(adresse / adressen) * adressen;
  const broadcast = netz + adressen - 1;
  const maske = 2 ** 32 - adressen;
  // /31 (Punkt-zu-Punkt) und /32 (einzelner Host) sind Sonderfälle
  const hosts = praefix >= 31 ? adressen : adressen - 2;
  const erster = praefix >= 31 ? netz : netz + 1;
  const letzter = praefix >= 31 ? broadcast : broadcast - 1;
  const a = Math.floor(adresse / 2 ** 24);
  const b = Math.floor(adresse / 2 ** 16) % 256;
  const privat = a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  return {
    adresse: zahlZuIp(adresse),
    netz: `${zahlZuIp(netz)}/${praefix}`,
    maske: zahlZuIp(maske),
    broadcast: zahlZuIp(broadcast),
    erster: zahlZuIp(erster),
    letzter: zahlZuIp(letzter),
    adressen,
    hosts,
    privat,
    binaer: {adresse: zahlZuBinaer(adresse), maske: zahlZuBinaer(maske)},
  };
}

export function imSelbenNetz(a, b, praefix) {
  const groesse = 2 ** (32 - praefix);
  return Math.floor(ipZuZahl(a) / groesse) === Math.floor(ipZuZahl(b) / groesse);
}

// ---------- Linux: Rechte ----------

const RWX = ['r', 'w', 'x'];

/** 9 Wahrheitswerte (u r,w,x · g r,w,x · o r,w,x) → "755" */
export const bitsZuOktal = (bits) =>
  [0, 1, 2].map((g) => bits[g * 3] * 4 + bits[g * 3 + 1] * 2 + bits[g * 3 + 2] * 1).join('');

export const bitsZuText = (bits) => bits.map((b, i) => (b ? RWX[i % 3] : '-')).join('');

export function oktalZuBits(oktal) {
  if (!/^[0-7]{3}$/.test(oktal)) throw new Error('Drei Ziffern von 0 bis 7, z. B. 644.');
  return [...oktal].flatMap((z) => [4, 2, 1].map((w) => (Number(z) & w) !== 0));
}

/**
 * Symbolisches chmod anwenden, z. B. "u+x", "go-w", "a=r", "u+x,g-w". Ohne Wer-Angabe gilt a.
 */
export function chmodSymbolisch(bits, ausdruck) {
  const neu = [...bits];
  for (const teil of ausdruck.split(',')) {
    const m = /^([ugoa]*)([+\-=])([rwx]*)$/.exec(teil.trim());
    if (!m) throw new Error(`„${teil}“ verstehe ich nicht – Beispiel: u+x oder go-w.`);
    const wer = (m[1] || 'a').replace('a', 'ugo');
    for (const w of new Set(wer)) {
      const g = 'ugo'.indexOf(w);
      for (let i = 0; i < 3; i++) {
        const gesetzt = m[3].includes(RWX[i]);
        if (m[2] === '=') neu[g * 3 + i] = gesetzt;
        else if (gesetzt) neu[g * 3 + i] = m[2] === '+';
      }
    }
  }
  return neu;
}

// ---------- Softwaretest: Überdeckung ----------

/*
 * Rabattrechner mit Höchstrabatt. Zeilennummern gehören zum angezeigten Code.
 * Ausführbare Anweisungen: 2, 3, 4, 5, 6, 7, 8, 9. Entscheidungen: Zeile 3, 5, 7.
 */
export const RABATT_CODE = [
  'decimal Rabatt(decimal summe, bool stammkunde) {',
  '    var satz = 0m;',
  '    if (summe >= 100)',
  '        satz = 0.10m;',
  '    if (stammkunde)',
  '        satz += 0.05m;',
  '    if (satz > 0.12m)',
  '        satz = 0.12m;',
  '    return summe * (1 - satz);',
  '}',
];
export const ANWEISUNGEN = [2, 3, 4, 5, 6, 7, 8, 9];
export const ZWEIGE = ['3w', '3f', '5w', '5f', '7w', '7f'];

/** Führt den Rabattrechner aus und merkt sich besuchte Zeilen und Zweige. */
export function rabattMitSpur(summe, stammkunde) {
  const zeilen = new Set([2, 3]);
  const zweige = new Set();
  let satz = 0;
  if (summe >= 100) {
    zweige.add('3w');
    zeilen.add(4);
    satz = 0.1;
  } else zweige.add('3f');
  zeilen.add(5);
  if (stammkunde) {
    zweige.add('5w');
    zeilen.add(6);
    satz += 0.05;
  } else zweige.add('5f');
  zeilen.add(7);
  if (satz > 0.12) {
    zweige.add('7w');
    zeilen.add(8);
    satz = 0.12;
  } else zweige.add('7f');
  zeilen.add(9);
  return {ergebnis: Math.round(summe * (1 - satz) * 100) / 100, satz, zeilen, zweige};
}

export function ueberdeckung(tests) {
  const zeilen = new Set();
  const zweige = new Set();
  for (const t of tests) {
    const s = rabattMitSpur(t.summe, t.stammkunde);
    s.zeilen.forEach((z) => zeilen.add(z));
    s.zweige.forEach((z) => zweige.add(z));
  }
  return {
    zeilen,
    zweige,
    anweisung: Math.round((zeilen.size / ANWEISUNGEN.length) * 100),
    zweig: Math.round((zweige.size / ZWEIGE.length) * 100),
  };
}

// ---------- Softwaretest: Grenzwerte ----------

/** Spezifikation: gültig sind ganze Zahlen von 1 bis 99. Einige Implementierungen haben einen Fehler. */
export const IMPLEMENTIERUNGEN = [
  {code: 'menge >= 1 && menge <= 99', pruefe: (x) => x >= 1 && x <= 99, fehler: false},
  {code: 'menge > 1 && menge <= 99', pruefe: (x) => x > 1 && x <= 99, fehler: true},
  {code: 'menge >= 1 && menge < 99', pruefe: (x) => x >= 1 && x < 99, fehler: true},
  {code: 'menge >= 0 && menge <= 99', pruefe: (x) => x >= 0 && x <= 99, fehler: true},
  {code: 'menge >= 1 && menge <= 100', pruefe: (x) => x >= 1 && x <= 100, fehler: true},
  {code: 'menge >= 1 && menge <= 9', pruefe: (x) => x >= 1 && x <= 9, fehler: true},
];
export const SPEZIFIKATION = (x) => x >= 1 && x <= 99;

export function grenzwerte(min, max) {
  return {
    zweiWert: [min - 1, min, max, max + 1],
    dreiWert: [min - 1, min, min + 1, max - 1, max, max + 1],
  };
}

export function pruefeWerte(impl, werte) {
  return werte.map((x) => {
    const soll = SPEZIFIKATION(x);
    const ist = impl.pruefe(x);
    return {wert: x, soll, ist, gefunden: soll !== ist};
  });
}

// ---------- KI: Temperatur und Top-p ----------

/** Softmax mit Temperatur. T = 0 → immer das wahrscheinlichste Token (greedy). */
export function wahrscheinlichkeiten(logits, temperatur) {
  if (temperatur <= 0) {
    const max = Math.max(...logits);
    const i = logits.indexOf(max);
    return logits.map((_, k) => (k === i ? 1 : 0));
  }
  const skaliert = logits.map((l) => l / temperatur);
  const max = Math.max(...skaliert);
  const e = skaliert.map((s) => Math.exp(s - max));
  const summe = e.reduce((a, b) => a + b, 0);
  return e.map((x) => x / summe);
}

/** Top-p (Nucleus): nur die wahrscheinlichsten Tokens behalten, bis ihre Summe p erreicht, dann neu normieren. */
export function topP(p, schwelle) {
  const reihenfolge = p.map((w, i) => [w, i]).sort((a, b) => b[0] - a[0]);
  const behalten = new Set();
  let summe = 0;
  for (const [w, i] of reihenfolge) {
    behalten.add(i);
    summe += w;
    if (summe >= schwelle - 1e-12) break;
  }
  const neu = p.map((w, i) => (behalten.has(i) ? w : 0));
  const s = neu.reduce((a, b) => a + b, 0);
  return neu.map((w) => w / s);
}

export function ziehe(p, zufall) {
  let summe = 0;
  for (let i = 0; i < p.length; i++) {
    summe += p[i];
    if (zufall < summe) return i;
  }
  return p.findLastIndex((w) => w > 0);
}

/** Kleiner, reproduzierbarer Zufallsgenerator (mulberry32). */
export function zufallsquelle(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Performance: Warteschlange ----------

export function perzentil(werte, p) {
  const s = [...werte].sort((a, b) => a - b);
  const i = Math.ceil((p / 100) * s.length) - 1; // Nearest-Rank
  return s[Math.min(Math.max(i, 0), s.length - 1)];
}

/**
 * Warteschlangen-Simulation: Anfragen kommen zufällig (Poisson, rate pro Sekunde), werden von `worker`
 * parallelen Bearbeitern in Ankunftsreihenfolge bedient. Bedienzeit exponentialverteilt mit Mittelwert `bedienzeit` (ms).
 */
export function simuliereLast({rate, bedienzeit, worker, anzahl = 2000, seed = 1}) {
  const zufall = zufallsquelle(seed);
  const exp = (mittel) => -Math.log(1 - zufall()) * mittel;
  const frei = new Array(worker).fill(0); // Zeitpunkt, ab dem jeder Bearbeiter frei ist (ms)
  const antwortzeiten = [];
  let jetzt = 0;
  for (let n = 0; n < anzahl; n++) {
    jetzt += exp(1000 / rate);
    let k = 0;
    for (let j = 1; j < worker; j++) if (frei[j] < frei[k]) k = j;
    const start = Math.max(jetzt, frei[k]);
    const ende = start + exp(bedienzeit);
    frei[k] = ende;
    antwortzeiten.push(ende - jetzt);
  }
  const mittel = antwortzeiten.reduce((a, b) => a + b, 0) / anzahl;
  return {
    auslastung: (rate * bedienzeit) / 1000 / worker,
    antwortzeiten,
    mittel,
    p50: perzentil(antwortzeiten, 50),
    p95: perzentil(antwortzeiten, 95),
    p99: perzentil(antwortzeiten, 99),
    max: Math.max(...antwortzeiten),
  };
}

// ---------- Observability: Fehlerbudget ----------

/**
 * slo in Prozent (z. B. 99.5), zeitraum in Tagen, fehlerrate in Prozent (aktuell gemessen),
 * verbraucht = bisher verbrauchter Anteil des Budgets in Prozent.
 */
export function fehlerbudget({slo, zeitraum, anfragenProTag, fehlerrate, verbraucht = 0}) {
  const erlaubt = (100 - slo) / 100;
  const budgetMinuten = erlaubt * zeitraum * 24 * 60;
  const budgetAnfragen = erlaubt * zeitraum * anfragenProTag;
  const burnRate = erlaubt > 0 ? fehlerrate / 100 / erlaubt : Infinity;
  const rest = Math.max(0, 1 - verbraucht / 100);
  const tageBisLeer = burnRate > 0 ? (rest * zeitraum) / burnRate : Infinity;
  return {budgetMinuten, budgetAnfragen, burnRate, tageBisLeer, restAnfragen: rest * budgetAnfragen};
}
