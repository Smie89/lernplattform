import React, {useMemo, useState} from 'react';
import {
  RABATT_CODE, ANWEISUNGEN, ZWEIGE, rabattMitSpur, ueberdeckung, IMPLEMENTIERUNGEN, grenzwerte, pruefeWerte, simuliereLast,
} from '@site/src/lib/sim-it.mjs';
import {Rahmen, Schieber, Feld, Meldung, Diagramm, Legende, FARBEN, zahl, styles} from './Bausteine';

/*
 * Simulationen im Bereich Softwaretest und Testautomation:
 *   <UeberdeckungSim />  Anweisungs- und Zweigüberdeckung am Rabattrechner
 *   <GrenzwertJaeger />  versteckten Grenzfehler mit Testwerten finden
 *   <LastSim />          Warteschlange: Last, Antwortzeit, Perzentile
 */

// ---------- Überdeckung ----------

const ENTSCHEIDUNG = {3: ['3w', '3f'], 5: ['5w', '5f'], 7: ['7w', '7f']};

function Balken({wert, farbe}) {
  return (
    <div style={{background: 'var(--ifm-color-emphasis-200)', borderRadius: 6, height: 12, overflow: 'hidden'}}>
      <div style={{width: `${wert}%`, background: farbe, height: '100%', transition: 'width 0.3s'}} />
    </div>
  );
}

export function UeberdeckungSim() {
  const [tests, setTests] = useState([{summe: 200, stammkunde: true}]);
  const [summe, setSumme] = useState(50);
  const [stammkunde, setStammkunde] = useState(false);
  const u = ueberdeckung(tests);
  const fehlendeZweige = ZWEIGE.filter((z) => !u.zweige.has(z));
  const zweigName = {'3w': 'summe ≥ 100', '3f': 'summe < 100', '5w': 'Stammkunde', '5f': 'kein Stammkunde', '7w': 'Rabatt gedeckelt', '7f': 'Rabatt nicht gedeckelt'};

  return (
    <Rahmen titel="Überdeckung ausprobieren">
      <p className={styles.klein} style={{marginBottom: '0.5rem'}}>
        Füge Testfälle hinzu und beobachte, welche Zeilen (grün) und welche Zweige (✓) sie durchlaufen.
      </p>
      <pre style={{fontSize: '0.8rem', padding: '0.5rem 0', overflowX: 'auto'}}>
        {RABATT_CODE.map((zeile, i) => {
          const nr = i + 1;
          const ausfuehrbar = ANWEISUNGEN.includes(nr);
          const gelaufen = u.zeilen.has(nr);
          const hintergrund = !ausfuehrbar ? 'transparent' : gelaufen ? 'rgba(46,157,58,0.22)' : 'rgba(229,57,53,0.18)';
          return (
            <div key={nr} style={{background: hintergrund, padding: '0 0.6rem', display: 'flex', gap: '0.6rem'}}>
              <span style={{opacity: 0.5, minWidth: '1.2rem', textAlign: 'right'}}>{nr}</span>
              <span style={{flex: 1, whiteSpace: 'pre'}}>{zeile}</span>
              {ENTSCHEIDUNG[nr] && (
                <span style={{whiteSpace: 'nowrap'}}>
                  {ENTSCHEIDUNG[nr].map((z) => (
                    <span key={z} title={zweigName[z]} style={{marginLeft: '0.4rem', fontWeight: 700, color: u.zweige.has(z) ? FARBEN.gruen : FARBEN.rot}}>
                      {z.endsWith('w') ? 'wahr' : 'falsch'} {u.zweige.has(z) ? '✓' : '✗'}
                    </span>
                  ))}
                </span>
              )}
            </div>
          );
        })}
      </pre>

      <div className={styles.raster}>
        <div>
          <div className={styles.label}>Anweisungsüberdeckung: <strong>{u.anweisung} %</strong> ({u.zeilen.size} von {ANWEISUNGEN.length})</div>
          <Balken wert={u.anweisung} farbe={FARBEN.blau} />
        </div>
        <div>
          <div className={styles.label}>Zweigüberdeckung: <strong>{u.zweig} %</strong> ({u.zweige.size} von {ZWEIGE.length})</div>
          <Balken wert={u.zweig} farbe={FARBEN.orange} />
        </div>
      </div>

      <div className={styles.raster} style={{marginTop: '0.8rem', alignItems: 'end'}}>
        <Feld label="summe in €">
          <input type="number" min="0" step="10" value={summe} onChange={(e) => setSumme(Number(e.target.value))} />
        </Feld>
        <label className={styles.klein} style={{display: 'flex', gap: '0.4rem', alignItems: 'center'}}>
          <input type="checkbox" checked={stammkunde} onChange={(e) => setStammkunde(e.target.checked)} /> Stammkunde
        </label>
        <div style={{display: 'flex', gap: '0.4rem', flexWrap: 'wrap'}}>
          <button type="button" className="button button--primary button--sm" onClick={() => setTests([...tests, {summe, stammkunde}])}>Test hinzufügen</button>
          <button type="button" className="button button--secondary button--sm" onClick={() => setTests([])}>Alle löschen</button>
        </div>
      </div>

      <div className={styles.ergebnis}>
        {tests.length === 0 ? <p className={styles.klein}>Noch kein Testfall – nichts ist überdeckt.</p> : (
          <ol className={styles.klein} style={{marginBottom: '0.5rem'}}>
            {tests.map((t, i) => {
              const r = rabattMitSpur(t.summe, t.stammkunde);
              return (
                <li key={i}>
                  Rabatt({zahl(t.summe, 2)} €, {t.stammkunde ? 'Stammkunde' : 'kein Stammkunde'}) = {zahl(r.ergebnis, 2)} € ({zahl(r.satz * 100, 0)} %){' '}
                  <button type="button" className="button button--link button--sm" onClick={() => setTests(tests.filter((_, k) => k !== i))} aria-label={`Test ${i + 1} entfernen`}>entfernen</button>
                </li>
              );
            })}
          </ol>
        )}
        {u.zweig === 100 ? (
          <Meldung>Alle Zweige durchlaufen – {tests.length} Tests reichen dafür. Prüfe: Wäre es mit weniger gegangen?</Meldung>
        ) : u.anweisung === 100 ? (
          <Meldung zustand="warnung">100 % Anweisungen, aber nur {u.zweig} % Zweige. Nie durchlaufen: {fehlendeZweige.map((z) => zweigName[z]).join(', ')}.</Meldung>
        ) : tests.length > 0 ? (
          <Meldung zustand="neutral">Noch offen: {fehlendeZweige.map((z) => zweigName[z]).join(', ')}.</Meldung>
        ) : null}
      </div>
    </Rahmen>
  );
}

