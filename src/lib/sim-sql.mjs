/*
 * Zwei gleichzeitige SQL-Sitzungen mit Isolationsstufen – vereinfachtes Modell nach dem Vorbild von PostgreSQL:
 * Snapshots (MVCC) für REPEATABLE READ und SERIALIZABLE, Zeilensperren beim Schreiben,
 * Serialisierungsfehler bei gleichzeitigen Änderungen. READ UNCOMMITTED zeigt das Lehrbuchverhalten (Dirty Read).
 */

export const STUFEN = [
  ['RU', 'Read Uncommitted'],
  ['RC', 'Read Committed'],
  ['RR', 'Repeatable Read'],
  ['SER', 'Serializable'],
];

export const SZENARIEN = {
  lostUpdate: {
    titel: 'Lost Update',
    start: {bestand: 4},
    einheit: 'bestand',
    schritte: [
      {tx: 'A', op: 'select', zeilen: ['bestand'], sql: 'SELECT bestand FROM produkt WHERE id = 7;'},
      {tx: 'B', op: 'select', zeilen: ['bestand'], sql: 'SELECT bestand FROM produkt WHERE id = 7;'},
      {tx: 'A', op: 'update', zeile: 'bestand', wert: ({gelesen}) => gelesen.bestand - 1, sql: '-- Programm rechnet: gelesen − 1\nUPDATE produkt SET bestand = 3 WHERE id = 7;'},
      {tx: 'B', op: 'update', zeile: 'bestand', wert: ({gelesen}) => gelesen.bestand - 1, sql: '-- Programm rechnet: gelesen − 1\nUPDATE produkt SET bestand = 3 WHERE id = 7;'},
      {tx: 'A', op: 'commit', sql: 'COMMIT;'},
      {tx: 'B', op: 'commit', sql: 'COMMIT;'},
    ],
    bewerte: (daten, txs) => {
      const verkauft = ['A', 'B'].filter((t) => txs[t].status === 'committed').length;
      const soll = 4 - verkauft;
      if (daten.bestand !== soll) return ['gefahr', `Bestand ${daten.bestand}, aber ${verkauft} Verkäufe wurden bestätigt – richtig wäre ${soll}. Ein Update ist verloren gegangen.`];
      return ['ok', `Bestand ${daten.bestand} – stimmt. Die Datenbank hat B abgebrochen, statt einen Verkauf zu verschlucken. Die Anwendung muss B jetzt wiederholen (Retry).`];
    },
  },
  atomar: {
    titel: 'Atomares UPDATE',
    start: {bestand: 4},
    schritte: [
      {tx: 'A', op: 'update', zeile: 'bestand', wert: ({aktuell}) => aktuell.bestand - 1, sql: 'UPDATE produkt SET bestand = bestand - 1 WHERE id = 7;'},
      {tx: 'B', op: 'update', zeile: 'bestand', wert: ({aktuell}) => aktuell.bestand - 1, sql: 'UPDATE produkt SET bestand = bestand - 1 WHERE id = 7;'},
      {tx: 'A', op: 'commit', sql: 'COMMIT;'},
      {tx: 'B', op: 'commit', sql: 'COMMIT;'},
    ],
    bewerte: (daten, txs) => {
      const verkauft = ['A', 'B'].filter((t) => txs[t].status === 'committed').length;
      if (daten.bestand === 4 - verkauft && verkauft === 2) return ['ok', `Bestand ${daten.bestand} – beide Verkäufe zählen. Die Datenbank rechnet selbst mit dem aktuellen Wert; B hat nur kurz auf die Sperre gewartet.`];
      if (daten.bestand === 4 - verkauft) return ['warnung', `Bestand ${daten.bestand} – richtig, aber B wurde abgebrochen und muss wiederholt werden. Auf dieser Stufe gilt jede gleichzeitige Änderung als Konflikt.`];
      return ['gefahr', `Bestand ${daten.bestand} – falsch.`];
    },
  },
  dirtyRead: {
    titel: 'Dirty Read',
    start: {preis: 10},
    schritte: [
      {tx: 'A', op: 'update', zeile: 'preis', wert: () => 0, sql: "UPDATE produkt SET preis = 0 WHERE id = 7; -- Tippfehler"},
      {tx: 'B', op: 'select', zeilen: ['preis'], sql: 'SELECT preis FROM produkt WHERE id = 7;'},
      {tx: 'A', op: 'rollback', sql: 'ROLLBACK;'},
      {tx: 'B', op: 'select', zeilen: ['preis'], sql: 'SELECT preis FROM produkt WHERE id = 7;'},
      {tx: 'B', op: 'commit', sql: 'COMMIT;'},
    ],
    bewerte: (daten, txs, log) => {
      const gesehen = log.filter((l) => l.tx === 'B' && l.werte).map((l) => l.werte.preis);
      if (gesehen.includes(0)) return ['gefahr', 'B hat den Preis 0 gelesen – einen Wert, den es nie gegeben hat, weil A zurückgerollt hat. Hätte B damit eine Rechnung geschrieben …'];
      return ['ok', 'B hat nur bestätigte Werte gesehen (10). Unbestätigte Änderungen anderer bleiben unsichtbar.'];
    },
  },
  nonRepeatable: {
    titel: 'Non-repeatable Read',
    start: {bestand: 4},
    schritte: [
      {tx: 'A', op: 'select', zeilen: ['bestand'], sql: 'SELECT bestand FROM produkt WHERE id = 7; -- Bericht, Teil 1'},
      {tx: 'B', op: 'update', zeile: 'bestand', wert: () => 2, sql: 'UPDATE produkt SET bestand = 2 WHERE id = 7;'},
      {tx: 'B', op: 'commit', sql: 'COMMIT;'},
      {tx: 'A', op: 'select', zeilen: ['bestand'], sql: 'SELECT bestand FROM produkt WHERE id = 7; -- Bericht, Teil 2'},
      {tx: 'A', op: 'commit', sql: 'COMMIT;'},
    ],
    bewerte: (daten, txs, log) => {
      const gesehen = log.filter((l) => l.tx === 'A' && l.werte).map((l) => l.werte.bestand);
      if (new Set(gesehen).size > 1) return ['warnung', `A hat innerhalb einer Transaktion ${gesehen.join(' und dann ')} gelesen. Teil 1 und Teil 2 des Berichts passen nicht zusammen.`];
      return ['ok', `A hat beide Male ${gesehen[0]} gelesen – die Transaktion arbeitet mit einem festen Schnappschuss. Bs Änderung ist trotzdem gespeichert (Bestand jetzt ${daten.bestand}).`];
    },
  },
  writeSkew: {
    titel: 'Write Skew',
    start: {arzt1: 1, arzt2: 1},
    schritte: [
      {tx: 'A', op: 'select', zeilen: ['arzt1', 'arzt2'], sql: 'SELECT count(*) FROM dienst WHERE bereit; -- Regel: mindestens einer'},
      {tx: 'B', op: 'select', zeilen: ['arzt1', 'arzt2'], sql: 'SELECT count(*) FROM dienst WHERE bereit;'},
      {tx: 'A', op: 'update', zeile: 'arzt1', wert: () => 0, sql: "UPDATE dienst SET bereit = false WHERE arzt = 'Ada'; -- 2 > 1, also darf ich"},
      {tx: 'B', op: 'update', zeile: 'arzt2', wert: () => 0, sql: "UPDATE dienst SET bereit = false WHERE arzt = 'Ben'; -- 2 > 1, also darf ich"},
      {tx: 'A', op: 'commit', sql: 'COMMIT;'},
      {tx: 'B', op: 'commit', sql: 'COMMIT;'},
    ],
    bewerte: (daten) => {
      if (daten.arzt1 + daten.arzt2 === 0) return ['gefahr', 'Niemand hat Bereitschaft! Jede Transaktion hat für sich richtig geprüft, aber zusammen verletzen sie die Regel. Sie haben verschiedene Zeilen geändert – deshalb gab es keine Sperre und keinen Konflikt.'];
      return ['ok', 'Die Regel hält: Die Datenbank hat erkannt, dass die beiden Transaktionen nacheinander nicht zu diesem Ergebnis geführt hätten, und eine abgebrochen.'];
    },
  },
};

