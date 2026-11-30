import React, {useState} from 'react';
import styles from './styles.module.css';

/*
 * Netzsysteme TN-S, TN-C, TN-C-S, TT und IT als umschaltbare SVG-Grafik.
 * Verwendung in MDX:  <Netzsysteme />
 */

const FARBE = {
  L1: '#8b5a2b', // braun
  L2: 'var(--ifm-font-color-base)', // schwarz (im dunklen Design hell)
  L3: '#8a8a8a', // grau
  N: '#1e6fd9', // blau
  PE: '#2e9d3a', // grün-gelb (grün mit gelben Strichen)
};

const Y = {L1: 40, L2: 60, L3: 80, N: 105, PE: 135};
const ENDE = 515;

function Leitung({x1, x2, y, art, name}) {
  const schutz = art === 'PE' || art === 'PEN';
  return (
    <g>
      <line x1={x1} y1={y} x2={x2} y2={y} stroke={schutz ? FARBE.PE : FARBE[art]} strokeWidth="3.5" />
      {schutz && <line x1={x1} y1={y} x2={x2} y2={y} stroke="#f2c40f" strokeWidth="3.5" strokeDasharray="7 7" />}
      {art === 'PEN' && <line x1={x2 - 14} y1={y} x2={x2} y2={y} stroke={FARBE.N} strokeWidth="3.5" />}
      {name && (
        <text x={x2 + 5} y={y + 4} fontSize="12" fill="currentColor">
          {name}
        </text>
      )}
    </g>
  );
}

function Senkrecht({x, y1, y2, art}) {
  const schutz = art === 'PE' || art === 'PEN';
  return (
    <g>
      <line x1={x} y1={y1} x2={x} y2={y2} stroke={schutz ? FARBE.PE : FARBE[art]} strokeWidth="2.5" />
      {schutz && <line x1={x} y1={y1} x2={x} y2={y2} stroke="#f2c40f" strokeWidth="2.5" strokeDasharray="6 6" />}
    </g>
  );
}

const Punkt = ({x, y}) => <circle cx={x} cy={y} r="4" fill="currentColor" />;

function Erde({x, y, text}) {
  return (
    <g stroke="currentColor" strokeWidth="2">
      <line x1={x - 12} y1={y} x2={x + 12} y2={y} />
      <line x1={x - 8} y1={y + 5} x2={x + 8} y2={y + 5} />
      <line x1={x - 4} y1={y + 10} x2={x + 4} y2={y + 10} />
      {text && (
        <text x={x} y={y + 26} fontSize="11" textAnchor="middle" fill="currentColor" stroke="none">
          {text}
        </text>
      )}
    </g>
  );
}

const SYSTEME = {
  'TN-S': {
    text: 'Getrennter Neutral- und Schutzleiter im ganzen Netz. Der Körper hängt über den PE am geerdeten Sternpunkt – ein Körperschluss wird zum Kurzschluss, das Schutzorgan schaltet ab.',
  },
  'TN-C': {
    text: 'Neutral- und Schutzleiter als ein PEN-Leiter. Unterbrechung des PEN legt die Körper an Spannung – deshalb nur ab 10 mm² Cu fest verlegt, kein RCD möglich, in Neuanlagen im Gebäude nicht mehr üblich.',
  },
  'TN-C-S': {
    text: 'Der Normalfall im Haus: Vom Netzbetreiber kommt ein PEN, am Hausanschluss bzw. in der Hauptverteilung wird er in N und PE aufgeteilt und mit der Haupterdungsschiene verbunden. Danach nie wieder verbinden!',
  },
  TT: {
    text: 'Sternpunkt am Betriebserder RB, Körper an einem eigenen Anlagenerder RA. Der Fehlerstrom fließt über das Erdreich und ist zu klein für LS-Schalter – Abschaltung praktisch nur mit RCD.',
  },
  IT: {
    text: 'Sternpunkt isoliert oder hochohmig geerdet. Beim ersten Körperschluss fließt fast kein Strom, der Betrieb läuft weiter; eine Isolationsüberwachung meldet den Fehler. Erst ein zweiter Fehler führt zur Abschaltung – Einsatz z. B. in OP-Sälen.',
  },
};

