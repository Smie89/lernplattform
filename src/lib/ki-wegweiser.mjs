/*
 * Zwei kleine Entscheidungshilfen für den KI-Bereich:
 * 1. Welcher Erweiterungsmechanismus von Claude Code passt zu einem Bedarf?
 * 2. Welche KI-Rolle passt zu den eigenen Interessen und Vorkenntnissen?
 */

/** Mechanismen von Claude Code mit Kurzbeschreibung. */
export const MECHANISMEN = {
  claudemd: {name: 'CLAUDE.md', kurz: 'Dauerhafte Projektregeln, die in jeder Sitzung gelten: Befehle, Konventionen, Stolperfallen.'},
  skill: {name: 'Skill', kurz: 'Anleitung mit optionalen Skripten, die Claude nur bei Bedarf lädt – oder du rufst sie mit /name auf.'},
  hook: {name: 'Hook', kurz: 'Befehl, den Claude Code bei einem Ereignis immer ausführt – deterministisch, nicht verhandelbar.'},
  mcp: {name: 'MCP-Server', kurz: 'Verbindung zu einem externen System (Jira, Datenbank, Browser) mit eigenen Werkzeugen.'},
  subagent: {name: 'Subagent', kurz: 'Eigener Helfer mit eigenem Kontext und eigenen Rechten für abgegrenzte Teilaufgaben.'},
  plugin: {name: 'Plugin', kurz: 'Paket aus Skills, Subagents, Hooks und MCP-Servern zum Teilen mit dem Team.'},
  prompt: {name: 'Einfach im Prompt sagen', kurz: 'Einmaliger Wunsch – dafür braucht es keine dauerhafte Erweiterung.'},
};

/**
 * Bedarf → Empfehlung. Antworten:
 *  dauer: 'einmal' | 'immer'
 *  art: 'wissen' | 'ablauf' | 'zwang' | 'extern' | 'teilaufgabe'
 *  teilen: boolean (mit dem Team / anderen Projekten teilen)
 */
export function empfehleMechanismus({dauer, art, teilen = false}) {
  if (dauer === 'einmal' && art !== 'extern') return ergebnis('prompt', [], 'Für einen einmaligen Wunsch reicht eine klare Anweisung im Gespräch.');
  let haupt;
  let grund;
  switch (art) {
    case 'zwang':
      haupt = 'hook';
      grund = 'Was garantiert passieren muss (z. B. nach jeder Änderung formatieren, gefährliche Befehle blockieren), gehört in einen Hook. Anweisungen in CLAUDE.md oder Skills sind Bitten an das Modell, keine Garantie.';
      break;
    case 'extern':
      haupt = 'mcp';
      grund = 'Für den Zugriff auf ein anderes System braucht Claude Werkzeuge – die liefert ein MCP-Server.';
      break;
    case 'teilaufgabe':
      haupt = 'subagent';
      grund = 'Eine abgegrenzte, umfangreiche Teilaufgabe (z. B. Code-Review, Testfälle suchen) läuft am besten in einem eigenen Kontext, damit das Hauptgespräch nicht vollläuft.';
      break;
    case 'ablauf':
      haupt = 'skill';
      grund = 'Ein wiederkehrender Ablauf mit Schritten und vielleicht Skripten ist ein Skill: Er kostet keinen Platz, solange er nicht gebraucht wird.';
      break;
    default:
      haupt = 'claudemd';
      grund = 'Kurzes Wissen, das in jeder Sitzung gelten soll, gehört in die CLAUDE.md – knapp halten, sie wird immer mitgeladen.';
  }
  const zusatz = teilen && haupt !== 'claudemd' ? ['plugin'] : [];
  if (teilen && haupt === 'claudemd') grund += ' Die CLAUDE.md im Projekt wird mit eingecheckt und gilt damit für alle im Team.';
  return ergebnis(haupt, zusatz, grund);
}

function ergebnis(haupt, zusatz, grund) {
  return {haupt, zusatz, grund};
}

/** KI-Rollen mit Profil: Gewicht je Interesse 0–3. */
export const ROLLEN = {
  tester: {name: 'KI-Tester / AI Quality Engineer', profil: {testen: 3, programmieren: 2, daten: 1, recht: 1, sicherheit: 1, produkt: 1}},
  engineer: {name: 'AI Engineer', profil: {testen: 1, programmieren: 3, daten: 2, recht: 0, sicherheit: 1, produkt: 1}},
  mlops: {name: 'MLOps / LLMOps Engineer', profil: {testen: 1, programmieren: 2, daten: 2, recht: 0, sicherheit: 1, produkt: 0, betrieb: 3}},
  beauftragter: {name: 'KI-Beauftragter / AI Governance', profil: {testen: 1, programmieren: 0, daten: 1, recht: 3, sicherheit: 1, produkt: 2}},
  redteam: {name: 'AI Red Teamer / KI-Sicherheit', profil: {testen: 2, programmieren: 2, daten: 0, recht: 1, sicherheit: 3, produkt: 0}},
  produkt: {name: 'AI Product Owner', profil: {testen: 1, programmieren: 0, daten: 1, recht: 1, sicherheit: 0, produkt: 3}},
  daten: {name: 'Data Scientist / ML Engineer', profil: {testen: 0, programmieren: 2, daten: 3, recht: 0, sicherheit: 0, produkt: 1}},
};

export const INTERESSEN = [
  ['testen', 'Testen und Qualität'],
  ['programmieren', 'Programmieren'],
  ['daten', 'Daten und Statistik'],
  ['betrieb', 'Betrieb, Cloud, Pipelines'],
  ['recht', 'Recht, Regeln, Dokumentation'],
  ['sicherheit', 'Sicherheit und Angriffe'],
  ['produkt', 'Fachbereich, Anforderungen, Kunden'],
];

/**
 * Passung je Rolle als Kosinus-Ähnlichkeit zwischen Interessen (0–3) und Rollenprofil:
 * 1 = gleiche Gewichtung, 0 = keine Überschneidung. Absteigend sortiert.
 */
export function rollenPassung(interessen) {
  const betrag = (werte) => Math.sqrt(werte.reduce((s, x) => s + x * x, 0));
  const iv = INTERESSEN.map(([k]) => interessen[k] ?? 0);
  return Object.entries(ROLLEN)
    .map(([key, r]) => {
      const rv = INTERESSEN.map(([k]) => r.profil[k] ?? 0);
      const nenner = betrag(iv) * betrag(rv);
      const passung = nenner ? iv.reduce((s, x, i) => s + x * rv[i], 0) / nenner : 0;
      return {key, name: r.name, passung};
    })
    .sort((a, b) => b.passung - a.passung || a.key.localeCompare(b.key));
}
