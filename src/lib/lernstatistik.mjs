/*
 * Lernstatistik und Karteikarten – reine Funktionen ohne Browserzugriff.
 *
 * Fortschritt je Frage (siehe src/components/Quiz/fortschritt.js):
 *   {richtig, falsch, zuletzt, zuletztRichtig, stufe, faellig}
 * Aktivität je Tag (lernplattform.aktivitaet.v1):
 *   {"2026-12-03": {richtig: 12, falsch: 3}}
 */

export const AKTIVITAET_KEY = 'lernplattform.aktivitaet.v1';
export const MIN_BEANTWORTET = 3; // erst ab so vielen beantworteten Fragen gilt eine Lektion als bewertbar

/** Lokales Datum als YYYY-MM-DD (nicht UTC – sonst zählt 0:30 Uhr zum Vortag). */
export function tagesSchluessel(datum) {
  const d = new Date(datum);
  const zwei = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
}

export function aktivitaetErfassen(aktivitaet, korrekt, jetzt = new Date()) {
  const tag = tagesSchluessel(jetzt);
  const eintrag = aktivitaet[tag] ?? {richtig: 0, falsch: 0};
  return {...aktivitaet, [tag]: {...eintrag, [korrekt ? 'richtig' : 'falsch']: eintrag[korrekt ? 'richtig' : 'falsch'] + 1}};
}

/** Die letzten `tage` Tage bis heute, ältester zuerst. */
export function aktivitaetVerlauf(aktivitaet, jetzt = new Date(), tage = 28) {
  const liste = [];
  for (let i = tage - 1; i >= 0; i -= 1) {
    const d = new Date(jetzt);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const tag = tagesSchluessel(d);
    const e = aktivitaet?.[tag] ?? {richtig: 0, falsch: 0};
    liste.push({tag, richtig: e.richtig, falsch: e.falsch, gesamt: e.richtig + e.falsch});
  }
  return liste;
}

/** Lerntage in Folge, die heute oder gestern enden. */
export function serie(aktivitaet, jetzt = new Date()) {
  const aktiv = (d) => {
    const e = aktivitaet?.[tagesSchluessel(d)];
    return Boolean(e) && e.richtig + e.falsch > 0;
  };
  const d = new Date(jetzt);
  d.setHours(12, 0, 0, 0);
  if (!aktiv(d)) d.setDate(d.getDate() - 1);
  let n = 0;
  while (aktiv(d)) {
    n += 1;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

/** Zwei Aktivitätsprotokolle zusammenführen: je Tag der höhere Wert (dieselbe Übertragung zweimal zählt nicht doppelt). */
export function aktivitaetZusammenfuehren(lokal = {}, fremd = {}) {
  const ergebnis = {...lokal};
  for (const [tag, e] of Object.entries(fremd ?? {})) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tag) || !e) continue;
    const l = ergebnis[tag] ?? {richtig: 0, falsch: 0};
    ergebnis[tag] = {richtig: Math.max(l.richtig, e.richtig ?? 0), falsch: Math.max(l.falsch, e.falsch ?? 0)};
  }
  return ergebnis;
}

function leer() {
  return {gesamt: 0, beantwortet: 0, richtig: 0, falsch: 0, sicher: 0, faellig: 0, zuletztFalsch: 0};
}

function hinzufuegen(z, eintrag, hilfen, jetzt) {
  z.gesamt += 1;
  if (!eintrag) return;
  z.beantwortet += 1;
  z.richtig += eintrag.richtig ?? 0;
  z.falsch += eintrag.falsch ?? 0;
  if (hilfen.stufe(eintrag) >= 3) z.sicher += 1;
  if (hilfen.istFaellig(eintrag, jetzt)) z.faellig += 1;
  if (!eintrag.zuletztRichtig) z.zuletztFalsch += 1;
}

/** Trefferquote aller Antworten, null wenn noch nichts beantwortet. */
export function quote(z) {
  const n = z.richtig + z.falsch;
  return n === 0 ? null : z.richtig / n;
}

/**
 * Statistik über alle Fragen.
 * hilfen: {istFaellig(eintrag, jetzt), stufe(eintrag)} – aus dem Wiederholungsplan.
 */
