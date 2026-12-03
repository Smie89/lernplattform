/*
 * Cloud-Kostenrechner: virtuelle Maschine gegen Serverless-Funktion.
 * Beispielpreise, angelehnt an übliche Listenpreise großer Anbieter – keine echten Tarife.
 */

export const PREISE = {
  vmProStunde: 0.1, // € für eine kleine VM (2 vCPU, 4 GB)
  vmAnfragenProSekunde: 200, // was eine solche VM bei 120 ms je Anfrage etwa bedienen kann
  proMioAufrufe: 0.2, // € je 1 Mio. Funktionsaufrufe
  proGbSekunde: 0.0000167, // € je GB-Sekunde Laufzeit
  freiAufrufe: 1_000_000, // Freikontingent pro Monat
  freiGbSekunden: 400_000,
  egressProGb: 0.09, // € je GB ausgehender Datenverkehr
  freiEgressGb: 100,
};

export const STUNDEN_MONAT = 730;
export const ARBEITSZEIT_STUNDEN = 10 * 22; // 10 Stunden an 22 Arbeitstagen

/** Kosten der Serverless-Variante pro Monat. */
export function serverless({aufrufe, dauerMs, speicherMb}, p = PREISE) {
  const gbSekunden = aufrufe * (dauerMs / 1000) * (speicherMb / 1024);
  const aufrufKosten = (Math.max(0, aufrufe - p.freiAufrufe) / 1_000_000) * p.proMioAufrufe;
  const laufzeitKosten = Math.max(0, gbSekunden - p.freiGbSekunden) * p.proGbSekunde;
  return {gesamt: aufrufKosten + laufzeitKosten, aufrufKosten, laufzeitKosten, gbSekunden};
}

/** Kosten der VM-Variante: genug VMs für die Spitzenlast, mindestens zwei für Ausfallsicherheit; Kapazität sinkt mit der Laufzeit je Anfrage. */
export function vm({aufrufe, dauerMs = 120, spitzenFaktor = 5, stunden = STUNDEN_MONAT, minimum = 2}, p = PREISE) {
  const mittel = aufrufe / (STUNDEN_MONAT * 3600);
  const kapazitaet = p.vmAnfragenProSekunde * (120 / dauerMs); // längere Anfragen: weniger pro Sekunde
  const anzahl = Math.max(minimum, Math.ceil((mittel * spitzenFaktor) / kapazitaet));
  return {gesamt: anzahl * stunden * p.vmProStunde, anzahl};
}

export function egress(gb, p = PREISE) {
  return Math.max(0, gb - p.freiEgressGb) * p.egressProGb;
}

/** Ab wie vielen Aufrufen pro Monat ist Serverless teurer als die VMs? (Bisektion) */
export function gleichstand(e, p = PREISE) {
  const diff = (n) => serverless({...e, aufrufe: n}, p).gesamt - vm({...e, aufrufe: n}, p).gesamt;
  let lo = 0;
  let hi = 1e10;
  if (diff(hi) < 0) return null;
  for (let i = 0; i < 80; i += 1) {
    const mitte = (lo + hi) / 2;
    if (diff(mitte) < 0) lo = mitte;
    else hi = mitte;
  }
  return hi;
}

/** Beispielpreise für ein Sprachmodell in € je 1 Mio. Token – nur zum Lernen, echte Preise je Modell beim Anbieter. */
export const KI_PREISE = {
  gross: {name: 'großes Modell', eingabe: 3, ausgabe: 15},
  mittel: {name: 'mittleres Modell', eingabe: 1, ausgabe: 5},
  klein: {name: 'kleines Modell', eingabe: 0.25, ausgabe: 1.25},
};

/**
 * Kosten eines KI-Dienstes nach Token. cacheAnteil: Anteil der Eingabe, der aus dem Prompt-Cache kommt
 * (zu cachePreis × Eingabepreis abgerechnet); batch: Stapelverarbeitung mit 50 % Rabatt.
 */
export function kiKosten({anfragenProTag, eingabeTokens, ausgabeTokens, preis, cacheAnteil = 0, cachePreis = 0.1, batch = false, tage = 30}) {
  const faktor = batch ? 0.5 : 1;
  const eingabeFaktor = (1 - cacheAnteil) + cacheAnteil * cachePreis;
  const eingabeTag = ((anfragenProTag * eingabeTokens) / 1e6) * preis.eingabe * eingabeFaktor * faktor;
  const ausgabeTag = ((anfragenProTag * ausgabeTokens) / 1e6) * preis.ausgabe * faktor;
  const tag = eingabeTag + ausgabeTag;
  return {eingabeTag, ausgabeTag, tag, monat: tag * tage, proAnfrage: anfragenProTag ? tag / anfragenProTag : 0};
}
