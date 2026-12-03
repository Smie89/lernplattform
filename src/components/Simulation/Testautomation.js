import React, {useMemo, useState} from 'react';
import {Rahmen, Knoepfe, Schieber, Meldung, FARBEN, zahl, styles} from './Bausteine';
import {flakySim, UMGEBUNGEN, STRATEGIEN, pyramide, EBENEN, AENDERUNGEN, LOCATORS, pruefeLocators, seitenHtml} from '../../lib/sim-testautomation.mjs';

const sek = (ms) => (ms < 1000 ? `${Math.round(ms)} ms` : `${zahl(ms / 1000, 1)} s`);

function Histogramm({dauern, grenze, max = 6000}) {
  const fächer = 30;
  const breite = max / fächer;
  const anzahl = Array(fächer).fill(0);
  for (const d of dauern) anzahl[Math.min(fächer - 1, Math.floor(d / breite))] += 1;
  const hoch = Math.max(...anzahl, 1);
  const B = 400;
  const H = 150;
  const sx = (ms) => 30 + (ms / max) * (B - 40);
  return (
    <svg viewBox={`0 0 ${B} ${H}`} className={styles.netz} style={{maxWidth: 560}} role="img" aria-label="Verteilung der Antwortzeiten">
      {anzahl.map((n, i) => {
        const h = (n / hoch) * (H - 45);
        const zuSpaet = (i + 0.5) * breite > grenze;
        return <rect key={i} x={sx(i * breite) + 1} y={H - 25 - h} width={(B - 40) / fächer - 2} height={h} fill={zuSpaet ? FARBEN.rot : FARBEN.gruen} opacity="0.8" />;
      })}
      <line x1="30" x2={B - 10} y1={H - 25} y2={H - 25} stroke="currentColor" />
      {[0, 1000, 2000, 3000, 4000, 5000, 6000].map((t) => (
        <text key={t} x={sx(t)} y={H - 10} fontSize="10" textAnchor="middle" fill="currentColor">{t / 1000} s</text>
      ))}
      <line x1={sx(Math.min(grenze, max))} x2={sx(Math.min(grenze, max))} y1="12" y2={H - 25} stroke={FARBEN.blau} strokeWidth="2.5" strokeDasharray="5 3" />
      <text x={sx(Math.min(grenze, max)) + 4} y="32" fontSize="10.5" fill={FARBEN.blau}>{grenze > max ? `Grenze ${grenze / 1000} s →` : 'Grenze'}</text>
      <text x="32" y="12" fontSize="10.5" fill="currentColor">Antwortzeit der Anwendung (200 Läufe)</text>
    </svg>
  );
}

export function WarteSimulator() {
  const [strategie, setStrategie] = useState('sleep');
  const [umgebung, setUmgebung] = useState('laptop');
  const [sleepMs, setSleep] = useState(1000);
  const [timeoutMs, setTimeout_] = useState(5000);
  const [retries, setRetries] = useState(0);
  const [seed, setSeed] = useState(7);
  const e = useMemo(() => flakySim({strategie, sleepMs, timeoutMs, umgebung, retries, seed}), [strategie, sleepMs, timeoutMs, umgebung, retries, seed]);
  const grenze = strategie === 'sleep' ? sleepMs : timeoutMs;

  let meldung;
  if (e.rot === 0 && e.flaky === 0) meldung = ['ok', strategie === 'sleep' ? `Alle grün – aber jeder Lauf wartet stur ${sek(sleepMs)}. Probier den CI-Server.` : `Alle grün, im Mittel nach ${sek(e.mittel)}. Der Test wartet nur so lange wie nötig.`];
  else if (e.rot === 0) meldung = ['warnung', `Alle grün – aber nur dank Retries: ${e.flaky} Läufe waren erst im zweiten oder dritten Versuch grün. Das Problem ist versteckt, nicht gelöst.`];
  else meldung = ['gefahr', `${e.rot} von 200 Läufen rot (${zahl((e.rot / 200) * 100, 1)} %), ohne dass sich der Code geändert hat. Das ist ein Flaky Test.`];

  return (
    <Rahmen titel="Warten auf die Anwendung: Sleep oder Bedingung?" symbol="⏱️">
      <Knoepfe titel="Strategie im Test" wert={strategie} setze={setStrategie} optionen={Object.entries(STRATEGIEN)} />
      <Knoepfe titel="Wo läuft der Test?" wert={umgebung} setze={setUmgebung} optionen={Object.entries(UMGEBUNGEN).map(([k, v]) => [k, v.name])} />
      <div className={styles.raster}>
        {strategie === 'sleep' ? (
          <Schieber label="Feste Wartezeit" wert={sleepMs} setze={setSleep} min={250} max={6000} schritt={250} anzeige={sek(sleepMs)} />
        ) : (
          <Schieber label="Timeout (maximale Wartezeit)" wert={timeoutMs} setze={setTimeout_} min={1000} max={30000} schritt={1000} anzeige={sek(timeoutMs)} />
        )}
        <Knoepfe titel="Retries bei Rot" wert={retries} setze={setRetries} optionen={[[0, 'keine'], [1, '1'], [2, '2']]} />
      </div>

      <Histogramm dauern={e.dauern} grenze={grenze} />

      <div className={styles.ergebnis}>
        <p style={{marginBottom: '0.3rem'}}>
          Grün: <strong>{e.gruen}</strong> · Rot: <strong className={e.rot ? styles.nichtOk : undefined}>{e.rot}</strong> · davon erst beim Retry grün: <strong>{e.flaky}</strong>
        </p>
        <p style={{marginBottom: '0.3rem'}}>
          Mittlere Dauer pro Lauf: <strong>{sek(e.mittel)}</strong> · 200 Läufe zusammen: <strong>{sek(e.gesamt)}</strong>
        </p>
        <Meldung zustand={meldung[0]}>{meldung[1]}</Meldung>
      </div>
      <div style={{textAlign: 'center'}}>
        <button type="button" className="button button--link button--sm" onClick={() => setSeed(seed + 1)}>Neu würfeln</button>
      </div>
    </Rahmen>
  );
}

