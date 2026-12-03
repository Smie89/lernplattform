/*
 * Betriebswirtschaft für Meister Teil III: Stundenverrechnungssatz und Angebotskalkulation.
 * Vereinfachtes Zuschlagsschema, wie es in Vorbereitungskursen gerechnet wird.
 */

export const UMSATZSTEUER = 0.19;

/**
 * Stundenverrechnungssatz.
 * e: {lohn (€/h), lohnzusatz (Anteil, z. B. 0.75), gemeinkosten (Anteil auf Lohnkosten), produktiv (Anteil verrechenbarer Stunden), gewinn (Anteil)}
 */
export function stundensatz({lohn, lohnzusatz, gemeinkosten, produktiv, gewinn}) {
  const lohnkosten = lohn * (1 + lohnzusatz); // je bezahlter Stunde
  const mitGemeinkosten = lohnkosten * (1 + gemeinkosten);
  const selbstkosten = mitGemeinkosten / produktiv; // je verrechenbarer Stunde
  const netto = selbstkosten * (1 + gewinn);
  return {
    lohnkosten,
    mitGemeinkosten,
    selbstkosten,
    netto,
    brutto: netto * (1 + UMSATZSTEUER),
    anteile: {
      lohn: lohn / produktiv,
      lohnzusatz: (lohnkosten - lohn) / produktiv,
      gemeinkosten: (mitGemeinkosten - lohnkosten) / produktiv,
      gewinn: netto - selbstkosten,
    },
  };
}

/** Angebot: Arbeitsstunden × Satz plus Material mit Zuschlag. */
export function angebot({stunden, satz, materialEk, materialzuschlag}) {
  const lohnanteil = stunden * satz;
  const material = materialEk * (1 + materialzuschlag);
  const netto = lohnanteil + material;
  const ust = netto * UMSATZSTEUER;
  return {lohnanteil, material, netto, ust, brutto: netto + ust};
}

/** Steuerermäßigung für Handwerkerleistungen (§ 35a EStG): 20 % der Arbeitskosten inkl. USt, höchstens 1 200 € im Jahr. */
export function handwerkerbonus(arbeitskostenBrutto) {
  return Math.min(1200, arbeitskostenBrutto * 0.2);
}
