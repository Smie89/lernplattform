import React, {useMemo, useState} from 'react';
import {Rahmen, Knoepfe, Schieber, Meldung, FARBEN, styles} from './Bausteine';
import {ablauf, SZENARIEN} from '../../lib/sim-netz.mjs';

const SCHICHT_FARBE = {TCP: FARBEN.grau, TLS: FARBEN.lila, HTTP: FARBEN.blau};
const XC = 70;
const XS = 330;
const ZEILE = 34;
const OBEN = 40;

function Diagramm({schritte, bis}) {
  const hoehe = OBEN + schritte.length * ZEILE + 10;
  return (
    <svg viewBox={`0 0 400 ${hoehe}`} className={styles.netz} style={{maxWidth: 520}} role="img" aria-label="Ablaufdiagramm zwischen Client und Server">
      <text x={XC} y="16" textAnchor="middle" fontSize="12" fontWeight="700" fill="currentColor">Client</text>
      <text x={XS} y="16" textAnchor="middle" fontSize="12" fontWeight="700" fill="currentColor">Server :443</text>
      <line x1={XC} y1="24" x2={XC} y2={hoehe - 4} stroke="currentColor" strokeWidth="2" />
      <line x1={XS} y1="24" x2={XS} y2={hoehe - 4} stroke="currentColor" strokeWidth="2" />
      <defs>
        {Object.entries(SCHICHT_FARBE).map(([s, f]) => (
          <marker key={s} id={`pfeil-${s}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={f} />
          </marker>
        ))}
      </defs>
      {schritte.slice(0, bis + 1).map((s, i) => {
        const y = OBEN + i * ZEILE;
        const [x1, x2] = s.von === 'C' ? [XC, XS] : [XS, XC];
        const ende = s.verloren ? x1 + (x2 - x1) * 0.55 : x2;
        const farbe = SCHICHT_FARBE[s.schicht];
        const aktiv = i === bis;
        return (
          <g key={i} opacity={aktiv ? 1 : 0.75}>
            <line x1={x1} y1={y} x2={ende} y2={y + 16} stroke={farbe} strokeWidth={aktiv ? 3 : 2} markerEnd={s.verloren ? undefined : `url(#pfeil-${s.schicht})`} strokeDasharray={s.verschluesselt ? '6 3' : undefined} />
            {s.verloren && <text x={ende} y={y + 21} fontSize="15" textAnchor="middle" fill={FARBEN.rot} fontWeight="700">✕</text>}
            <text x="200" y={y + 4} fontSize="10.5" textAnchor="middle" fill="currentColor" fontWeight={aktiv ? 700 : 400}>
              {s.verschluesselt ? '🔒 ' : ''}{s.name.length > 42 ? `${s.name.slice(0, 40)}…` : s.name}
            </text>
            <text x={s.von === 'C' ? XC - 6 : XS + 6} y={y + 4} fontSize="9" textAnchor={s.von === 'C' ? 'end' : 'start'} fill="currentColor">{s.t} ms</text>
          </g>
        );
      })}
    </svg>
  );
}

export default function TcpTlsSimulator() {
  const [szenario, setSzenario] = useState('normal');
  const [tls, setTls] = useState('1.3');
  const [rtt, setRtt] = useState(100);
  const [schritt, setSchritt] = useState(0);
  const {schritte, ergebnis} = useMemo(() => ablauf({szenario, tls, rtt}), [szenario, tls, rtt]);
  const bis = Math.min(schritt, schritte.length - 1);
  const s = schritte[bis];
  const fertig = bis === schritte.length - 1;

  const neu = (f) => (wert) => {
    f(wert);
    setSchritt(0);
  };

  return (
    <Rahmen titel="TCP und TLS Schritt für Schritt" symbol="🤝">
      <Knoepfe titel="Szenario" wert={szenario} setze={neu(setSzenario)} optionen={Object.entries(SZENARIEN)} />
      <div style={{display: 'flex', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'flex-end'}}>
        <Knoepfe titel="TLS-Version" wert={tls} setze={neu(setTls)} optionen={[['1.3', 'TLS 1.3'], ['1.2', 'TLS 1.2']]} />
        <div style={{minWidth: 200}}>
          <Schieber label="Hin-und-Rück-Zeit (RTT)" wert={rtt} setze={setRtt} min={10} max={300} schritt={10} anzeige={`${rtt} ms`} />
        </div>
      </div>

      <Diagramm schritte={schritte} bis={bis} />

      <div className={styles.ergebnis} aria-live="polite">
        <p style={{marginBottom: '0.3rem'}}>
          <strong>Schritt {bis + 1} von {schritte.length}: {s.von === 'C' ? 'Client → Server' : 'Server → Client'} – {s.name}</strong>
        </p>
        <p className={styles.klein} style={{marginBottom: '0.3rem', fontFamily: 'monospace'}}>
          [{s.schicht}] Flags {s.flags.join(', ')} · seq={s.seq}{s.ack !== undefined ? ` · ack=${s.ack}` : ''} · {s.laenge} Byte Nutzdaten · t = {s.t} ms
        </p>
        <p style={{marginBottom: 0}}>{s.text}</p>
      </div>

      <div style={{display: 'flex', gap: '0.4rem', justifyContent: 'center', flexWrap: 'wrap', margin: '0.5rem 0'}}>
        <button type="button" className="button button--secondary button--sm" disabled={bis === 0} onClick={() => setSchritt(bis - 1)}>◀ Zurück</button>
        <button type="button" className="button button--primary button--sm" disabled={fertig} onClick={() => setSchritt(bis + 1)}>Weiter ▶</button>
        <button type="button" className="button button--outline button--secondary button--sm" onClick={() => setSchritt(fertig ? 0 : schritte.length - 1)}>{fertig ? 'Von vorn' : 'Alles zeigen'}</button>
      </div>

      {fertig && <Meldung zustand={ergebnis.ok ? 'ok' : 'gefahr'}>{ergebnis.meldung}</Meldung>}
      <p className={styles.klein}>
        Farben: <span style={{color: SCHICHT_FARBE.TCP}}>■ TCP</span> · <span style={{color: SCHICHT_FARBE.TLS}}>■ TLS</span> · <span style={{color: SCHICHT_FARBE.HTTP}}>■ HTTP</span> · gestrichelt mit 🔒 = verschlüsselt. Bestätigungen ohne Daten zwischendurch sind weggelassen.
      </p>
    </Rahmen>
  );
}
