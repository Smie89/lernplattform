/*
 * Index-Simulation: Wann nutzt die Datenbank einen Index, und was kostet eine Abfrage?
 * Vereinfachtes Kostenmodell eines Abfrageplaners: Seiten lesen sequenziell (Scan) gegen gezielt (Index).
 */

export const ZEILEN_PRO_SEITE = 50;
export const FAN_OUT = 100; // Verweise pro Indexseite (B-Baum)
export const MS_SEQUENZIELL = 0.02; // ms pro Seite beim Durchlesen
export const MS_GEZIELT = 0.1; // ms pro Seite beim gezielten Zugriff

export const INDIZES = {
  kunde: {name: 'idx_kunde', spalten: ['kunde_id']},
  datum: {name: 'idx_datum', spalten: ['datum']},
  status: {name: 'idx_status', spalten: ['status']},
  kundeDatum: {name: 'idx_kunde_datum', spalten: ['kunde_id', 'datum']},
};

// bedingungen: [{spalte, art: '=' | 'bereich', anteil, funktion?}]; anteil = Selektivität der Bedingung
export const ABFRAGEN = {
  kunde: {sql: 'WHERE kunde_id = 42', bedingungen: [{spalte: 'kunde_id', art: '=', anteil: null}]},
  tage: {sql: "WHERE datum BETWEEN '2026-11-01' AND '2026-11-02'", bedingungen: [{spalte: 'datum', art: 'bereich', anteil: 2 / 1095}]},
  monat: {sql: "WHERE datum BETWEEN '2026-11-01' AND '2026-11-30'", bedingungen: [{spalte: 'datum', art: 'bereich', anteil: 30 / 1095}]},
  status: {sql: "WHERE status = 'offen'", bedingungen: [{spalte: 'status', art: '=', anteil: 0.25}]},
  funktion: {sql: "WHERE strftime('%Y', datum) = '2026'", bedingungen: [{spalte: 'datum', art: '=', anteil: 1 / 3, funktion: true}]},
  kombi: {sql: "WHERE kunde_id = 42 AND datum >= '2026-01-01'", bedingungen: [{spalte: 'kunde_id', art: '=', anteil: null}, {spalte: 'datum', art: 'bereich', anteil: 1 / 3}]},
  nurDatumTag: {sql: "WHERE datum = '2026-11-02'", bedingungen: [{spalte: 'datum', art: '=', anteil: 1 / 1095}]},
};

/** Jeder Kunde hat im Mittel 20 Bestellungen. */
function anteil(b, n) {
  if (b.anteil !== null) return b.anteil;
  return Math.min(1, 20 / n);
}

export function baumHoehe(n) {
  return Math.max(1, Math.ceil(Math.log(Math.max(n, 2)) / Math.log(FAN_OUT)));
}

/** Wie viele führende Spalten eines Index die Abfrage nutzen kann (Linkspräfix-Regel). */
export function nutzbareSpalten(index, abfrage) {
  let k = 0;
  for (const spalte of index.spalten) {
    const b = abfrage.bedingungen.find((x) => x.spalte === spalte && !x.funktion);
    if (!b) break;
    k += 1;
    if (b.art === 'bereich') break; // nach einem Bereich kann der Index nicht weiter eingrenzen
  }
  return k;
}

/**
 * Plan für eine Abfrage. aktiv: Schlüssel aus INDIZES.
 * Ergebnis: {plan, treffer, zeilenGelesen, seiten, ms, index, kandidaten}
 */
export function planen(abfrageName, aktiv, n) {
  const abfrage = ABFRAGEN[abfrageName];
  const gesamtAnteil = abfrage.bedingungen.reduce((p, b) => p * anteil(b, n), 1);
  const treffer = Math.max(0, Math.round(n * gesamtAnteil));
  const scanSeiten = Math.ceil(n / ZEILEN_PRO_SEITE);
  const scan = {plan: 'SCAN bestellungen', zeilenGelesen: n, seiten: scanSeiten, ms: scanSeiten * MS_SEQUENZIELL, index: null};

  const kandidaten = [];
  for (const key of aktiv) {
    const idx = INDIZES[key];
    const k = nutzbareSpalten(idx, abfrage);
    if (k === 0) continue;
    const genutzt = idx.spalten.slice(0, k);
    const anteilIdx = abfrage.bedingungen.filter((b) => genutzt.includes(b.spalte)).reduce((p, b) => p * anteil(b, n), 1);
    const zeilen = Math.max(1, Math.round(n * anteilIdx));
    const seiten = baumHoehe(n) + Math.ceil(zeilen / FAN_OUT) + zeilen; // Baum hinab, Blätter entlang, je Treffer eine Tabellenseite
    const bedingung = genutzt.map((s) => `${s}${abfrage.bedingungen.find((b) => b.spalte === s).art === 'bereich' ? '>?' : '=?'}`).join(' AND ');
    kandidaten.push({key, plan: `SEARCH bestellungen USING INDEX ${idx.name} (${bedingung})`, zeilenGelesen: zeilen, seiten, ms: seiten * MS_GEZIELT, index: key});
  }
  const bester = [scan, ...kandidaten].sort((a, b) => a.ms - b.ms)[0];
  return {...bester, treffer, kandidaten, scan};
}

/** Zusatzaufwand pro INSERT: jede Indexstruktur muss mitgepflegt werden. */
export function insertKosten(aktiv, n) {
  return 1 + aktiv.length * baumHoehe(n);
}
