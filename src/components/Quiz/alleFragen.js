// Alle Fragen aller Lektionen – der fragen-loader ergänzt Lektion, Bereich und Seite.
// Gemeinsam genutzt von Wiederholen, Karteikarten und Lernstatistik.
const kontext = require.context('../../../docs', true, /\.fragen\.yaml$/);

export const ALLE_FRAGEN = (() => {
  const gesehen = new Map();
  for (const schluessel of kontext.keys()) {
    for (const frage of kontext(schluessel).default) gesehen.set(frage.id, frage);
  }
  return [...gesehen.values()];
})();

export const BEREICHE = [...new Set(ALLE_FRAGEN.map((f) => f.bereich))];

/** Lektionen eines Bereichs in Reihenfolge des ersten Auftretens: [{seite, lektion}] */
export function lektionenVon(bereich) {
  const liste = new Map();
  for (const f of ALLE_FRAGEN) if (f.bereich === bereich && !liste.has(f.seite)) liste.set(f.seite, f.lektion);
  return [...liste].map(([seite, lektion]) => ({seite, lektion}));
}

export function zufaellig(liste, anzahl = liste.length) {
  const kopie = [...liste];
  for (let i = kopie.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [kopie[i], kopie[j]] = [kopie[j], kopie[i]];
  }
  return kopie.slice(0, anzahl);
}
