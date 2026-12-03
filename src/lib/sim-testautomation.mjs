/*
 * Simulationen zur Testautomation: Wartestrategien (Flaky Tests), Testpyramide, Locator-Stabilität.
 */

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

function normal(r) {
  const u = Math.max(r(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
}

// ---------------------------------------------------------------- Wartestrategien

export const UMGEBUNGEN = {
  laptop: {name: 'Eigener Laptop', median: 300, streuung: 0.45},
  ci: {name: 'CI-Server', median: 800, streuung: 0.6},
  voll: {name: 'CI unter Volllast', median: 1600, streuung: 0.75},
};

export const STRATEGIEN = {
  sleep: 'Feste Wartezeit (Sleep)',
  poll: 'Explizites Warten (alle 250 ms prüfen)',
  auto: 'Auto-Waiting (Playwright)',
};

/** Antwortzeit der Anwendung in ms (logarithmisch normalverteilt – meist schnell, selten sehr langsam). */
export function antwortzeit(r, umgebung) {
  const u = UMGEBUNGEN[umgebung];
  return u.median * Math.exp(u.streuung * normal(r));
}

/** Ein einzelner Versuch: {gruen, dauer}. */
export function versuch(d, {strategie, sleepMs, timeoutMs}) {
  if (strategie === 'sleep') return {gruen: d <= sleepMs, dauer: sleepMs};
  if (strategie === 'poll') {
    if (d > timeoutMs) return {gruen: false, dauer: timeoutMs};
    return {gruen: true, dauer: Math.min(timeoutMs, Math.ceil(d / 250) * 250)};
  }
  if (d > timeoutMs) return {gruen: false, dauer: timeoutMs};
  return {gruen: true, dauer: d + 20};
}

/**
 * Viele Testläufe simulieren. retries: zusätzliche Versuche bei Rot.
 * Ergebnis: {gruen, rot, flaky (erst beim Retry grün), quote, mittel (ms pro Lauf), gesamt (ms), dauern}
 */
export function flakySim({strategie = 'sleep', sleepMs = 1000, timeoutMs = 5000, umgebung = 'ci', retries = 0, laeufe = 200, seed = 7}) {
  const r = zufallsquelle(seed);
  let gruen = 0;
  let flaky = 0;
  let gesamt = 0;
  const dauern = [];
  for (let i = 0; i < laeufe; i++) {
    let ok = false;
    let lauf = 0;
    for (let v = 0; v <= retries && !ok; v++) {
      const d = antwortzeit(r, umgebung);
      if (v === 0) dauern.push(d);
      const e = versuch(d, {strategie, sleepMs, timeoutMs});
      lauf += e.dauer;
      if (e.gruen) {
        ok = true;
        if (v > 0) flaky += 1;
      }
    }
    if (ok) gruen += 1;
    gesamt += lauf;
  }
  return {gruen, rot: laeufe - gruen, flaky, quote: gruen / laeufe, mittel: gesamt / laeufe, gesamt, dauern};
}

// ---------------------------------------------------------------- Testpyramide

export const EBENEN = {
  unit: {name: 'Unit', dauer: 0.005, fehlalarm: 0.00005, diagnose: 2, saettigung: 150},
  api: {name: 'API/Integration', dauer: 0.4, fehlalarm: 0.001, diagnose: 15, saettigung: 40},
  e2e: {name: 'E2E im Browser', dauer: 20, fehlalarm: 0.01, diagnose: 45, saettigung: 12},
};

// Welche Fehlerarten welche Ebene finden kann (Anteile an allen Fehlern).
export const FEHLERARTEN = [
  {name: 'Logik (Berechnung, Regeln)', anteil: 0.6, ebenen: ['unit', 'api', 'e2e']},
  {name: 'Zusammenspiel (Datenbank, Schnittstellen)', anteil: 0.25, ebenen: ['api', 'e2e']},
  {name: 'Oberfläche und Abläufe', anteil: 0.15, ebenen: ['e2e']},
];

const findet = (ebene, n) => 1 - Math.exp(-n / EBENEN[ebene].saettigung);

/**
 * Kennzahlen einer Testsuite mit n Tests je Ebene.
 * fehlerGefunden: erwarteter Anteil gefundener Fehler; diagnose: mittlere Minuten bis zur Ursache
 * (ein Fehler wird der günstigsten Ebene zugerechnet, die ihn findet).
 */
export function pyramide({unit, api, e2e}, worker = 4) {
  const n = {unit, api, e2e};
  const laufzeit = (unit * EBENEN.unit.dauer + api * EBENEN.api.dauer + e2e * EBENEN.e2e.dauer) / worker;
  const fehlalarm = 1 - Object.keys(n).reduce((p, k) => p * (1 - EBENEN[k].fehlalarm) ** n[k], 1);
  let gefunden = 0;
  let diagnoseSumme = 0;
  for (const art of FEHLERARTEN) {
    let nochNicht = 1;
    for (const ebene of art.ebenen) {
      const p = findet(ebene, n[ebene]);
      const hier = nochNicht * p; // Anteil, den diese (günstigere) Ebene als erste findet
      gefunden += art.anteil * hier;
      diagnoseSumme += art.anteil * hier * EBENEN[ebene].diagnose;
      nochNicht *= 1 - p;
    }
  }
  const gesamt = unit + api + e2e;
  let form = 'leer';
  if (gesamt > 0) {
    if (unit >= api && api >= e2e) form = 'Pyramide';
    else if (e2e > api && e2e > unit) form = 'Eistüte';
    else if (unit > api && e2e > api) form = 'Sanduhr';
    else form = 'Raute';
  }
  return {laufzeit, fehlalarm, fehlerGefunden: gefunden, diagnose: gefunden > 0 ? diagnoseSumme / gefunden : 0, form};
}

// ---------------------------------------------------------------- Locator-Werkstatt

export const AENDERUNGEN = {
  layout: 'Layout: zusätzlicher Container um das Formular',
  design: 'Design: CSS-Klassen umbenannt',
  build: 'Neuer Build: generierte IDs ändern sich',
  text: 'Text: „Anmelden“ wird zu „Einloggen“',
  zweiter: 'Zweiter Button „Registrieren“ mit gleichem Stil',
  englisch: 'Seite auf Englisch umgestellt',
};

export const LOCATORS = [
  {id: 'xpath', code: "Locator(\"/html/body/div[2]/form/div[3]/button\")", art: 'absoluter XPath', bricht: {layout: 'Der Pfad führt jetzt ins Leere – eine Ebene mehr.', zweiter: 'Der neue Button sitzt davor; der Pfad trifft das falsche Element.'}},
  {id: 'id', code: 'Locator("#btn-4711")', art: 'generierte ID', bricht: {build: 'Die ID wird bei jedem Build neu vergeben.'}},
  {id: 'klasse', code: 'Locator(".btn.btn-primary")', art: 'CSS-Klassen', bricht: {design: 'Die Klassen heißen jetzt anders.', zweiter: 'Zwei Treffer – Playwright meldet „strict mode violation“.'}},
  {id: 'text', code: 'GetByText("Anmelden")', art: 'sichtbarer Text', bricht: {text: 'Der Text hat sich geändert.', englisch: 'Auf Englisch steht dort „Sign in“.'}},
  {id: 'rolle', code: 'GetByRole(AriaRole.Button, new() { Name = "Anmelden" })', art: 'Rolle und Name', bricht: {text: 'Der zugängliche Name hat sich geändert.', englisch: 'Der Name ist jetzt „Sign in“.'}},
  {id: 'testid', code: 'GetByTestId("login-absenden")', art: 'data-testid', bricht: {}},
];

/** Ergebnis je Locator für die aktiven Änderungen: [{id, haelt, gruende: []}]. */
export function pruefeLocators(aktiv) {
  return LOCATORS.map((l) => {
    const gruende = aktiv.filter((a) => l.bricht[a]).map((a) => l.bricht[a]);
    return {id: l.id, haelt: gruende.length === 0, gruende};
  });
}

/** Das HTML der Seite nach den Änderungen – zur Anzeige. */
export function seitenHtml(aktiv) {
  const a = new Set(aktiv);
  const klasse = a.has('design') ? 'button button--main' : 'btn btn-primary';
  const id = a.has('build') ? 'btn-9c2e' : 'btn-4711';
  const text = a.has('englisch') ? 'Sign in' : a.has('text') ? 'Einloggen' : 'Anmelden';
  const einr = a.has('layout') ? '  ' : '';
  const zeilen = ['<body>', '  <div class="kopf">…</div>', '  <div class="inhalt">'];
  if (a.has('layout')) zeilen.push('    <div class="karte">');
  zeilen.push(`${einr}    <form>`, `${einr}      <div>…E-Mail…</div>`, `${einr}      <div>…Passwort…</div>`, `${einr}      <div>`);
  if (a.has('zweiter')) zeilen.push(`${einr}        <button class="${klasse}">${a.has('englisch') ? 'Register' : 'Registrieren'}</button>`);
  zeilen.push(`${einr}        <button id="${id}" class="${klasse}" data-testid="login-absenden">${text}</button>`, `${einr}      </div>`, `${einr}    </form>`);
  if (a.has('layout')) zeilen.push('    </div>');
  zeilen.push('  </div>', '</body>');
  return zeilen.join('\n');
}