const VORLAGEN = {
  pyramide: [500, 80, 10],
  eistuete: [30, 20, 150],
  sanduhr: [400, 5, 80],
  nurUnit: [800, 0, 0],
};

function Balken({werte}) {
  const max = Math.max(...werte, 1);
  const farben = [FARBEN.gruen, FARBEN.blau, FARBEN.orange];
  const namen = ['E2E', 'API', 'Unit'];
  const reihen = [werte[2], werte[1], werte[0]];
  return (
    <svg viewBox="0 0 400 110" className={styles.netz} style={{maxWidth: 480}} role="img" aria-label="Form der Testsuite">
      {reihen.map((n, i) => {
        const b = Math.max(2, (n / max) * 300);
        return (
          <g key={i}>
            <rect x={200 - b / 2} y={8 + i * 32} width={b} height="26" fill={farben[2 - i]} opacity="0.85" rx="3" />
            <text x={200} y={26 + i * 32} fontSize="11" textAnchor="middle" fill="#fff" fontWeight="700" style={{paintOrder: 'stroke'}} stroke="rgba(0,0,0,0.45)" strokeWidth="2.5">{namen[i]}: {n}</text>
          </g>
        );
      })}
    </svg>
  );
}

export function PyramidenRechner() {
  const [unit, setUnit] = useState(500);
  const [api, setApi] = useState(80);
  const [e2e, setE2e] = useState(10);
  const p = pyramide({unit, api, e2e});
  const vorlage = (k) => {
    const [u, a, e] = VORLAGEN[k];
    setUnit(u);
    setApi(a);
    setE2e(e);
  };
  const minuten = p.laufzeit / 60;

  return (
    <Rahmen titel="Testpyramide oder Eistüte?" symbol="🔺">
      <div style={{display: 'flex', gap: '0.4rem', flexWrap: 'wrap', justifyContent: 'center', marginBottom: '0.5rem'}}>
        {[['pyramide', 'Pyramide'], ['eistuete', 'Eistüte'], ['sanduhr', 'Sanduhr'], ['nurUnit', 'Nur Unit-Tests']].map(([k, n]) => (
          <button key={k} type="button" className="button button--outline button--secondary button--sm" onClick={() => vorlage(k)}>{n}</button>
        ))}
      </div>
      <div className={styles.raster}>
        <Schieber label="Unit-Tests" wert={unit} setze={setUnit} min={0} max={1000} schritt={10} />
        <Schieber label="API-/Integrationstests" wert={api} setze={setApi} min={0} max={300} schritt={5} />
        <Schieber label="E2E-Tests im Browser" wert={e2e} setze={setE2e} min={0} max={200} schritt={1} />
      </div>
      <Balken werte={[unit, api, e2e]} />
      <div className={styles.ergebnis}>
        <p style={{marginBottom: '0.3rem'}}>Form: <strong>{p.form}</strong></p>
        <p style={{marginBottom: '0.3rem'}}>
          Laufzeit (4 parallele Worker): <strong>{minuten < 1 ? sek(p.laufzeit * 1000) : `${zahl(minuten, 1)} min`}</strong> ·
          Fehlalarm in einem Lauf: <strong className={p.fehlalarm > 0.3 ? styles.nichtOk : undefined}>{zahl(p.fehlalarm * 100, 0)} %</strong>
        </p>
        <p style={{marginBottom: '0.3rem'}}>
          Gefundene Fehler: <strong>{zahl(p.fehlerGefunden * 100, 0)} %</strong> · Suche nach der Ursache: im Mittel <strong>{zahl(p.diagnose, 0)} min</strong> pro Fehler
        </p>
        {p.form === 'Eistüte' && <Meldung zustand="gefahr">Lange Laufzeit, viele grundlos rote Läufe und lange Fehlersuche: Jeder rote E2E-Test kann alles Mögliche bedeuten.</Meldung>}
        {p.form === 'Pyramide' && p.fehlerGefunden > 0.85 && <Meldung>Schnell, stabil und aussagekräftig: Viele Fehler fängt schon ein Unit-Test, der genau sagt, wo es klemmt.</Meldung>}
        {e2e === 0 && unit + api > 0 && <Meldung zustand="warnung">Ohne E2E-Tests bleiben Fehler in Oberfläche und Abläufen unentdeckt – ein paar wenige lohnen sich.</Meldung>}
      </div>
      <p className={styles.klein}>
        Vereinfachtes Modell: je Ebene typische Laufzeit ({EBENEN.unit.dauer * 1000} ms, {zahl(EBENEN.api.dauer, 1)} s, {EBENEN.e2e.dauer} s), Fehlalarmrate und
        Diagnosezeit. 60 % der Fehler sind Logikfehler (jede Ebene kann sie finden), 25 % Zusammenspiel (ab API), 15 % Oberfläche (nur E2E).
        Mehr Tests einer Ebene finden immer weniger zusätzliche Fehler.
      </p>
    </Rahmen>
  );
}

