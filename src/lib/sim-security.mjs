/*
 * Security-Labore: eine kleine SQL-Engine für das Injection-Labor, JWT erstellen und prüfen,
 * Passwort-Rechner für Offline-Angriffe. Alles läuft nur im Browser – nichts wird gesendet.
 */

// ===================================================================== SQL-Injection-Labor

export function demoHash(text) {
  let h = 2166136261;
  for (const c of String(text)) {
    h ^= c.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export const TABELLEN = {
  benutzer: {
    spalten: ['name', 'passwort_hash', 'rolle'],
    zeilen: [
      {name: 'admin', passwort_hash: demoHash('Xq7!vR2#pL'), rolle: 'admin'},
      {name: 'ada', passwort_hash: demoHash('Sommer2026'), rolle: 'kunde'},
      {name: 'ben', passwort_hash: demoHash('Kaffee&Kuchen1'), rolle: 'kunde'},
    ],
  },
  bestellung: {
    spalten: ['id', 'kunde', 'betrag'],
    zeilen: [
      {id: 1, kunde: 'ada', betrag: 49},
      {id: 2, kunde: 'ben', betrag: 120},
    ],
  },
};

const SCHLUESSEL = new Set(['SELECT', 'FROM', 'WHERE', 'AND', 'OR', 'NOT', 'UNION', 'ALL']);

export function tokens(sql) {
  const t = [];
  let i = 0;
  while (i < sql.length) {
    const c = sql[i];
    if (/\s/.test(c)) {
      i++;
    } else if (c === '-' && sql[i + 1] === '-') {
      break; // Kommentar bis Zeilenende – hier: bis zum Ende
    } else if (c === "'") {
      let wert = '';
      i++;
      for (;;) {
        if (i >= sql.length) throw new Error('unrecognized token: unterminated string literal');
        if (sql[i] === "'" && sql[i + 1] === "'") {
          wert += "'";
          i += 2;
        } else if (sql[i] === "'") {
          i++;
          break;
        } else wert += sql[i++];
      }
      t.push({art: 'text', wert});
    } else if (/[0-9]/.test(c)) {
      let z = '';
      while (i < sql.length && /[0-9]/.test(sql[i])) z += sql[i++];
      t.push({art: 'zahl', wert: Number(z)});
    } else if (/[A-Za-z_]/.test(c)) {
      let w = '';
      while (i < sql.length && /[A-Za-z_0-9]/.test(sql[i])) w += sql[i++];
      const gross = w.toUpperCase();
      t.push(SCHLUESSEL.has(gross) ? {art: 'wort', wert: gross} : {art: 'name', wert: w});
    } else if (c === '<' && sql[i + 1] === '>') {
      t.push({art: 'op', wert: '<>'});
      i += 2;
    } else if (c === '!' && sql[i + 1] === '=') {
      t.push({art: 'op', wert: '<>'});
      i += 2;
    } else if ('=(),*;'.includes(c)) {
      t.push({art: 'op', wert: c});
      i++;
    } else {
      throw new Error(`unrecognized token: "${c}"`);
    }
  }
  return t;
}

function parser(liste) {
  let p = 0;
  const sieh = () => liste[p];
  const ist = (art, wert) => sieh() && sieh().art === art && (wert === undefined || sieh().wert === wert);
  const nimm = (art, wert) => {
    if (!ist(art, wert)) {
      const s = sieh();
      throw new Error(`near "${s ? s.wert : 'Ende'}": syntax error`);
    }
    return liste[p++];
  };
  const ausdruck = () => oder();
  const oder = () => {
    let l = und();
    while (ist('wort', 'OR')) {
      p++;
      const r = und();
      const a = l;
      l = {typ: 'or', a, b: r};
    }
    return l;
  };
  const und = () => {
    let l = nicht();
    while (ist('wort', 'AND')) {
      p++;
      const r = nicht();
      const a = l;
      l = {typ: 'and', a, b: r};
    }
    return l;
  };
  const nicht = () => {
    if (ist('wort', 'NOT')) {
      p++;
      return {typ: 'not', a: nicht()};
    }
    return vergleich();
  };
  const vergleich = () => {
    const l = primaer();
    if (ist('op', '=') || ist('op', '<>')) {
      const op = liste[p++].wert;
      return {typ: op, a: l, b: primaer()};
    }
    return l;
  };
  const primaer = () => {
    if (ist('text') || ist('zahl')) return {typ: 'wert', wert: liste[p++].wert};
    if (ist('name')) return {typ: 'spalte', name: liste[p++].wert};
    if (ist('op', '(')) {
      p++;
      const e = ausdruck();
      nimm('op', ')');
      return e;
    }
    const s = sieh();
    throw new Error(`near "${s ? s.wert : 'Ende'}": syntax error`);
  };
  const select = () => {
    nimm('wort', 'SELECT');
    const spalten = [];
    if (ist('op', '*')) {
      p++;
      spalten.push('*');
    } else {
      spalten.push(primaer());
      while (ist('op', ',')) {
        p++;
        spalten.push(primaer());
      }
    }
    nimm('wort', 'FROM');
    const tabelle = nimm('name').wert;
    let wo = null;
    if (ist('wort', 'WHERE')) {
      p++;
      wo = ausdruck();
    }
    return {spalten, tabelle, wo};
  };
  const teile = [select()];
  while (ist('wort', 'UNION')) {
    p++;
    if (ist('wort', 'ALL')) p++;
    teile.push(select());
  }
  if (ist('op', ';')) p++;
  if (p < liste.length) throw new Error(`near "${sieh().wert}": syntax error`);
  return teile;
}

function werte(e, zeile, tabelle) {
  switch (e.typ) {
    case 'wert':
      return e.wert;
    case 'spalte':
      if (!(e.name in zeile)) throw new Error(`no such column: ${e.name}`);
      return zeile[e.name];
    case '=':
      return String(werte(e.a, zeile, tabelle)) === String(werte(e.b, zeile, tabelle));
    case '<>':
      return String(werte(e.a, zeile, tabelle)) !== String(werte(e.b, zeile, tabelle));
    case 'and':
      return Boolean(werte(e.a, zeile, tabelle)) && Boolean(werte(e.b, zeile, tabelle));
    case 'or':
      return Boolean(werte(e.a, zeile, tabelle)) || Boolean(werte(e.b, zeile, tabelle));
    case 'not':
      return !werte(e.a, zeile, tabelle);
    default:
      throw new Error('Unbekannter Ausdruck');
  }
}

/** Führt eine Abfrage auf den Demo-Tabellen aus. Ergebnis: Array von Zeilen (Arrays). */
export function fuehreAus(sql) {
  const teile = parser(tokens(sql));
  let breite = null;
  const ergebnis = [];
  for (const t of teile) {
    const tab = TABELLEN[t.tabelle];
    if (!tab) throw new Error(`no such table: ${t.tabelle}`);
    const spalten = t.spalten[0] === '*' ? tab.spalten.map((name) => ({typ: 'spalte', name})) : t.spalten;
    if (breite !== null && spalten.length !== breite) throw new Error('SELECTs to the left and right of UNION do not have the same number of result columns');
    breite = spalten.length;
    for (const z of tab.zeilen) if (!t.wo || werte(t.wo, z, tab)) ergebnis.push(spalten.map((s) => werte(s, z, tab)));
  }
  return ergebnis;
}

/**
 * Anmeldung wie im Beispiel der Lektion.
 * sicher=false: Eingaben werden in den SQL-Text eingebaut. sicher=true: Parameter.
 * Ergebnis: {sql, parameter?, zeilen, angemeldetAls, fehler}
 */
export function anmelden(name, passwort, sicher) {
  const hash = demoHash(passwort);
  if (sicher) {
    const sql = 'SELECT name, rolle FROM benutzer WHERE name = ? AND passwort_hash = ?';
    const zeilen = TABELLEN.benutzer.zeilen.filter((z) => z.name === name && z.passwort_hash === hash).map((z) => [z.name, z.rolle]);
    return {sql, parameter: [name, hash], zeilen, angemeldetAls: zeilen[0] ?? null, fehler: null};
  }
  const sql = `SELECT name, rolle FROM benutzer WHERE name = '${name}' AND passwort_hash = '${hash}'`;
  try {
    const zeilen = fuehreAus(sql);
    return {sql, zeilen, angemeldetAls: zeilen[0] ?? null, fehler: null};
  } catch (e) {
    return {sql, zeilen: [], angemeldetAls: null, fehler: e.message};
  }
}

// ===================================================================== JWT

const enc = new TextEncoder();

export function base64url(bytes) {
  const b = typeof bytes === 'string' ? enc.encode(bytes) : bytes;
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64urlText(teil) {
  const b64 = teil.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((teil.length + 3) % 4);
  const bin = atob(b64);
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

async function hmac(geheimnis, text) {
  const schluessel = await crypto.subtle.importKey('raw', enc.encode(geheimnis), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', schluessel, enc.encode(text)));
}

export async function signiere(header, payload, geheimnis) {
  const kopf = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(payload))}`;
  if (header.alg === 'none') return `${kopf}.`;
  return `${kopf}.${base64url(await hmac(geheimnis, kopf))}`;
}

/**
 * Prüft ein Token wie ein Server.
 * streng=true: nur HS256, Signatur und exp werden geprüft. streng=false: typische Fehlkonfiguration
 * (vertraut dem alg im Header, prüft exp nicht).
 * Ergebnis: {status: 200|401, pruefungen: [{name, ok, text}], payload}
 */
export async function pruefe(token, {geheimnis, streng, jetzt}) {
  const pruefungen = [];
  const teile = token.split('.');
  if (teile.length !== 3) return {status: 401, pruefungen: [{name: 'Format', ok: false, text: 'Kein JWT – es braucht drei Teile, getrennt durch Punkte.'}], payload: null};
  let header;
  let payload;
  try {
    header = JSON.parse(base64urlText(teile[0]));
    payload = JSON.parse(base64urlText(teile[1]));
  } catch {
    return {status: 401, pruefungen: [{name: 'Format', ok: false, text: 'Header oder Payload ist kein gültiges JSON.'}], payload: null};
  }
  pruefungen.push({name: 'Format', ok: true, text: 'Drei Teile, Header und Payload lesbar (Base64url – nicht verschlüsselt!).'});

  if (header.alg === 'none') {
    if (streng) pruefungen.push({name: 'Algorithmus', ok: false, text: 'alg "none" wird abgelehnt – der Server erwartet HS256.'});
    else pruefungen.push({name: 'Algorithmus', ok: true, text: 'alg "none" akzeptiert – der Server vertraut dem Header. Damit braucht der Angreifer gar keine Signatur.'});
  } else if (header.alg !== 'HS256') {
    pruefungen.push({name: 'Algorithmus', ok: false, text: `alg "${header.alg}" wird nicht unterstützt.`});
  } else {
    pruefungen.push({name: 'Algorithmus', ok: true, text: 'HS256 wie erwartet.'});
    const erwartet = base64url(await hmac(geheimnis, `${teile[0]}.${teile[1]}`));
    const ok = erwartet === teile[2];
    pruefungen.push({name: 'Signatur', ok, text: ok ? 'Signatur passt zum Inhalt und zum Schlüssel des Servers.' : 'Signatur passt nicht – der Inhalt wurde verändert oder mit einem anderen Schlüssel signiert.'});
  }

  if (typeof payload.exp === 'number') {
    const abgelaufen = payload.exp <= jetzt;
    if (abgelaufen && streng) pruefungen.push({name: 'Ablauf', ok: false, text: 'exp liegt in der Vergangenheit – Token abgelaufen.'});
    else if (abgelaufen) pruefungen.push({name: 'Ablauf', ok: true, text: 'exp liegt in der Vergangenheit, wird aber nicht geprüft.'});
    else pruefungen.push({name: 'Ablauf', ok: true, text: 'exp liegt in der Zukunft.'});
  } else if (streng) {
    pruefungen.push({name: 'Ablauf', ok: false, text: 'Kein exp – der Server verlangt eine Ablaufzeit.'});
  }

  const status = pruefungen.every((x) => x.ok) ? 200 : 401;
  return {status, pruefungen, payload};
}

// ===================================================================== Passwort-Rechner

// Rateversuche pro Sekunde auf einer aktuellen High-End-Grafikkarte – Größenordnungen.
export const VERFAHREN = {
  md5: {name: 'MD5', proSekunde: 1.5e11},
  sha256: {name: 'SHA-256', proSekunde: 2e10},
  bcrypt: {name: 'bcrypt (Kosten 12)', proSekunde: 1.5e3},
  argon2: {name: 'Argon2id (64 MiB)', proSekunde: 3e2},
};

export const WORTLISTE = ['123456', 'passwort', 'password', 'hallo123', 'qwertz', 'sommer2026', 'winter2025', 'passwort1!', 'schatz', 'fussball', 'iloveyou', 'admin123'];

export function zeichenvorrat(pw) {
  let n = 0;
  if (/[a-zäöüß]/.test(pw)) n += 26;
  if (/[A-ZÄÖÜ]/.test(pw)) n += 26;
  if (/[0-9]/.test(pw)) n += 10;
  if (/[^a-zA-Z0-9äöüßÄÖÜ]/.test(pw)) n += 33;
  return n;
}

/**
 * Wie lange ein Offline-Angriff im Mittel braucht.
 * Ergebnis: {art: 'liste'|'muster'|'zufall', versuche, sekunden, bits}
 */
export function knackzeit(pw, verfahren, {gpus = 1} = {}) {
  const rate = VERFAHREN[verfahren].proSekunde * gpus;
  const klein = pw.toLowerCase();
  if (pw.length === 0) return {art: 'leer', versuche: 0, sekunden: 0, bits: 0};
  if (WORTLISTE.includes(klein)) return {art: 'liste', versuche: WORTLISTE.indexOf(klein) + 1, sekunden: (WORTLISTE.indexOf(klein) + 1) / rate, bits: Math.log2(WORTLISTE.length)};
  // Wort + Jahreszahl/Ziffern + evtl. Sonderzeichen: Wörterbuchangriff mit Regeln
  if (/^[A-Za-zäöüßÄÖÜ]{3,12}[0-9]{1,4}[!?.#*]?$/.test(pw)) {
    const versuche = 1e6 * 1e4 * 10 * 2; // Wörter × Ziffernfolgen × Sonderzeichen × Groß/klein am Anfang
    return {art: 'muster', versuche, sekunden: versuche / 2 / rate, bits: Math.log2(versuche)};
  }
  const vorrat = zeichenvorrat(pw);
  const bits = pw.length * Math.log2(vorrat);
  const versuche = 2 ** bits;
  return {art: 'zufall', versuche, sekunden: versuche / 2 / rate, bits};
}

export function dauerText(s) {
  if (s < 1) return 'weniger als eine Sekunde';
  const einheiten = [
    [60, 'Sekunden'],
    [60, 'Minuten'],
    [24, 'Stunden'],
    [365, 'Tage'],
    [Infinity, 'Jahre'],
  ];
  let wert = s;
  for (const [teiler, name] of einheiten) {
    if (wert < teiler) return `${Math.round(wert).toLocaleString('de-DE')} ${name}`;
    wert /= teiler;
  }
  return '';
}

export function jahreText(s) {
  const jahre = s / (365 * 24 * 3600);
  if (jahre > 1.4e10) return 'länger als das Alter des Universums';
  if (jahre >= 1e6) return `${(jahre / 1e6).toLocaleString('de-DE', {maximumFractionDigits: 0})} Millionen Jahre`;
  return dauerText(s);
}