export function statistik(fragen, fortschritt, hilfen, jetzt = new Date()) {
  const gesamt = leer();
  const bereiche = new Map();
  const lektionen = new Map();
  const themen = new Map();
  for (const f of fragen) {
    const e = fortschritt?.[f.id];
    hinzufuegen(gesamt, e, hilfen, jetzt);
    if (!bereiche.has(f.bereich)) bereiche.set(f.bereich, {name: f.bereich, ...leer()});
    hinzufuegen(bereiche.get(f.bereich), e, hilfen, jetzt);
    const lk = f.seite || f.lektion;
    if (!lektionen.has(lk)) lektionen.set(lk, {name: f.lektion, seite: f.seite, bereich: f.bereich, ...leer()});
    hinzufuegen(lektionen.get(lk), e, hilfen, jetzt);
    for (const t of f.tags ?? []) {
      if (!themen.has(t)) themen.set(t, {name: t, ...leer()});
      hinzufuegen(themen.get(t), e, hilfen, jetzt);
    }
  }
  const mitQuote = (z) => ({...z, quote: quote(z)});
  const schwach = (liste) =>
    liste
      .map(mitQuote)
      .filter((z) => z.beantwortet >= MIN_BEANTWORTET && z.quote !== null && z.quote < 0.8)
      .sort((a, b) => a.quote - b.quote || b.zuletztFalsch - a.zuletztFalsch);

  const schwierigste = fragen
    .map((f) => ({frage: f, e: fortschritt?.[f.id]}))
    .filter(({e}) => e && e.falsch > 0)
    .sort((a, b) => b.e.falsch - a.e.falsch || Number(a.e.zuletztRichtig) - Number(b.e.zuletztRichtig) || a.e.richtig - b.e.richtig)
    .map(({frage, e}) => ({frage, falsch: e.falsch, richtig: e.richtig, zuletztRichtig: Boolean(e.zuletztRichtig)}));

  return {
    gesamt: mitQuote(gesamt),
    bereiche: [...bereiche.values()].map(mitQuote),
    lektionen: [...lektionen.values()].map(mitQuote),
    schwacheLektionen: schwach([...lektionen.values()]),
    schwacheThemen: schwach([...themen.values()]),
    schwierigste,
  };
}

// ---------- Karteikarten ----------

/** Rückseite einer Karteikarte: die richtige Antwort, je nach Fragetyp aufbereitet. */
export function rueckseite(frage) {
  const richtig = frage.richtig ?? [];
  switch (frage.typ) {
    case 'wahr-falsch':
      return {art: 'text', text: richtig[0] === 0 ? 'Wahr' : 'Falsch'};
    case 'single':
    case 'multiple':
      return {art: 'liste', eintraege: richtig.map((i) => String(frage.optionen[i]))};
    case 'reihenfolge':
      return {art: 'nummeriert', eintraege: (frage.elemente ?? []).map(String)};
    case 'zuordnen':
      return {art: 'paare', paare: (frage.paare ?? []).map(([a, b]) => [String(a), String(b)])};
    case 'lueckentext': {
      const teile = String(frage.text).replace(/\n+$/, '').split('___');
      const luecken = (frage.luecken ?? []).map((l) => String(Array.isArray(l) ? l[0] : l));
      return {art: 'lueckentext', teile, luecken, code: Boolean(frage.sprache)};
    }
    case 'fehler-finden': {
      const zeilen = String(frage.code).replace(/\n+$/, '').split('\n');
      return {art: 'code', zeilen, markiert: richtig, sprache: frage.sprache || 'text'};
    }
    default:
      return {art: 'text', text: '–'};
  }
}

/** Vorderseite: Frage plus nötiger Kontext (Code, Lückentext mit Lücken, Begriffe zum Zuordnen). */
export function vorderseite(frage) {
  switch (frage.typ) {
    case 'lueckentext':
      return {frage: frage.frage, zusatz: {art: 'lueckentext', text: String(frage.text).replace(/\n+$/, ''), code: Boolean(frage.sprache)}};
    case 'fehler-finden':
      return {frage: frage.frage, zusatz: {art: 'code', text: String(frage.code).replace(/\n+$/, '')}};
    case 'zuordnen':
      return {frage: frage.frage, zusatz: {art: 'begriffe', eintraege: (frage.paare ?? []).map(([a]) => String(a))}};
    case 'single':
    case 'multiple':
      return {frage: frage.frage, zusatz: {art: 'optionen', eintraege: (frage.optionen ?? []).map(String)}};
    case 'reihenfolge':
      return {frage: frage.frage, zusatz: {art: 'begriffe', eintraege: [...(frage.elemente ?? [])].map(String).sort((a, b) => a.localeCompare(b, 'de'))}};
    default:
      return {frage: frage.frage, zusatz: null};
  }
}
