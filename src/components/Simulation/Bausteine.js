import React from 'react';
import styles from '../Elektro/styles.module.css';

/*
 * Gemeinsame Bausteine der Simulationen: Rahmen, Knopfgruppe, Schieberegler, Liniendiagramm.
 * Farben über CSS-Variablen – funktioniert im hellen und dunklen Design.
 */

export {styles};

export const zahl = (x, stellen = 2) =>
  Number.isFinite(x) ? x.toLocaleString('de-DE', {minimumFractionDigits: stellen, maximumFractionDigits: stellen}) : '∞';

export function Rahmen({titel, symbol = '🔬', children}) {
  return (
    <div className={styles.rechner}>
      <div className={styles.titel}>{symbol} {titel}</div>
      {children}
    </div>
  );
}

export function Knoepfe({titel, optionen, wert, setze}) {
  return (
    <div style={{marginBottom: '0.5rem'}}>
      {titel && <div className={styles.label} style={{textAlign: 'center', marginBottom: '0.25rem'}}>{titel}</div>}
      <div className={styles.reiter} role="group" aria-label={titel}>
        {optionen.map(([k, name]) => (
          <button key={String(k)} type="button" aria-pressed={wert === k} onClick={() => setze(k)}>
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Schieber({label, wert, setze, min, max, schritt = 1, anzeige}) {
  return (
    <label className={styles.feld}>
      <span className={styles.label}>
        {label}: <strong>{anzeige ?? String(wert).replace('.', ',')}</strong>
      </span>
      <input type="range" min={min} max={max} step={schritt} value={wert} onChange={(e) => setze(Number(e.target.value))} style={{padding: 0}} />
    </label>
  );
}

export function Feld({label, children, hinweis}) {
  return (
    <label className={styles.feld}>
      <span className={styles.label}>{label}</span>
      <span className={styles.eingabe}>{children}</span>
      {hinweis && <span className={styles.hinweis}>{hinweis}</span>}
    </label>
  );
}

export function Meldung({zustand = 'ok', children}) {
  const klasse = {ok: styles.ok, warnung: styles.warnung, gefahr: styles.nichtOk, neutral: undefined}[zustand];
  const symbol = {ok: '✅', warnung: '⚠️', gefahr: '⛔', neutral: 'ℹ️'}[zustand];
  return <p className={klasse}>{symbol} {children}</p>;
}

export const FARBEN = {
  blau: '#1e88e5',
  orange: '#ef6c00',
  gruen: '#2e9d3a',
  rot: '#e53935',
  lila: '#8e24aa',
  braun: '#8b5a2b',
  grau: 'var(--ifm-color-emphasis-600)',
};

/**
 * Liniendiagramm. linien: [{punkte: [[x, y], …], farbe, name, gestrichelt, breite}]
 * markierungen: [{y, text, farbe}] waagerechte Hilfslinien; xMarken: [{x, text}]
 */
export function Diagramm({linien, xMin = 0, xMax, yMin = 0, yMax, xText, yText, markierungen = [], xMarken = [], hoehe = 220, label, xFormat = (x) => zahl(x, 0), yFormat = (y) => zahl(y, 1)}) {
  const B = 400;
  const links = 44;
  const rechts = 10;
  const oben = 22;
  const unten = 34;
  const sx = (x) => links + ((x - xMin) / (xMax - xMin)) * (B - links - rechts);
  const sy = (y) => oben + (1 - (y - yMin) / (yMax - yMin)) * (hoehe - oben - unten);
  const ticks = (min, max, n) => Array.from({length: n + 1}, (_, i) => min + ((max - min) * i) / n);
  const klemm = (y) => Math.min(yMax, Math.max(yMin, y));
  return (
    <svg viewBox={`0 0 ${B} ${hoehe}`} className={styles.netz} style={{maxWidth: 560}} role="img" aria-label={label}>
      {ticks(yMin, yMax, 4).map((y) => (
        <g key={`y${y}`}>
          <line x1={links} x2={B - rechts} y1={sy(y)} y2={sy(y)} stroke="var(--ifm-color-emphasis-300)" strokeWidth="1" />
          <text x={links - 5} y={sy(y) + 4} fontSize="10" textAnchor="end" fill="currentColor">{yFormat(y)}</text>
        </g>
      ))}
      {ticks(xMin, xMax, 5).map((x) => (
        <text key={`x${x}`} x={sx(x)} y={hoehe - unten + 14} fontSize="10" textAnchor="middle" fill="currentColor">{xFormat(x)}</text>
      ))}
      <line x1={links} x2={links} y1={oben} y2={hoehe - unten} stroke="currentColor" />
      <line x1={links} x2={B - rechts} y1={sy(Math.max(yMin, Math.min(yMax, 0)))} y2={sy(Math.max(yMin, Math.min(yMax, 0)))} stroke="currentColor" />
      {xText && <text x={(links + B - rechts) / 2} y={hoehe - 4} fontSize="11" textAnchor="middle" fill="currentColor">{xText}</text>}
      {yText && <text x={links + 4} y={oben - 6} fontSize="11" fill="currentColor">{yText}</text>}
      {markierungen.map((m) => (
        <g key={m.text}>
          <line x1={links} x2={B - rechts} y1={sy(m.y)} y2={sy(m.y)} stroke={m.farbe ?? FARBEN.grau} strokeWidth="1.5" strokeDasharray="5 4" />
          <text x={B - rechts - 2} y={sy(m.y) - 4} fontSize="10" textAnchor="end" fill={m.farbe ?? 'currentColor'}>{m.text}</text>
        </g>
      ))}
      {xMarken.map((m) => (
        <g key={m.text}>
          <line x1={sx(m.x)} x2={sx(m.x)} y1={oben} y2={hoehe - unten} stroke={FARBEN.grau} strokeWidth="1" strokeDasharray="3 3" />
          <text x={sx(m.x) + 3} y={oben + 10} fontSize="10" fill="currentColor">{m.text}</text>
        </g>
      ))}
      {linien.map((l) => (
        <polyline
          key={l.name}
          points={l.punkte.map(([x, y]) => `${sx(x).toFixed(1)},${sy(klemm(y)).toFixed(1)}`).join(' ')}
          fill="none"
          stroke={l.farbe}
          strokeWidth={l.breite ?? 2.5}
          strokeDasharray={l.gestrichelt ? '6 4' : undefined}
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}

/** Legende unter einem Diagramm. */
export function Legende({eintraege}) {
  return (
    <div style={{display: 'flex', flexWrap: 'wrap', gap: '0.3rem 1rem', justifyContent: 'center', fontSize: '0.85rem', marginTop: '0.25rem'}}>
      {eintraege.map(([farbe, name, gestrichelt]) => (
        <span key={name} style={{display: 'inline-flex', alignItems: 'center', gap: '0.35rem'}}>
          <svg width="22" height="8" aria-hidden="true">
            <line x1="1" y1="4" x2="21" y2="4" stroke={farbe} strokeWidth="3" strokeDasharray={gestrichelt ? '5 3' : undefined} />
          </svg>
          {name}
        </span>
      ))}
    </div>
  );
}
