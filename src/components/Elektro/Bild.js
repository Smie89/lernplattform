import React from 'react';
import styles from './styles.module.css';

/*
 * Gemeinsame Bausteine für die Illustrationen der Elektrotechnik-Lektionen.
 * Farben nach DIN EN 60445: L braun, N blau, PE grün-gelb. Text in currentColor, damit es im dunklen Design passt.
 */

export const FARBE = {
  L: '#8b5a2b',
  L2: 'var(--ifm-font-color-base)',
  L3: '#8a8a8a',
  N: '#1e6fd9',
  PE: '#2e9d3a',
  GELB: '#f2c40f',
  PFAD: '#ff7043',
  GEFAHR: '#e53935',
  OK: '#2e9d3a',
  ROT: '#d32f2f',
  SCHWARZ: '#424242',
  FLAECHE: 'var(--ifm-color-emphasis-200)',
  RAND: 'var(--ifm-color-emphasis-500)',
};

/** Leiter als Linienzug; PE und PEN bekommen gelbe Striche über Grün. */
export function Leiter({punkte, art = 'L', breite = 3}) {
  const p = punkte.map((x) => x.join(',')).join(' ');
  const schutz = art === 'PE' || art === 'PEN';
  return (
    <g>
      <polyline points={p} fill="none" stroke={schutz ? FARBE.PE : FARBE[art] ?? art} strokeWidth={breite} strokeLinejoin="round" strokeLinecap="round" />
      {schutz && <polyline points={p} fill="none" stroke={FARBE.GELB} strokeWidth={breite} strokeDasharray="7 7" strokeLinejoin="round" />}
    </g>
  );
}

/** Hervorgehobener Strompfad (unter die Leiter zeichnen). */
export function Pfad({punkte, farbe = FARBE.PFAD}) {
  return (
    <polyline
      points={punkte.map((x) => x.join(',')).join(' ')}
      fill="none"
      stroke={farbe}
      strokeWidth="11"
      strokeOpacity="0.4"
      strokeLinejoin="round"
      strokeLinecap="round"
    />
  );
}

export const Punkt = ({x, y, r = 4, farbe = 'currentColor'}) => <circle cx={x} cy={y} r={r} fill={farbe} />;

export const Klemme = ({x, y}) => (
  <circle cx={x} cy={y} r="5" fill="var(--ifm-background-color)" stroke="currentColor" strokeWidth="2" />
);

export function T({x, y, children, groesse = 13, anker = 'start', fett = false, farbe = 'currentColor'}) {
  return (
    <text x={x} y={y} fontSize={groesse} textAnchor={anker} fill={farbe} fontWeight={fett ? 700 : 400}>
      {children}
    </text>
  );
}

/** Kasten mit Beschriftung, z. B. Messgerät oder Verteiler. */
export function Kasten({x, y, b, h, titel, children, fuellung = FARBE.FLAECHE, gestrichelt = false}) {
  return (
    <g>
      <rect x={x} y={y} width={b} height={h} rx="8" fill={fuellung} stroke={FARBE.RAND} strokeWidth="1.5" strokeDasharray={gestrichelt ? '5 4' : undefined} />
      {titel && <T x={x + b / 2} y={y + 17} anker="middle" groesse={12} fett>{titel}</T>}
      {children}
    </g>
  );
}

/** Anzeige eines Messgeräts. */
export function Anzeige({x, y, b = 110, wert, einheit}) {
  return (
    <g>
      <rect x={x} y={y} width={b} height="30" rx="4" fill="#cfe8d4" stroke="#5d7d63" />
      <text x={x + b - 8} y={y + 21} fontSize="16" textAnchor="end" fill="#1b2e1f" fontFamily="monospace" fontWeight="700">
        {wert}
        {einheit && <tspan fontSize="12"> {einheit}</tspan>}
      </text>
    </g>
  );
}

/** Messleitung mit Prüfspitze. */
export function Messleitung({von, bis, farbe = FARBE.ROT}) {
  const [x1, y1] = von;
  const [x2, y2] = bis;
  const mx = (x1 + x2) / 2;
  return (
    <g>
      <path d={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`} fill="none" stroke={farbe} strokeWidth="3" strokeLinecap="round" />
      <circle cx={x2} cy={y2} r="5" fill={farbe} />
    </g>
  );
}

/** Rahmen mit optionalen Reitern und Bildunterschrift. */
export function Abbildung({reiter, aktiv, setAktiv, viewBox, label, children, unterschrift, breite = 460}) {
  return (
    <figure className={styles.rechner}>
      {reiter && (
        <div className={styles.reiter} role="group" aria-label="Ansicht wählen">
          {reiter.map((name) => (
            <button key={name} type="button" aria-pressed={aktiv === name} onClick={() => setAktiv(name)}>
              {name}
            </button>
          ))}
        </div>
      )}
      <svg viewBox={viewBox} className={styles.netz} style={{maxWidth: breite}} role="img" aria-label={label}>
        {children}
      </svg>
      {unterschrift && <figcaption className={styles.unterschrift}>{unterschrift}</figcaption>}
    </figure>
  );
}