// ---------- Grenzwert-Jäger ----------

const zufallsImpl = (ausser) => {
  let i;
  do i = Math.floor(Math.random() * IMPLEMENTIERUNGEN.length);
  while (i === ausser);
  return i;
};

export function GrenzwertJaeger() {
  const [impl, setImpl] = useState(1);
  const [eingabe, setEingabe] = useState('50');
  const [aufgedeckt, setAufgedeckt] = useState(false);
  const werte = eingabe.split(/[;,\s]+/).filter(Boolean).map(Number).filter(Number.isFinite);
  const ergebnisse = pruefeWerte(IMPLEMENTIERUNGEN[impl], werte);
  const gefunden = ergebnisse.filter((e) => e.gefunden);
  const gw = grenzwerte(1, 99);

  return (
    <Rahmen titel="Grenzwert-Jäger" symbol="🎯">
      <p className={styles.klein}>
        <strong>Anforderung:</strong> Bestellmengen von <strong>1 bis 99</strong> sind gültig, alles andere wird abgelehnt.
        Die Implementierung ist versteckt – vielleicht ist sie richtig, vielleicht steckt ein Grenzfehler drin. Finde ihn mit
        möglichst wenigen Testwerten.
      </p>
      <Feld label="Testwerte (durch Komma getrennt)">
        <input type="text" inputMode="numeric" value={eingabe} onChange={(e) => setEingabe(e.target.value)} />
      </Feld>
      <div style={{display: 'flex', gap: '0.4rem', flexWrap: 'wrap', margin: '0.6rem 0'}}>
        <button type="button" className="button button--secondary button--sm" onClick={() => setEingabe(gw.zweiWert.join(', '))}>2-Wert-Grenzwerte</button>
        <button type="button" className="button button--secondary button--sm" onClick={() => setEingabe(gw.dreiWert.join(', '))}>3-Wert-Grenzwerte</button>
        <button type="button" className="button button--secondary button--sm" onClick={() => setAufgedeckt(true)}>Code aufdecken</button>
        <button type="button" className="button button--primary button--sm" onClick={() => { setImpl(zufallsImpl(impl)); setAufgedeckt(false); setEingabe('50'); }}>Neue Implementierung</button>
      </div>
      <div style={{overflowX: 'auto'}}>
        <table style={{fontSize: '0.85rem'}}>
          <thead><tr><th>Wert</th><th>erwartet</th><th>System sagt</th><th>Ergebnis</th></tr></thead>
          <tbody>
            {ergebnisse.map((e, i) => (
              <tr key={`${e.wert}-${i}`}>
                <td>{e.wert}</td>
                <td>{e.soll ? 'gültig' : 'ungültig'}</td>
                <td>{e.ist ? 'gültig' : 'ungültig'}</td>
                <td className={e.gefunden ? styles.nichtOk : styles.ok}>{e.gefunden ? '❌ Fehler!' : '✓ bestanden'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={styles.ergebnis}>
        {gefunden.length > 0 ? (
          <Meldung zustand="gefahr">Fehler gefunden – entlarvt {gefunden.length === 1 ? 'hat ihn der Wert' : 'haben ihn die Werte'} {gefunden.map((e) => e.wert).join(', ')}. Du hast {werte.length} Testwerte eingesetzt.</Meldung>
        ) : (
          <Meldung zustand="neutral">Alle {werte.length} Tests bestanden. Heißt das, der Code ist richtig – oder haben deine Werte nur die Grenzen verfehlt?</Meldung>
        )}
        {aufgedeckt && (
          <p className={styles.klein}>
            Implementierung: <code>{IMPLEMENTIERUNGEN[impl].code}</code> –{' '}
            {IMPLEMENTIERUNGEN[impl].fehler ? 'fehlerhaft.' : 'diese ist richtig.'}
          </p>
        )}
      </div>
    </Rahmen>
  );
}

// ---------- Last und Antwortzeit ----------

export function LastSim() {
  const [rate, setRate] = useState(7);
  const [bedienzeit, setBedienzeit] = useState(100);
  const [worker, setWorker] = useState(1);
  const [seed, setSeed] = useState(1);

  const r = useMemo(() => simuliereLast({rate, bedienzeit, worker, anzahl: 3000, seed}), [rate, bedienzeit, worker, seed]);
  const kurve = useMemo(() => {
    const punkte = [];
    for (let rho = 0.05; rho < 0.96; rho += 0.05) {
      const s = simuliereLast({rate: (rho * worker * 1000) / bedienzeit, bedienzeit, worker, anzahl: 3000, seed: 11});
      punkte.push([rho * 100, s.mittel, s.p95]);
    }
    return punkte;
  }, [bedienzeit, worker]);

  const ueberlast = r.auslastung >= 1;
  const roh = Math.max(...kurve.map((p) => p[2]));
  const stufe = 10 ** Math.floor(Math.log10(roh));
  const yMax = Math.ceil(roh / stufe) * stufe;

  // Histogramm der Antwortzeiten bis p99
  const grenze = r.p99 * 1.1;
  const klassen = 24;
  const breite = grenze / klassen;
  const haeufig = new Array(klassen).fill(0);
  r.antwortzeiten.forEach((t) => { if (t < grenze) haeufig[Math.floor(t / breite)]++; });
  const hMax = Math.max(...haeufig);
  const x = (t) => 10 + (t / grenze) * 380;
  const marken = [['Ø', r.mittel, FARBEN.lila], ['p50', r.p50, FARBEN.blau], ['p95', r.p95, FARBEN.orange], ['p99', r.p99, FARBEN.rot]];

  return (
    <Rahmen titel="Last und Antwortzeit">
      <div className={styles.raster}>
        <Schieber label="Anfragen pro Sekunde" wert={rate} setze={setRate} min={1} max={40} />
        <Schieber label="Bearbeitungszeit (Mittel)" wert={bedienzeit} setze={setBedienzeit} min={20} max={400} schritt={10} anzeige={`${bedienzeit} ms`} />
        <Schieber label="Parallele Worker" wert={worker} setze={setWorker} min={1} max={8} />
      </div>
      <p className={styles.klein} style={{marginTop: '0.5rem'}}>
        Auslastung: <strong className={ueberlast ? styles.nichtOk : r.auslastung > 0.8 ? styles.warnung : undefined}>{zahl(r.auslastung * 100, 0)} %</strong>{' '}
        (Anfragen/s × Bearbeitungszeit ÷ Worker) · 3000 simulierte Anfragen{' '}
        <button type="button" className="button button--link button--sm" onClick={() => setSeed(seed + 1)}>neu würfeln</button>
      </p>

      <svg viewBox="0 0 400 150" className={styles.netz} style={{maxWidth: 560}} role="img" aria-label="Verteilung der Antwortzeiten">
        {haeufig.map((h, i) => (
          <rect key={i} x={x(i * breite) + 0.5} y={120 - (h / hMax) * 100} width={380 / klassen - 1} height={(h / hMax) * 100} fill="var(--ifm-color-emphasis-400)" />
        ))}
        <line x1="10" x2="390" y1="120" y2="120" stroke="currentColor" />
        {marken.map(([n, t, f], i) => (
          <g key={n}>
            <line x1={x(t)} x2={x(t)} y1={14} y2={120} stroke={f} strokeWidth="2.5" />
            <text x={x(t) + 3} y={12 + i * 0} fontSize="10" fill={f} fontWeight="700" transform={`translate(0 ${i * 11})`}>{n}</text>
          </g>
        ))}
        <text x="10" y="138" fontSize="10" fill="currentColor">0 ms</text>
        <text x="390" y="138" fontSize="10" textAnchor="end" fill="currentColor">{zahl(grenze, 0)} ms</text>
        <text x="200" y="148" fontSize="10" textAnchor="middle" fill="currentColor">Antwortzeit – Häufigkeit</text>
      </svg>

      <div style={{overflowX: 'auto'}}>
        <table style={{fontSize: '0.85rem', margin: '0.5rem auto'}}>
          <tbody>
            <tr>{marken.map(([n, , f]) => <th key={n} style={{color: f}}>{n === 'Ø' ? 'Durchschnitt' : n}</th>)}<th>Maximum</th></tr>
            <tr>{marken.map(([n, t]) => <td key={n}>{zahl(t, 0)} ms</td>)}<td>{zahl(r.max, 0)} ms</td></tr>
          </tbody>
        </table>
      </div>

      <Diagramm
        label="Antwortzeit über der Auslastung"
        linien={[
          {name: 'mittel', punkte: kurve.map(([a, m]) => [a, m]), farbe: FARBEN.lila},
          {name: 'p95', punkte: kurve.map(([a, , p]) => [a, p]), farbe: FARBEN.orange},
        ]}
        xMax={100}
        yMax={yMax}
        xText="Auslastung in %"
        yText="ms"
        yFormat={(y) => zahl(y, 0)}
        xMarken={ueberlast ? [] : [{x: r.auslastung * 100, text: 'jetzt'}]}
        hoehe={200}
      />
      <Legende eintraege={[[FARBEN.lila, 'Durchschnitt'], [FARBEN.orange, 'p95']]} />

      <div className={styles.ergebnis}>
        {ueberlast ? (
          <Meldung zustand="gefahr">Überlast: Es kommen mehr Anfragen, als bearbeitet werden können. Die Warteschlange wächst ohne Ende – je länger der Test läuft, desto schlimmer.</Meldung>
        ) : r.auslastung > 0.8 ? (
          <Meldung zustand="warnung">Über 80 % Auslastung steigt die Antwortzeit steil an – kleine Lastspitzen erzeugen lange Warteschlangen. p95 ist {zahl(r.p95 / bedienzeit, 1)}-mal so lang wie die reine Bearbeitungszeit.</Meldung>
        ) : r.auslastung > 0.5 ? (
          <Meldung zustand="neutral">Die Warteschlange macht sich bemerkbar: p95 ist schon {zahl(r.p95 / bedienzeit, 1)}-mal so lang wie die reine Bearbeitungszeit, der Durchschnitt nur {zahl(r.mittel / bedienzeit, 1)}-mal.</Meldung>
        ) : (
          <Meldung>Genug Reserve: p95 ist {zahl(r.p95 / bedienzeit, 1)}-mal die Bearbeitungszeit. Erhöhe die Last oder nimm Worker weg und beobachte p95.</Meldung>
        )}
      </div>
    </Rahmen>
  );
}
