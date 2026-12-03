import React, {useMemo, useState} from 'react';
import {Rahmen, Knoepfe, Meldung, styles} from '../Simulation/Bausteine';
import {erzeugeHaus, messe, auswerten, erwartetRpe, KATEGORIEN, MESSUNGEN, FEHLER} from '../../lib/pruefsim.mjs';

const zelle = {padding: '0.25rem 0.4rem', fontSize: '0.85rem', verticalAlign: 'top'};
const FARBE = {ok: 'var(--ifm-color-success-darker)', mangel: 'var(--ifm-color-danger)', gefahr: 'var(--ifm-color-danger)', info: undefined};
const ZEICHEN = {ok: '✓', mangel: '✗', gefahr: '⛔', info: ''};

const neuerSeed = () => Math.floor(Math.random() * 1e9);

export default function PruefSimulator() {
  const [seed, setSeed] = useState(1);
  const haus = useMemo(() => erzeugeHaus(seed), [seed]);
  const [aktiv, setAktiv] = useState(1);
  const [messfolge, setMessfolge] = useState([]);
  const [urteile, setUrteile] = useState({});
  const [ergebnis, setErgebnis] = useState(null);
  const [warnung, setWarnung] = useState(null);

  const neu = () => {
    setSeed(neuerSeed());
    setMessfolge([]);
    setUrteile({});
    setErgebnis(null);
    setWarnung(null);
    setAktiv(1);
  };

  const kreis = haus.kreise.find((k) => k.id === aktiv);
  const gemessen = (id, art) => messfolge.some(([i, a]) => i === id && a === art);

  const miss = (art) => {
    if (ergebnis) return;
    const unterSpannung = art === 'zs' || art === 'rcd';
    if (unterSpannung && !gemessen(aktiv, 'niederohm')) {
      setWarnung('Vorsicht: Du misst unter Spannung, ohne vorher die Durchgängigkeit des Schutzleiters nachgewiesen zu haben. Ist der PE unterbrochen, kann der Prüfstrom das Gehäuse unter Spannung setzen. Erst Niederohm, dann Zs und RCD.');
    } else {
      setWarnung(null);
    }
    if (!gemessen(aktiv, art)) setMessfolge([...messfolge, [aktiv, art]]);
  };

  const abgeben = () => setErgebnis(auswerten(haus, urteile, messfolge));
  const alleBeurteilt = haus.kreise.every((k) => urteile[k.id]);

  return (
    <Rahmen titel="Prüf-Simulator: Erstprüfung eines Einfamilienhauses" symbol="🏠">
      <p className={styles.klein} style={{marginTop: 0}}>
        In 2 bis 3 Stromkreisen steckt ein Fehler. Wähle einen Stromkreis, miss, und trag dein Urteil ins Protokoll ein.
        Alle Stromkreise: NYM-J, eigener RCD 30 mA Typ A, Netz TN-C-S, Ze = 0,35 Ω.
      </p>

      <div style={{overflowX: 'auto'}}>
        <table style={{width: '100%', display: 'table'}}>
          <thead>
            <tr>
              <th style={zelle}>Nr.</th>
              <th style={zelle}>Stromkreis</th>
              <th style={zelle}>Schutzorgan</th>
              <th style={zelle}>Leitung</th>
            </tr>
          </thead>
          <tbody>
            {haus.kreise.map((k) => (
              <tr key={k.id} style={k.id === aktiv ? {outline: '2px solid var(--ifm-color-primary)'} : undefined}>
                <td style={zelle}>F{k.id}</td>
                <td style={zelle}>{k.name}</td>
                <td style={zelle}>{k.phasen === 3 ? '3 × ' : ''}{k.ls}{k.in}</td>
                <td style={zelle}>{k.phasen === 3 ? '5' : '3'} × {String(k.a).replace('.', ',')} mm², {k.l} m</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Knoepfe titel="Stromkreis wählen" wert={aktiv} setze={(id) => { setAktiv(id); setWarnung(null); }} optionen={haus.kreise.map((k) => [k.id, `F${k.id}`])} />

      <div style={{display: 'flex', gap: '0.4rem', flexWrap: 'wrap', justifyContent: 'center', marginBottom: '0.5rem'}}>
        {MESSUNGEN.map(([art, name]) => (
          <button key={art} type="button" className="button button--sm button--secondary" disabled={!!ergebnis} onClick={() => miss(art)}>
            {gemessen(aktiv, art) ? '✓ ' : ''}{name}
          </button>
        ))}
      </div>
      {warnung && <Meldung zustand="warnung">{warnung}</Meldung>}

      <div className={styles.ergebnis}>
        <strong>Messwerte F{kreis.id} – {kreis.name}</strong>
        {MESSUNGEN.filter(([art]) => gemessen(aktiv, art)).length === 0 && <p className={styles.klein}>Noch nichts gemessen.</p>}
        <ul style={{marginBottom: 0}}>
          {MESSUNGEN.filter(([art]) => gemessen(aktiv, art)).map(([art, name]) => {
            const m = messe(kreis, art);
            return (
              <li key={art} style={{color: FARBE[m.bewertung]}}>
                <strong>{name}:</strong> {m.anzeige} {ZEICHEN[m.bewertung]}
                {art === 'niederohm' && Number.isFinite(m.werte.r) && (
                  <span className={styles.klein}> – Richtwert ρ·l/A ≈ {erwartetRpe(kreis).toFixed(2).replace('.', ',')} Ω</span>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <h4 style={{marginTop: '1rem'}}>Prüfprotokoll</h4>
      <div style={{overflowX: 'auto'}}>
        <table style={{width: '100%', display: 'table'}}>
          <thead>
            <tr>
              <th style={zelle}>Nr.</th>
              <th style={zelle}>Gemessen</th>
              <th style={zelle}>Urteil</th>
            </tr>
          </thead>
          <tbody>
            {haus.kreise.map((k) => (
              <tr key={k.id}>
                <td style={zelle}>F{k.id}</td>
                <td style={zelle}>{MESSUNGEN.filter(([art]) => gemessen(k.id, art)).length} von {MESSUNGEN.length}</td>
                <td style={zelle}>
                  <select
                    aria-label={`Urteil für F${k.id}`}
                    value={urteile[k.id] ?? ''}
                    disabled={!!ergebnis}
                    onChange={(e) => setUrteile({...urteile, [k.id]: e.target.value})}
                    style={{maxWidth: '100%'}}>
                    <option value="">– bitte wählen –</option>
                    {KATEGORIEN.map(([wert, text]) => (
                      <option key={wert} value={wert}>{text}</option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{display: 'flex', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'center', margin: '0.5rem 0'}}>
        <button type="button" className="button button--primary button--sm" disabled={!alleBeurteilt || !!ergebnis} onClick={abgeben}>
          Protokoll abgeben
        </button>
        <button type="button" className="button button--outline button--secondary button--sm" onClick={neu}>
          Neues Haus
        </button>
      </div>
      {!alleBeurteilt && !ergebnis && <p className={styles.klein} style={{textAlign: 'center'}}>Zum Abgeben jeden Stromkreis beurteilen.</p>}

      {ergebnis && (
        <div className={styles.ergebnis}>
          <Meldung zustand={ergebnis.punkte === ergebnis.von ? 'ok' : ergebnis.punkte >= ergebnis.von - 1 ? 'warnung' : 'gefahr'}>
            {ergebnis.punkte} von {ergebnis.von} Stromkreisen richtig beurteilt.
          </Meldung>
          <ul>
            {ergebnis.ergebnisse.map((e) => (
              <li key={e.id} style={{marginBottom: '0.4rem'}}>
                <strong>F{e.id} {e.name}:</strong> {e.richtig ? '✅' : '❌'}{' '}
                {e.fehler ? FEHLER[e.fehler].text : 'Kein Fehler – der Stromkreis ist in Ordnung.'}
                {e.fehlend.length > 0 && (
                  <span className={styles.klein}> Nicht gemessen: {e.fehlend.map((a) => MESSUNGEN.find(([x]) => x === a)[1]).join(', ')}.</span>
                )}
                {e.reihenfolgeFalsch && <span className={styles.klein}> ⚠️ Unter Spannung gemessen, bevor der Schutzleiter geprüft war.</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Rahmen>
  );
}