export default function Netzsysteme() {
  const [system, setSystem] = useState('TN-C-S');
  const tt = system === 'TT' || system === 'IT';
  const mitN = system !== 'IT' && system !== 'TN-C';
  const peAbQuelle = system === 'TN-S';

  return (
    <figure className={styles.rechner}>
      <div className={styles.reiter} role="group" aria-label="Netzsystem wählen">
        {Object.keys(SYSTEME).map((name) => (
          <button key={name} type="button" aria-pressed={system === name} onClick={() => setSystem(name)}>
            {name}
          </button>
        ))}
      </div>
      <svg viewBox="0 0 560 280" className={styles.netz} role="img" aria-label={`Netzsystem ${system}: ${SYSTEME[system].text}`}>
        {/* Quelle */}
        <rect x="20" y="25" width="70" height="100" rx="8" fill="none" stroke="currentColor" strokeWidth="2" />
        <text x="55" y="62" fontSize="12" textAnchor="middle" fill="currentColor">Trafo</text>
        <text x="55" y="78" fontSize="10" textAnchor="middle" fill="currentColor">Stern-</text>
        <text x="55" y="90" fontSize="10" textAnchor="middle" fill="currentColor">punkt ↓</text>

        {/* Erdung oder Isolierung des Sternpunkts */}
        {system === 'IT' ? (
          <g>
            <line x1="55" y1="125" x2="55" y2="150" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" />
            <rect x="45" y="150" width="20" height="28" fill="none" stroke="currentColor" strokeWidth="2" />
            <text x="72" y="168" fontSize="11" fill="currentColor">isoliert / hochohmig</text>
            <line x1="55" y1="178" x2="55" y2="205" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" />
            <Erde x={55} y={205} />
          </g>
        ) : (
          <g>
            <line x1="55" y1="125" x2="55" y2="205" stroke="currentColor" strokeWidth="2" />
            <Erde x={55} y={205} text={tt ? 'Betriebserder RB' : 'Betriebserder'} />
          </g>
        )}

        {/* Außenleiter */}
        {['L1', 'L2', 'L3'].map((l) => (
          <Leitung key={l} x1={90} x2={ENDE} y={Y[l]} art={l} name={l} />
        ))}

        {/* Neutralleiter, PEN und Schutzleiter */}
        {system === 'TN-C' && <Leitung x1={90} x2={ENDE} y={Y.N} art="PEN" name="PEN" />}
        {system === 'TN-C-S' && (
          <g>
            <Leitung x1={90} x2={260} y={Y.N} art="PEN" />
            <text x="150" y={Y.N - 6} fontSize="11" fill="currentColor">PEN</text>
            <Leitung x1={260} x2={ENDE} y={Y.N} art="N" name="N" />
            <Senkrecht x={260} y1={Y.N} y2={Y.PE} art="PE" />
            <Leitung x1={260} x2={ENDE} y={Y.PE} art="PE" name="PE" />
            <Senkrecht x={260} y1={Y.PE} y2={205} art="PE" />
            <Erde x={260} y={205} text="Haupterdungsschiene" />
            <Punkt x={260} y={Y.N} />
            <Punkt x={260} y={Y.PE} />
          </g>
        )}
        {(system === 'TN-S' || system === 'TT') && <Leitung x1={90} x2={ENDE} y={Y.N} art="N" name="N" />}
        {peAbQuelle && (
          <g>
            <Leitung x1={55} x2={ENDE} y={Y.PE} art="PE" name="PE" />
            <Punkt x={55} y={Y.PE} />
          </g>
        )}

        {/* Verbraucher */}
        <rect x="400" y="175" width="100" height="58" rx="8" fill="none" stroke="currentColor" strokeWidth="2" />
        <text x="450" y="200" fontSize="12" textAnchor="middle" fill="currentColor">Verbraucher</text>
        <text x="450" y="216" fontSize="10" textAnchor="middle" fill="currentColor">Körper (Metall)</text>
        <Senkrecht x={420} y1={Y.L1} y2={175} art="L1" />
        <Punkt x={420} y={Y.L1} />
        {mitN && (
          <g>
            <Senkrecht x={445} y1={Y.N} y2={175} art="N" />
            <Punkt x={445} y={Y.N} />
          </g>
        )}
        {system === 'TN-C' && (
          <g>
            <Senkrecht x={445} y1={Y.N} y2={175} art="PEN" />
            <Punkt x={445} y={Y.N} />
            <text x="452" y="160" fontSize="10" fill="currentColor">N + PE am Gerät</text>
          </g>
        )}
        {(system === 'TN-S' || system === 'TN-C-S') && (
          <g>
            <Senkrecht x={480} y1={Y.PE} y2={175} art="PE" />
            <Punkt x={480} y={Y.PE} />
          </g>
        )}
        {tt && (
          <g>
            <Senkrecht x={480} y1={233} y2={248} art="PE" />
            <Erde x={480} y={248} text="Anlagenerder RA" />
          </g>
        )}
      </svg>
      <figcaption className={styles.unterschrift}>
        <strong>{system}:</strong> {SYSTEME[system].text}
      </figcaption>
    </figure>
  );
}
