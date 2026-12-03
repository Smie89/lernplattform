import React, {useState} from 'react';
import {Rahmen, Knoepfe, Meldung, FARBEN, styles} from './Bausteine';
import {start, weiter, fertig, bewertung, SZENARIEN, STUFEN} from '../../lib/sim-sql.mjs';

const FARBE = {ok: undefined, warte: FARBEN.orange, fehler: FARBEN.rot, info: FARBEN.grau};
const STATUS = {aktiv: 'aktiv', committed: 'COMMIT ✓', rolledback: 'ROLLBACK', abgebrochen: 'abgebrochen ✗'};
const zelle = {padding: '0.3rem 0.45rem', fontSize: '0.8rem', verticalAlign: 'top', width: '50%'};

function Eintrag({e}) {
  return (
    <div>
      <code style={{whiteSpace: 'pre-wrap', fontSize: '0.75rem', display: 'block'}}>{e.sql}</code>
      <div style={{color: FARBE[e.art], fontWeight: e.art === 'ok' ? 400 : 700, whiteSpace: 'pre-wrap'}}>→ {e.ausgabe}</div>
    </div>
  );
}

export default function TransaktionsSimulator() {
  const [szenario, setSzenario] = useState('lostUpdate');
  const [stufe, setStufe] = useState('RC');
  const [z, setZ] = useState(() => start('lostUpdate', 'RC'));

  const neu = (sz, st) => {
    setSzenario(sz);
    setStufe(st);
    setZ(start(sz, st));
  };
  const alles = () => {
    let n = z;
    while (!fertig(n)) n = weiter(n);
    setZ(n);
  };
  const naechster = fertig(z) ? null : SZENARIEN[szenario].schritte[z.position];
  const ende = fertig(z);
  const urteil = ende ? bewertung(z) : null;

  return (
    <Rahmen titel="Zwei Sitzungen, eine Datenbank" symbol="🔀">
      <Knoepfe titel="Szenario" wert={szenario} setze={(s) => neu(s, stufe)} optionen={Object.entries(SZENARIEN).map(([k, v]) => [k, v.titel])} />
      <Knoepfe titel="Isolationsstufe (beide Sitzungen)" wert={stufe} setze={(s) => neu(szenario, s)} optionen={STUFEN} />

      <div style={{overflowX: 'auto'}}>
        <table style={{width: '100%', display: 'table', tableLayout: 'fixed'}}>
          <thead>
            <tr>
              <th style={zelle}>Sitzung A · {STATUS[z.txs.A.status]}</th>
              <th style={zelle}>Sitzung B · {STATUS[z.txs.B.status]}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={zelle} className={styles.klein}>BEGIN ISOLATION LEVEL …</td>
              <td style={zelle} className={styles.klein}>BEGIN ISOLATION LEVEL …</td>
            </tr>
            {z.log.map((e, i) => (
              <tr key={i}>
                <td style={zelle}>{e.tx === 'A' && <Eintrag e={e} />}</td>
                <td style={zelle}>{e.tx === 'B' && <Eintrag e={e} />}</td>
              </tr>
            ))}
            {naechster && (
              <tr style={{opacity: 0.5}}>
                <td style={zelle}>{naechster.tx === 'A' && <code style={{whiteSpace: 'pre-wrap', fontSize: '0.75rem'}}>{naechster.sql}</code>}</td>
                <td style={zelle}>{naechster.tx === 'B' && <code style={{whiteSpace: 'pre-wrap', fontSize: '0.75rem'}}>{naechster.sql}</code>}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div style={{display: 'flex', gap: '0.4rem', justifyContent: 'center', flexWrap: 'wrap', margin: '0.5rem 0'}}>
        <button type="button" className="button button--primary button--sm" disabled={ende} onClick={() => setZ(weiter(z))}>
          {naechster ? `Weiter: Sitzung ${naechster.tx} ▶` : 'Fertig'}
        </button>
        <button type="button" className="button button--secondary button--sm" disabled={ende} onClick={alles}>Alles ausführen</button>
        <button type="button" className="button button--outline button--secondary button--sm" onClick={() => setZ(start(szenario, stufe))}>Von vorn</button>
      </div>

      <div className={styles.ergebnis}>
        <p style={{marginBottom: '0.3rem'}}>
          <strong>Gespeichert (bestätigt):</strong>{' '}
          {Object.entries(z.daten).map(([k, v]) => `${k} = ${v}`).join(' · ')}
        </p>
        {['A', 'B'].map((t) => {
          const offen = Object.entries(z.txs[t].schreibt);
          return offen.length > 0 && z.txs[t].status === 'aktiv' ? (
            <p key={t} className={styles.klein} style={{marginBottom: '0.2rem'}}>
              Unbestätigt in {t}: {offen.map(([k, v]) => `${k} = ${v}`).join(' · ')} 🔒
            </p>
          ) : null;
        })}
        {urteil && <Meldung zustand={urteil[0]}>{urteil[1]}</Meldung>}
      </div>
      <p className={styles.klein}>
        Vereinfachtes Modell nach dem Vorbild von PostgreSQL (Schnappschüsse, Zeilensperren, Serialisierungsfehler).
        Read Uncommitted zeigt das Lehrbuchverhalten – PostgreSQL selbst behandelt es wie Read Committed, andere Datenbanken
        erlauben dort tatsächlich Dirty Reads.
      </p>
    </Rahmen>
  );
}
