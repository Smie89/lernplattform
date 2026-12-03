import React, {useEffect, useState} from 'react';
import {Rahmen, Knoepfe, Meldung, FARBEN, styles} from './Bausteine';
import {anmelden, signiere, pruefe, base64url, base64urlText, knackzeit, jahreText, VERFAHREN} from '../../lib/sim-security.mjs';

// ===================================================================== SQL-Injection

const ANGRIFFE = [
  ['Normale Anmeldung', 'ada', 'Sommer2026'],
  ["admin' --", "admin' --", 'egal'],
  ["' OR '1'='1' --", "' OR '1'='1' --", 'egal'],
  ['UNION: Hashes auslesen', "x' UNION SELECT name, passwort_hash FROM benutzer --", 'egal'],
  ["Kunde namens O'Brien", "O'Brien", 'Irland!'],
];

function SqlAnzeige({sql, eingabe, sicher}) {
  if (sicher || !eingabe) return <code style={{whiteSpace: 'pre-wrap', display: 'block'}}>{sql}</code>;
  const start = sql.indexOf(`'${eingabe}`) + 1;
  return (
    <code style={{whiteSpace: 'pre-wrap', display: 'block'}}>
      {sql.slice(0, start)}
      <mark style={{background: 'rgba(229,57,53,0.25)', color: 'inherit'}}>{eingabe}</mark>
      {sql.slice(start + eingabe.length)}
    </code>
  );
}

