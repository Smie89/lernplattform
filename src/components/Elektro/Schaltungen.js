import React, {useState} from 'react';
import styles from './styles.module.css';

/*
 * Lichtschaltungen zum Ausprobieren: Ausschaltung, Wechselschaltung, Kreuzschaltung.
 * Aufgelöste Darstellung (Stromlaufplan); Schalter per Klick oder Taste umschalten.
 * Verwendung in MDX:  <Schaltungen />
 */

const Y_OBEN = 70;
const Y_UNTEN = 130;
const Y_MITTE = 100;

const Kontakt = ({x, y}) => <circle cx={x} cy={y} r="4" fill="var(--ifm-background-color)" stroke="currentColor" strokeWidth="2" />;
const Draht = ({punkte}) => <polyline points={punkte.map((p) => p.join(',')).join(' ')} fill="none" stroke="currentColor" strokeWidth="2" />;

function Bedienbar({beschriftung, onUmschalten, children}) {
  return (
    <g
      className={styles.schalter}
      role="button"
      tabIndex={0}
      aria-label={beschriftung}
      onClick={onUmschalten}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onUmschalten();
        }
      }}
    >
      {children}
    </g>
  );
}

/** Wechselschalter: Mittelkontakt bei xMitte, Umschaltkontakte bei xAussen (oben/unten). */
function Wechsler({xMitte, xAussen, oben, name, onUmschalten}) {
  const ziel = [xAussen, oben ? Y_OBEN : Y_UNTEN];
  return (
    <Bedienbar beschriftung={`${name}: steht ${oben ? 'oben' : 'unten'} – umschalten`} onUmschalten={onUmschalten}>
      <rect x={Math.min(xMitte, xAussen) - 12} y={Y_OBEN - 22} width={Math.abs(xAussen - xMitte) + 24} height={Y_UNTEN - Y_OBEN + 44} fill="transparent" stroke="var(--ifm-color-emphasis-300)" strokeDasharray="4 4" rx="8" />
      <line x1={xMitte} y1={Y_MITTE} x2={ziel[0]} y2={ziel[1]} stroke="var(--ifm-color-primary)" strokeWidth="3" strokeLinecap="round" />
      <Kontakt x={xMitte} y={Y_MITTE} />
      <Kontakt x={xAussen} y={Y_OBEN} />
      <Kontakt x={xAussen} y={Y_UNTEN} />
      <text x={(xMitte + xAussen) / 2} y={Y_UNTEN + 38} fontSize="11" textAnchor="middle" fill="currentColor">{name}</text>
    </Bedienbar>
  );
}

function Lampe({x, an}) {
  return (
    <g>
      {an && <circle cx={x} cy={Y_MITTE} r="26" fill="#ffd54f" opacity="0.35" />}
      <circle cx={x} cy={Y_MITTE} r="15" fill={an ? '#ffd54f' : 'none'} stroke="currentColor" strokeWidth="2" />
      <line x1={x - 10} y1={Y_MITTE - 10} x2={x + 10} y2={Y_MITTE + 10} stroke="currentColor" strokeWidth="2" />
      <line x1={x - 10} y1={Y_MITTE + 10} x2={x + 10} y2={Y_MITTE - 10} stroke="currentColor" strokeWidth="2" />
    </g>
  );
}

const SCHALTUNGEN = {
  Ausschaltung: 'Ein Ausschalter unterbricht den Außenleiter. Zur Leuchte führt der geschaltete Leiter (Schaltdraht), der Neutralleiter geht direkt zur Leuchte.',
  Wechselschaltung: 'Zwei Wechselschalter, verbunden über zwei korrespondierende Leiter. Die Leuchte brennt, wenn beide Schalter auf denselben korrespondierenden Leiter zeigen – von jeder Stelle aus schaltbar.',
  Kreuzschaltung: 'Zwischen die beiden Wechselschalter kommen ein oder mehrere Kreuzschalter. Jeder vertauscht die korrespondierenden Leiter – so lässt sich von drei und mehr Stellen schalten.',
};