export function LocatorWerkstatt() {
  const [aktiv, setAktiv] = useState([]);
  const ergebnis = pruefeLocators(aktiv);
  const umschalten = (k) => setAktiv(aktiv.includes(k) ? aktiv.filter((x) => x !== k) : [...aktiv, k]);
  const halten = ergebnis.filter((e) => e.haelt).length;

  return (
    <Rahmen titel="Locator-Werkstatt: Welcher Selektor überlebt?" symbol="🎯">
      <p className={styles.klein} style={{marginTop: 0}}>Die Entwickler ändern die Seite. Schalte Änderungen zu und beobachte, welche Locators den Anmelde-Button noch finden.</p>
      <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '0.2rem 1rem', marginBottom: '0.5rem'}}>
        {Object.entries(AENDERUNGEN).map(([k, text]) => (
          <label key={k} className={styles.klein}>
            <input type="checkbox" checked={aktiv.includes(k)} onChange={() => umschalten(k)} /> {text}
          </label>
        ))}
      </div>
      <pre style={{fontSize: '0.75rem', maxHeight: '15rem'}}>{seitenHtml(aktiv)}</pre>
      <ul style={{listStyle: 'none', paddingLeft: 0}}>
        {LOCATORS.map((l, i) => {
          const e = ergebnis[i];
          return (
            <li key={l.id} style={{marginBottom: '0.35rem'}}>
              <span style={{color: e.haelt ? 'var(--ifm-color-success-darker)' : FARBEN.rot, fontWeight: 700}}>{e.haelt ? '✓' : '✗'}</span>{' '}
              <code style={{fontSize: '0.78rem'}}>{l.code}</code> <span className={styles.klein}>({l.art})</span>
              {e.gruende.map((g) => (
                <div key={g} className={styles.klein} style={{marginLeft: '1.2rem'}}>{g}</div>
              ))}
            </li>
          );
        })}
      </ul>
      <Meldung zustand={halten === LOCATORS.length ? 'neutral' : halten === 1 ? 'warnung' : 'neutral'}>
        {aktiv.length === 0
          ? 'Noch alles grün. Schalte die erste Änderung zu.'
          : halten === 1
            ? 'Nur noch data-testid hält – ein Attribut, das ausschließlich für Tests da ist und sich bei Design, Text und Sprache nicht ändert. GetByRole bleibt trotzdem erste Wahl, wo Texte stabil sind: Es prüft nebenbei die Barrierefreiheit.'
            : `${halten} von ${LOCATORS.length} Locators finden den Button noch.`}
      </Meldung>
    </Rahmen>
  );
}