function neueTx(stufe) {
  return {stufe, status: 'aktiv', snapshot: null, snapshotVersion: null, schreibt: {}, liest: new Set(), gelesen: {}, wartet: null};
}

export function start(szenario, stufe) {
  const s = SZENARIEN[szenario];
  const versionen = Object.fromEntries(Object.keys(s.start).map((k) => [k, 0]));
  return {
    szenario,
    daten: {...s.start},
    versionen,
    version: 0,
    sperren: {},
    txs: {A: neueTx(stufe), B: neueTx(stufe)},
    abgeschlossen: [],
    log: [],
    position: 0,
  };
}

const anderer = (tx) => (tx === 'A' ? 'B' : 'A');
const kopie = (z) => ({
  ...z,
  daten: {...z.daten},
  versionen: {...z.versionen},
  sperren: {...z.sperren},
  txs: Object.fromEntries(Object.entries(z.txs).map(([k, t]) => [k, {...t, schreibt: {...t.schreibt}, liest: new Set(t.liest), gelesen: {...t.gelesen}}])),
  abgeschlossen: [...z.abgeschlossen],
  log: [...z.log],
});

function snapshotNehmen(z, t) {
  if (t.snapshot === null) {
    t.snapshot = {...z.daten};
    t.snapshotVersion = z.version;
  }
}

function sichtbar(z, name, zeile) {
  const t = z.txs[name];
  if (zeile in t.schreibt) return t.schreibt[zeile];
  if (t.stufe === 'RU') {
    const o = z.txs[anderer(name)];
    if (o.status === 'aktiv' && zeile in o.schreibt) return o.schreibt[zeile];
  }
  if (t.stufe === 'RR' || t.stufe === 'SER') return t.snapshot[zeile];
  return z.daten[zeile];
}

function abbrechen(z, name, meldung) {
  const t = z.txs[name];
  t.status = 'abgebrochen';
  t.schreibt = {};
  for (const [zeile, inhaber] of Object.entries(z.sperren)) if (inhaber === name) delete z.sperren[zeile];
  return meldung;
}