export default function Schaltungen() {
  const [art, setArt] = useState('Wechselschaltung');
  const [s1, setS1] = useState(true);
  const [s2, setS2] = useState(false);
  const [kreuz, setKreuz] = useState(false);

  let an;
  let schaltung;
  if (art === 'Ausschaltung') {
    an = s1;
    schaltung = (
      <>
        <Draht punkte={[[40, Y_MITTE], [180, Y_MITTE]]} />
        <Bedienbar beschriftung={`Ausschalter: ${s1 ? 'ein' : 'aus'} – umschalten`} onUmschalten={() => setS1(!s1)}>
          <rect x="168" y={Y_MITTE - 40} width="74" height="80" fill="transparent" stroke="var(--ifm-color-emphasis-300)" strokeDasharray="4 4" rx="8" />
          <line x1="180" y1={Y_MITTE} x2={s1 ? 230 : 222} y2={s1 ? Y_MITTE : Y_MITTE - 26} stroke="var(--ifm-color-primary)" strokeWidth="3" strokeLinecap="round" />
          <Kontakt x={180} y={Y_MITTE} />
          <Kontakt x={230} y={Y_MITTE} />
          <text x="205" y={Y_MITTE + 58} fontSize="11" textAnchor="middle" fill="currentColor">Ausschalter</text>
        </Bedienbar>
        <Draht punkte={[[230, Y_MITTE], [455, Y_MITTE]]} />
        <text x="340" y={Y_MITTE - 8} fontSize="10" textAnchor="middle" fill="currentColor">Schaltdraht</text>
      </>
    );
  } else if (art === 'Wechselschaltung') {
    an = s1 === s2;
    schaltung = (
      <>
        <Draht punkte={[[40, Y_MITTE], [150, Y_MITTE]]} />
        <Wechsler xMitte={150} xAussen={200} oben={s1} name="Wechselschalter 1" onUmschalten={() => setS1(!s1)} />
        <Draht punkte={[[200, Y_OBEN], [330, Y_OBEN]]} />
        <Draht punkte={[[200, Y_UNTEN], [330, Y_UNTEN]]} />
        <text x="265" y={Y_MITTE + 4} fontSize="10" textAnchor="middle" fill="currentColor">korrespondierende Leiter</text>
        <Wechsler xMitte={380} xAussen={330} oben={s2} name="Wechselschalter 2" onUmschalten={() => setS2(!s2)} />
        <Draht punkte={[[380, Y_MITTE], [455, Y_MITTE]]} />
      </>
    );
  } else {
    const ankunftOben = kreuz ? !s1 : s1;
    an = ankunftOben === s2;
    schaltung = (
      <>
        <Draht punkte={[[40, Y_MITTE], [110, Y_MITTE]]} />
        <Wechsler xMitte={110} xAussen={155} oben={s1} name="Wechsel 1" onUmschalten={() => setS1(!s1)} />
        <Draht punkte={[[155, Y_OBEN], [215, Y_OBEN]]} />
        <Draht punkte={[[155, Y_UNTEN], [215, Y_UNTEN]]} />
        <Bedienbar beschriftung={`Kreuzschalter: ${kreuz ? 'gekreuzt' : 'gerade'} – umschalten`} onUmschalten={() => setKreuz(!kreuz)}>
          <rect x="203" y={Y_OBEN - 22} width="94" height={Y_UNTEN - Y_OBEN + 44} fill="transparent" stroke="var(--ifm-color-emphasis-300)" strokeDasharray="4 4" rx="8" />
          <line x1="215" y1={Y_OBEN} x2="285" y2={kreuz ? Y_UNTEN : Y_OBEN} stroke="var(--ifm-color-primary)" strokeWidth="3" />
          <line x1="215" y1={Y_UNTEN} x2="285" y2={kreuz ? Y_OBEN : Y_UNTEN} stroke="var(--ifm-color-primary)" strokeWidth="3" />
          {[[215, Y_OBEN], [215, Y_UNTEN], [285, Y_OBEN], [285, Y_UNTEN]].map(([x, y]) => <Kontakt key={`${x}-${y}`} x={x} y={y} />)}
          <text x="250" y={Y_UNTEN + 38} fontSize="11" textAnchor="middle" fill="currentColor">Kreuzschalter</text>
        </Bedienbar>
        <Draht punkte={[[285, Y_OBEN], [345, Y_OBEN]]} />
        <Draht punkte={[[285, Y_UNTEN], [345, Y_UNTEN]]} />
        <Wechsler xMitte={390} xAussen={345} oben={s2} name="Wechsel 2" onUmschalten={() => setS2(!s2)} />
        <Draht punkte={[[390, Y_MITTE], [455, Y_MITTE]]} />
      </>
    );
  }

  return (
    <figure className={styles.rechner}>
      <div className={styles.reiter} role="group" aria-label="Schaltung wählen">
        {Object.keys(SCHALTUNGEN).map((name) => (
          <button key={name} type="button" aria-pressed={art === name} onClick={() => setArt(name)}>
            {name}
          </button>
        ))}
      </div>
      <svg viewBox="0 0 560 230" className={styles.netz} role="img" aria-label={`${art}, Leuchte ${an ? 'an' : 'aus'}`}>
        <text x="14" y={Y_MITTE + 4} fontSize="13" fill={FARBE_L}>L</text>
        <text x="14" y="214" fontSize="13" fill="#1e6fd9">N</text>
        {schaltung}
        <Lampe x={470} an={an} />
        <Draht punkte={[[485, Y_MITTE], [525, Y_MITTE], [525, 210], [40, 210]]} />
        <line x1="40" y1="210" x2="525" y2="210" stroke="#1e6fd9" strokeWidth="2.5" />
      </svg>
      <figcaption className={styles.unterschrift}>
        <strong>Leuchte {an ? 'an 💡' : 'aus'}</strong> – Schalter antippen zum Umschalten. {SCHALTUNGEN[art]}
      </figcaption>
    </figure>
  );
}

const FARBE_L = '#8b5a2b';