export function SqlInjectionLabor() {
  const [name, setName] = useState('ada');
  const [passwort, setPasswort] = useState('Sommer2026');
  const [sicher, setSicher] = useState(false);
  const r = anmelden(name, passwort, sicher);

  let meldung;
  if (r.fehler) meldung = ['warnung', `Datenbankfehler: ${r.fehler}. Ein harmloser Name mit Apostroph zerlegt den Befehl – und die Fehlermeldung verrät Angreifern, dass hier etwas zu holen ist.`];
  else if (r.zeilen.length > 1) meldung = ['gefahr', `Die Abfrage liefert ${r.zeilen.length} Zeilen – die Eingabe hat den Befehl umgeschrieben. Mit UNION kommen sogar Daten aus anderen Spalten und Tabellen zurück.`];
  else if (r.angemeldetAls && name !== r.angemeldetAls[0]) meldung = ['gefahr', `Angemeldet als „${r.angemeldetAls[0]}“ (Rolle ${r.angemeldetAls[1]}) – ohne dessen Passwort. Die Passwortprüfung wurde weggeschnitten.`];
  else if (r.angemeldetAls) meldung = ['ok', `Angemeldet als „${r.angemeldetAls[0]}“ – so soll es sein.`];
  else meldung = sicher ? ['ok', 'Nicht angemeldet. Die Eingabe ist nur ein Wert – egal welche Zeichen sie enthält, sie kann den Befehl nicht ändern.'] : ['neutral', 'Nicht angemeldet.'];

  return (
    <Rahmen titel="SQL-Injection-Labor" symbol="💉">
      <Knoepfe titel="Code der Anwendung" wert={sicher} setze={setSicher} optionen={[[false, 'Unsicher: Text zusammenbauen'], [true, 'Sicher: Parameter']]} />
      <div style={{display: 'flex', gap: '0.3rem', flexWrap: 'wrap', justifyContent: 'center', marginBottom: '0.5rem'}}>
        {ANGRIFFE.map(([titel, n, p]) => (
          <button key={titel} type="button" className="button button--outline button--secondary button--sm" onClick={() => { setName(n); setPasswort(p); }}>{titel}</button>
        ))}
      </div>
      <div className={styles.raster}>
        <label className={styles.feld}>
          <span className={styles.label}>Benutzername</span>
          <input value={name} onChange={(e) => setName(e.target.value)} spellCheck={false} />
        </label>
        <label className={styles.feld}>
          <span className={styles.label}>Passwort</span>
          <input value={passwort} onChange={(e) => setPasswort(e.target.value)} spellCheck={false} />
        </label>
      </div>
      <div className={styles.ergebnis}>
        <p className={styles.label} style={{marginBottom: '0.2rem'}}>An die Datenbank geschickt:</p>
        <SqlAnzeige sql={r.sql} eingabe={name} sicher={sicher} />
        {sicher && <p className={styles.klein} style={{margin: '0.3rem 0 0'}}>Parameter: {r.parameter.map((p) => JSON.stringify(p)).join(', ')}</p>}
        {r.zeilen.length > 0 && (
          <table style={{display: 'table', marginTop: '0.5rem', fontSize: '0.85rem'}}>
            <tbody>
              {r.zeilen.map((z, i) => (
                <tr key={i}>{z.map((w, j) => <td key={j} style={{padding: '0.2rem 0.5rem'}}>{String(w)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        )}
        <Meldung zustand={meldung[0]}>{meldung[1]}</Meldung>
      </div>
      <p className={styles.klein}>Eine kleine SQL-Engine läuft nur in deinem Browser – es gibt keinen Server. Probier eigene Eingaben aus.</p>
    </Rahmen>
  );
}

// ===================================================================== JWT

const STARKER_SCHLUESSEL = 'k7#Qe9!vZ2@pL4$wR8^tY6&uI1*oP3(a';
const jetzt = () => Math.floor(Date.now() / 1000);

function TokenAnzeige({token}) {
  const [h, p, s] = token.split('.');
  return (
    <code style={{wordBreak: 'break-all', display: 'block', fontSize: '0.78rem'}}>
      <span style={{color: FARBEN.rot}}>{h}</span>.<span style={{color: FARBEN.lila}}>{p}</span>.<span style={{color: FARBEN.blau}}>{s ?? ''}</span>
    </code>
  );
}

function lesbar(teil) {
  try {
    return JSON.stringify(JSON.parse(base64urlText(teil)), null, 1);
  } catch {
    return '(nicht lesbar)';
  }
}

export function JwtWerkstatt() {
  const [streng, setStreng] = useState(true);
  const [schwach, setSchwach] = useState(false);
  const [token, setToken] = useState('');
  const [aktion, setAktion] = useState('Server stellt ein Token aus');
  const [ergebnis, setErgebnis] = useState(null);
  const geheimnis = schwach ? 'secret' : STARKER_SCHLUESSEL;

  const ausstellen = async () => {
    setToken(await signiere({alg: 'HS256', typ: 'JWT'}, {sub: 'ada', rolle: 'kunde', exp: jetzt() + 900}, geheimnis));
    setAktion('Server stellt ein Token aus (Rolle kunde, 15 Minuten gültig)');
  };
  useEffect(() => {
    ausstellen();
  }, [schwach]);
  useEffect(() => {
    let aktiv = true;
    if (token) pruefe(token, {geheimnis, streng, jetzt: jetzt()}).then((r) => aktiv && setErgebnis(r));
    return () => {
      aktiv = false;
    };
  }, [token, streng, geheimnis]);

  const angriffe = {
    rolle: async () => {
      const [h, p, s] = token.split('.');
      const daten = JSON.parse(base64urlText(p));
      setToken(`${h}.${base64url(JSON.stringify({...daten, rolle: 'admin'}))}.${s}`);
      setAktion('Angreifer ändert die Rolle auf admin, Signatur bleibt alt');
    },
    none: async () => {
      setToken(await signiere({alg: 'none', typ: 'JWT'}, {sub: 'ada', rolle: 'admin', exp: jetzt() + 900}, ''));
      setAktion('Angreifer setzt alg auf none und lässt die Signatur weg');
    },
    alt: async () => {
      setToken(await signiere({alg: 'HS256', typ: 'JWT'}, {sub: 'ada', rolle: 'kunde', exp: jetzt() - 3600}, geheimnis));
      setAktion('Altes Token von gestern (echt signiert, aber abgelaufen)');
    },
    raten: async () => {
      setToken(await signiere({alg: 'HS256', typ: 'JWT'}, {sub: 'mallory', rolle: 'admin', exp: jetzt() + 900}, 'secret'));
      setAktion('Angreifer signiert selbst – mit dem geratenen Schlüssel „secret“');
    },
  };

  const teile = token.split('.');
  return (
    <Rahmen titel="JWT-Werkstatt" symbol="🎟️">
      <div style={{display: 'flex', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center'}}>
        <Knoepfe titel="Server prüft" wert={streng} setze={setStreng} optionen={[[true, 'streng (richtig)'], [false, 'nachlässig']]} />
        <Knoepfe titel="Schlüssel des Servers" wert={schwach} setze={setSchwach} optionen={[[false, '32 Zeichen zufällig'], [true, '„secret“']]} />
      </div>
      <div style={{display: 'flex', gap: '0.3rem', flexWrap: 'wrap', justifyContent: 'center', marginBottom: '0.5rem'}}>
        <button type="button" className="button button--primary button--sm" onClick={ausstellen}>Neues Token ausstellen</button>
        <button type="button" className="button button--outline button--danger button--sm" onClick={angriffe.rolle}>Rolle → admin</button>
        <button type="button" className="button button--outline button--danger button--sm" onClick={angriffe.none}>alg: none</button>
        <button type="button" className="button button--outline button--danger button--sm" onClick={angriffe.alt}>Abgelaufenes Token</button>
        <button type="button" className="button button--outline button--danger button--sm" onClick={angriffe.raten}>Mit „secret“ signieren</button>
      </div>
      <p className={styles.klein} style={{textAlign: 'center'}}><strong>{aktion}</strong></p>
      {token && <TokenAnzeige token={token} />}
      {teile.length === 3 && (
        <div className={styles.raster} style={{marginTop: '0.5rem'}}>
          <div>
            <div className={styles.label} style={{color: FARBEN.rot}}>Header</div>
            <pre style={{fontSize: '0.75rem', margin: 0}}>{lesbar(teile[0])}</pre>
          </div>
          <div>
            <div className={styles.label} style={{color: FARBEN.lila}}>Payload</div>
            <pre style={{fontSize: '0.75rem', margin: 0}}>{lesbar(teile[1])}</pre>
          </div>
        </div>
      )}
      {ergebnis && (
        <div className={styles.ergebnis}>
          <p style={{marginBottom: '0.3rem'}}>
            Antwort des Servers: <strong className={ergebnis.status === 200 ? styles.ok : styles.nichtOk}>{ergebnis.status === 200 ? '200 OK' : '401 Unauthorized'}</strong>
          </p>
          <ul style={{marginBottom: '0.3rem'}}>
            {ergebnis.pruefungen.map((p) => (
              <li key={p.name}>{p.ok ? '✓' : '✗'} <strong>{p.name}:</strong> {p.text}</li>
            ))}
          </ul>
          {ergebnis.status === 200 && ergebnis.payload?.rolle === 'admin' && (
            <Meldung zustand="gefahr">Der Server akzeptiert ein Admin-Token, das er nie ausgestellt hat.</Meldung>
          )}
        </div>
      )}
      <p className={styles.klein}>Signatur echt mit HMAC-SHA256 berechnet (Web Crypto) – alles bleibt in deinem Browser.</p>
    </Rahmen>
  );
}

// ===================================================================== Passwort-Rechner

export function PasswortRechner() {
  const [pw, setPw] = useState('Kaffee2024!');
  const [gpus, setGpus] = useState(1);
  const art = knackzeit(pw, 'md5').art;
  const erklaerung = {
    leer: 'Gib ein Passwort ein.',
    liste: 'Steht in jeder Wortliste – wird in den ersten Versuchen gefunden, egal wie langsam das Hash-Verfahren ist.',
    muster: 'Wort + Ziffern + Sonderzeichen: Angreifer probieren genau solche Muster zuerst (Wörterbuch mit Regeln). Die Länge täuscht.',
    zufall: 'Zufällig wirkend: Der Angreifer muss alle Kombinationen durchprobieren. Jedes zusätzliche Zeichen vervielfacht den Aufwand.',
  }[art];

  return (
    <Rahmen titel="Wie lange hält dieses Passwort?" symbol="🔑">
      <label className={styles.feld}>
        <span className={styles.label}>Passwort (bleibt in deinem Browser – trotzdem kein echtes eingeben)</span>
        <input value={pw} onChange={(e) => setPw(e.target.value)} spellCheck={false} autoComplete="off" />
      </label>
      <Knoepfe titel="Angreifer hat" wert={gpus} setze={setGpus} optionen={[[1, '1 Grafikkarte'], [100, '100 Grafikkarten (Cloud)']]} />
      <div className={styles.ergebnis}>
        <table style={{display: 'table', width: '100%', fontSize: '0.88rem'}}>
          <thead>
            <tr><th style={{textAlign: 'left'}}>Gespeichert mit</th><th style={{textAlign: 'left'}}>Versuche/s</th><th style={{textAlign: 'left'}}>im Mittel geknackt nach</th></tr>
          </thead>
          <tbody>
            {Object.entries(VERFAHREN).map(([k, v]) => {
              const z = knackzeit(pw, k, {gpus});
              const kurz = z.sekunden < 86400 * 30;
              return (
                <tr key={k}>
                  <td>{v.name}</td>
                  <td>{(v.proSekunde * gpus).toLocaleString('de-DE', {notation: 'compact'})}</td>
                  <td className={kurz ? styles.nichtOk : styles.ok}>{jahreText(z.sekunden)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <Meldung zustand={art === 'zufall' ? 'neutral' : 'warnung'}>{erklaerung}</Meldung>
      </div>
      <p className={styles.klein}>
        Offline-Angriff nach einem Datenleck mit gesalzenen Hashes (ohne Salt wäre jeder Versuch gleich gegen alle Nutzer wirksam).
        Geschwindigkeiten sind Größenordnungen für eine aktuelle High-End-Grafikkarte; Wortliste und Muster stark vereinfacht.
      </p>
    </Rahmen>
  );
}