function fuehreUpdateAus(z, name, schritt) {
  const t = z.txs[name];
  const zeile = schritt.zeile;
  if ((t.stufe === 'RR' || t.stufe === 'SER') && z.versionen[zeile] > t.snapshotVersion) {
    abbrechen(z, name);
    return {art: 'fehler', ausgabe: 'ERROR: could not serialize access due to concurrent update\n→ Transaktion abgebrochen, Anwendung muss sie wiederholen.'};
  }
  const aktuell = {...z.daten, ...t.schreibt};
  const neu = schritt.wert({gelesen: t.gelesen, aktuell});
  t.schreibt[zeile] = neu;
  z.sperren[zeile] = name;
  return {art: 'ok', ausgabe: `UPDATE 1 (${zeile} = ${neu}, Zeile gesperrt bis COMMIT/ROLLBACK)`};
}

function freigeben(z, name) {
  for (const [zeile, inhaber] of Object.entries(z.sperren)) if (inhaber === name) delete z.sperren[zeile];
  const o = anderer(name);
  const wartend = z.txs[o].wartet;
  if (wartend) {
    z.txs[o].wartet = null;
    const r = fuehreUpdateAus(z, o, wartend);
    z.log.push({tx: o, sql: '… Sperre frei, UPDATE läuft weiter', ...r});
  }
}

/** Führt den nächsten Schritt aus und gibt den neuen Zustand zurück. */
export function weiter(zustand) {
  const s = SZENARIEN[zustand.szenario];
  if (zustand.position >= s.schritte.length) return zustand;
  const z = kopie(zustand);
  const schritt = s.schritte[z.position];
  z.position += 1;
  const name = schritt.tx;
  const t = z.txs[name];
  const eintrag = {tx: name, sql: schritt.sql};

  if (t.status === 'abgebrochen') {
    z.log.push({...eintrag, art: schritt.op === 'commit' || schritt.op === 'rollback' ? 'info' : 'fehler', ausgabe: schritt.op === 'commit' || schritt.op === 'rollback' ? 'ROLLBACK – die Transaktion war bereits abgebrochen.' : 'ERROR: current transaction is aborted'});
    return z;
  }

  if (schritt.op === 'select') {
    snapshotNehmen(z, t);
    const werte = {};
    for (const zeile of schritt.zeilen) {
      werte[zeile] = sichtbar(z, name, zeile);
      t.liest.add(zeile);
    }
    t.gelesen = {...t.gelesen, ...werte};
    const anzeige = schritt.zeilen.length > 1 ? `count = ${Object.values(werte).reduce((a, b) => a + b, 0)}` : `${schritt.zeilen[0]} = ${werte[schritt.zeilen[0]]}`;
    z.log.push({...eintrag, art: 'ok', ausgabe: anzeige, werte});
    return z;
  }

  if (schritt.op === 'update') {
    snapshotNehmen(z, t);
    const inhaber = z.sperren[schritt.zeile];
    if (inhaber && inhaber !== name) {
      t.wartet = schritt;
      z.log.push({...eintrag, art: 'warte', ausgabe: `⏳ wartet – ${inhaber} hält die Sperre auf dieser Zeile`});
      return z;
    }
    z.log.push({...eintrag, ...fuehreUpdateAus(z, name, schritt)});
    return z;
  }

  if (schritt.op === 'rollback') {
    t.status = 'rolledback';
    t.schreibt = {};
    z.log.push({...eintrag, art: 'info', ausgabe: 'ROLLBACK – alle Änderungen verworfen'});
    freigeben(z, name);
    return z;
  }

  // commit
  if (t.stufe === 'SER') {
    const konflikt = z.abgeschlossen.find(
      (u) => u.version > t.snapshotVersion && Object.keys(u.schreibt).some((r) => t.liest.has(r)) && Object.keys(t.schreibt).some((r) => u.liest.has(r)),
    );
    if (konflikt) {
      abbrechen(z, name);
      z.log.push({...eintrag, art: 'fehler', ausgabe: 'ERROR: could not serialize access due to read/write dependencies among transactions\n→ Transaktion abgebrochen, Anwendung muss sie wiederholen.'});
      return z;
    }
  }
  z.version += 1;
  for (const [zeile, wert] of Object.entries(t.schreibt)) {
    z.daten[zeile] = wert;
    z.versionen[zeile] = z.version;
  }
  z.abgeschlossen.push({name, version: z.version, schreibt: {...t.schreibt}, liest: new Set(t.liest)});
  t.status = 'committed';
  z.log.push({...eintrag, art: 'ok', ausgabe: 'COMMIT'});
  freigeben(z, name);
  return z;
}

export function fertig(z) {
  return z.position >= SZENARIEN[z.szenario].schritte.length;
}

export function spiele(szenario, stufe) {
  let z = start(szenario, stufe);
  while (!fertig(z)) z = weiter(z);
  return z;
}

export function bewertung(z) {
  return SZENARIEN[z.szenario].bewerte(z.daten, z.txs, z.log);
}
