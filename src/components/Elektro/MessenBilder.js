import React, {useState} from 'react';
import {Abbildung, Anzeige, FARBE, Kasten, Klemme, Leiter, Messleitung, Pfad, Punkt, T} from './Bild';

/*
 * Illustrationen zur Lektion "Messen in der Praxis".
 *   <SteckdoseMessen />   allpolig messen an Schutzkontaktsteckdose und Drehstrom
 *   <MultimeterBuchsen /> welche Buchse, welcher Bereich
 *   <StromzangeBild />    ein Leiter, ganze Leitung, Differenzstrom
 *   <Messaufbau />        Niederohm, Isolation, Schleifenimpedanz, RCD im Stromkreis
 */

// ---------- Steckdose allpolig ----------

const STECKDOSE = {L: [95, 150], N: [165, 150], PE: [130, 86]};
const MESSUNGEN = {
  'L–N': {a: 'L', b: 'N', wert: '230', text: 'Außenleiter gegen Neutralleiter: die Netzspannung.'},
  'L–PE': {a: 'L', b: 'PE', wert: '230', text: 'Außenleiter gegen Schutzleiter: ebenfalls Netzspannung – fehlt sie, ist der Schutzleiter nicht angeschlossen.'},
  'N–PE': {a: 'N', b: 'PE', wert: '0,8', text: 'Neutralleiter gegen Schutzleiter: höchstens wenige Volt. Viel mehr deutet auf eine lose N-Klemme oder hohe Last.'},
};
const DREHSTROM = ['L1', 'L2', 'L3', 'N', 'PE'];

export function SteckdoseMessen() {
  const [aktiv, setAktiv] = useState('L–PE');
  if (aktiv === 'Drehstrom') {
    const paare = DREHSTROM.flatMap((a, i) => DREHSTROM.slice(i + 1).map((b) => `${a}–${b}`));
    return (
      <Abbildung
        reiter={[...Object.keys(MESSUNGEN), 'Drehstrom']}
        aktiv={aktiv}
        setAktiv={setAktiv}
        viewBox="0 0 400 230"
        label="Zehn Messungen für allpolige Spannungsfreiheit an L1, L2, L3, N und PE"
        unterschrift={<>Drehstrom mit N: <strong>10 Messungen</strong> – jeder Leiter gegen jeden anderen. Erst wenn alle 10 keine Spannung zeigen, ist die Stelle spannungsfrei.</>}
      >
        {paare.map((p, i) => {
          const spalte = i % 2;
          const zeile = Math.floor(i / 2);
          const x = 40 + spalte * 170;
          const y = 15 + zeile * 42;
          return (
            <g key={p}>
              <rect x={x} y={y} width="150" height="32" rx="16" fill="var(--ifm-color-emphasis-200)" stroke="var(--ifm-color-emphasis-400)" />
              <T x={x + 22} y={y + 21} groesse={13} fett>{i + 1}</T>
              <T x={x + 90} y={y + 21} groesse={14} anker="middle">{p}</T>
            </g>
          );
        })}
      </Abbildung>
    );
  }

  const m = MESSUNGEN[aktiv];
  const ziel = (k) => STECKDOSE[k];
  return (
    <Abbildung
      reiter={[...Object.keys(MESSUNGEN), 'Drehstrom']}
      aktiv={aktiv}
      setAktiv={setAktiv}
      viewBox="0 0 400 250"
      label={`Messung ${aktiv} an einer Schutzkontaktsteckdose`}
      unterschrift={<><strong>{aktiv}:</strong> {m.text} Die Lage von L und N ist bei Schutzkontaktsteckdosen nicht festgelegt.</>}
    >
      {/* Steckdose */}
      <circle cx="130" cy="150" r="88" fill="var(--ifm-color-emphasis-100)" stroke={FARBE.RAND} strokeWidth="2" />
      <circle cx="130" cy="150" r="62" fill="var(--ifm-color-emphasis-200)" stroke={FARBE.RAND} strokeWidth="1.5" />
      <circle cx={STECKDOSE.L[0]} cy="150" r="10" fill="var(--ifm-background-color)" stroke="currentColor" strokeWidth="2" />
      <circle cx={STECKDOSE.N[0]} cy="150" r="10" fill="var(--ifm-background-color)" stroke="currentColor" strokeWidth="2" />
      <rect x="112" y="80" width="36" height="12" rx="3" fill={FARBE.PE} />
      <rect x="112" y="208" width="36" height="12" rx="3" fill={FARBE.PE} />
      <rect x="112" y="80" width="36" height="12" rx="3" fill="none" stroke={FARBE.GELB} strokeWidth="2" strokeDasharray="5 5" />
      <rect x="112" y="208" width="36" height="12" rx="3" fill="none" stroke={FARBE.GELB} strokeWidth="2" strokeDasharray="5 5" />
      <T x={STECKDOSE.L[0]} y="182" anker="middle" fett>L</T>
      <T x={STECKDOSE.N[0]} y="182" anker="middle" fett>N</T>
      <T x="106" y="91" anker="end" fett>PE</T>

      {/* Spannungsprüfer */}
      <Kasten x={270} y={70} b={110} h={130} titel="Prüfer">
        <Anzeige x={280} y={98} b={90} wert={m.wert} einheit="V" />
        <T x={325} y={152} anker="middle" groesse={11}>zweipolig</T>
        <T x={325} y={168} anker="middle" groesse={11}>DIN EN 61243-3</T>
      </Kasten>
      <Messleitung von={[270, 175]} bis={ziel(m.a)} farbe={FARBE.ROT} />
      <Messleitung von={[270, 190]} bis={ziel(m.b)} farbe={FARBE.SCHWARZ} />
    </Abbildung>
  );
}

// ---------- Multimeter ----------

const MULTI = {
  'Spannung ~': {stellung: 'V~', buchse: 'VΩ', wert: '231,4', einheit: 'V AC', text: 'Rot in VΩ, schwarz in COM, Drehschalter auf V~ – parallel zur Messstelle.'},
  Widerstand: {stellung: 'Ω', buchse: 'VΩ', wert: '0,46', einheit: 'Ω', text: 'Gleiche Buchsen, Schalter auf Ω – nur spannungsfrei! Parallele Zweige verfälschen den Wert.'},
  Strom: {stellung: 'A', buchse: 'A', wert: '2,31', einheit: 'A', text: 'Rot in die abgesicherte A-Buchse, Messgerät in Reihe. Im Netz besser die Stromzange – und danach die Leitung zurückstecken!'},
};
const STELLUNGEN = {'V~': -60, 'V⎓': -20, 'Ω': 20, A: 60};
const BUCHSEN = {A: 150, COM: 200, 'VΩ': 250};

export function MultimeterBuchsen() {
  const [aktiv, setAktiv] = useState('Spannung ~');
  const m = MULTI[aktiv];
  const winkel = (STELLUNGEN[m.stellung] - 90) * (Math.PI / 180);
  return (
    <Abbildung
      reiter={Object.keys(MULTI)}
      aktiv={aktiv}
      setAktiv={setAktiv}
      viewBox="0 0 400 340"
      breite={380}
      label={`Multimeter eingestellt für ${aktiv}`}
      unterschrift={<><strong>{aktiv}:</strong> {m.text}</>}
    >
      <rect x="110" y="10" width="180" height="300" rx="18" fill="#f2b632" stroke="#9a6d00" strokeWidth="2" />
      <rect x="122" y="22" width="156" height="276" rx="12" fill="#37474f" />
      <Anzeige x={135} y={36} b={130} wert={m.wert} einheit={m.einheit} />
      {/* Drehschalter */}
      <circle cx="200" cy="160" r="46" fill="#263238" stroke="#90a4ae" strokeWidth="2" />
      {Object.entries(STELLUNGEN).map(([name, w]) => {
        const r = (w - 90) * (Math.PI / 180);
        return (
          <text key={name} x={200 + Math.cos(r) * 64} y={160 + Math.sin(r) * 64 + 5} fontSize="13" textAnchor="middle" fill={name === m.stellung ? '#ffd54f' : '#eceff1'} fontWeight={name === m.stellung ? 700 : 400}>
            {name}
          </text>
        );
      })}
      <line x1="200" y1="160" x2={200 + Math.cos(winkel) * 40} y2={160 + Math.sin(winkel) * 40} stroke="#ffd54f" strokeWidth="6" strokeLinecap="round" />
      {/* Buchsen */}
      {Object.entries(BUCHSEN).map(([name, x]) => (
        <g key={name}>
          <circle cx={x} cy="262" r="11" fill="#111" stroke={name === 'COM' ? '#bbb' : '#e57373'} strokeWidth="3" />
          <text x={x} y="243" fontSize="12" textAnchor="middle" fill="#eceff1">{name}</text>
        </g>
      ))}
      {/* Messleitungen */}
      <path d={`M${BUCHSEN[m.buchse]},262 C${BUCHSEN[m.buchse] + 40},330 340,320 370,300`} fill="none" stroke={FARBE.ROT} strokeWidth="5" strokeLinecap="round" />
      <path d="M200,262 C190,330 70,320 30,300" fill="none" stroke={FARBE.SCHWARZ} strokeWidth="5" strokeLinecap="round" />
      <circle cx={BUCHSEN[m.buchse]} cy="262" r="6" fill={FARBE.ROT} />
      <circle cx="200" cy="262" r="6" fill={FARBE.SCHWARZ} />
      {m.buchse === 'A' && <T x={372} y={290} anker="end" groesse={12} farbe={FARBE.GEFAHR} fett>in Reihe!</T>}
    </Abbildung>
  );
}

// ---------- Multimeter am Bauteil ----------

/*
 * Kleiner Gleichstromkreis: 12-V-Quelle links, Widerstand 24 Ω rechts (x = 320, y 70–130).
 * Unterhalb des Widerstands liegt die Trennstelle (y 150–180) für Strommessung und Abklemmen.
 */
const AB = {
  oben: [320, 70],
  unten: [320, 130],
  trennOben: [320, 150],
  trennUnten: [320, 180],
};
const BUCHSE_KLEIN = {A: 150, COM: 190, 'VΩ': 230};

const AM_BAUTEIL = {
  Spannung: {
    stellung: 'V⎓', rot: 'VΩ', wert: '12,0', einheit: 'V', ziele: [AB.oben, AB.unten], offen: false, quelle: true,
    text: <>Parallel zum Bauteil: Prüfspitzen an <strong>beide Anschlüsse</strong>, der Stromkreis bleibt geschlossen und unverändert. Rot an die Seite zum Pluspol, sonst zeigt die Anzeige ein Minus.</>,
  },
  Strom: {
    stellung: 'A⎓', rot: 'A', wert: '0,50', einheit: 'A', ziele: [AB.trennOben, AB.trennUnten], offen: true, quelle: true,
    text: <>In Reihe: Stromkreis <strong>auftrennen</strong> (Klemme lösen), die Messleitungen schließen die Lücke wieder. Jetzt fließt der ganze Strom durch das Messgerät – 12 V / 24 Ω = 0,5 A.</>,
  },
  Widerstand: {
    stellung: 'Ω', rot: 'VΩ', wert: '24,0', einheit: 'Ω', ziele: [AB.oben, AB.unten], offen: true, quelle: false,
    text: <>Quelle aus und das Bauteil <strong>einseitig abklemmen</strong> – sonst misst man parallele Zweige mit. Das Multimeter schickt einen eigenen kleinen Messstrom durch das Bauteil.</>,
  },
  'Fehler: A-Buchse': {
    stellung: 'A⎓', rot: 'A', wert: 'FUSE', einheit: '', ziele: [AB.oben, AB.unten], offen: false, quelle: true, fehler: true,
    text: <>Rot steckt noch in der <strong>A-Buchse</strong>, gemessen wird aber parallel: Der Strommesseingang hat fast 0 Ω – das ist ein <strong>Kurzschluss</strong> über das Messgerät. Im Hausnetz kann das einen Lichtbogen auslösen; die Gerätesicherung muss ihn abschalten.</>,
  },
};

/** Messleitung von einer Buchse unten am Gerät, rechts herum zum Messpunkt. */
function Kabel({von, bis, seite, tiefe, farbe}) {
  const [bx, by] = von;
  const [tx, ty] = bis;
  return (
    <g>
      <path
        d={`M${bx},${by} C${bx},${by + tiefe} ${seite},${by + tiefe} ${seite},${by - 25} L${seite},${ty + 16} Q${seite},${ty} ${tx + 9},${ty}`}
        fill="none"
        stroke={farbe}
        strokeWidth="4"
        strokeLinecap="round"
      />
      {/* Prüfspitze */}
      <line x1={tx + 9} y1={ty} x2={tx + 2} y2={ty} stroke="#bdbdbd" strokeWidth="3" strokeLinecap="round" />
      <circle cx={bx} cy={by} r="5" fill={farbe} />
    </g>
  );
}

export function MultimeterAmBauteil() {
  const [aktiv, setAktiv] = useState('Spannung');
  const m = AM_BAUTEIL[aktiv];
  const [zRot, zSchwarz] = m.ziele;
  const blass = m.quelle ? 1 : 0.35;
  const strom = m.quelle && aktiv !== 'Widerstand';
  return (
    <Abbildung
      reiter={Object.keys(AM_BAUTEIL)}
      aktiv={aktiv}
      setAktiv={setAktiv}
      viewBox="0 0 400 345"
      breite={420}
      label={`Multimeter am Bauteil: ${aktiv}`}
      unterschrift={<><strong>{aktiv}:</strong> {m.text}</>}
    >
      {/* Stromfluss */}
      {strom && !m.fehler && (
        <Pfad punkte={m.offen
          ? [[320, 150], [320, 40], [50, 40], [50, 200], [320, 200], [320, 180]]
          : [[320, 40], [50, 40], [50, 200], [320, 200], [320, 40]]}
        />
      )}
      {m.fehler && <Pfad punkte={[[320, 70], [320, 40], [50, 40], [50, 200], [320, 200], [320, 130]]} farbe={FARBE.GEFAHR} />}

      {/* Quelle */}
      <g opacity={blass}>
        <line x1="50" y1="40" x2="50" y2="106" stroke="currentColor" strokeWidth="2.5" />
        <line x1="50" y1="124" x2="50" y2="200" stroke="currentColor" strokeWidth="2.5" />
        <line x1="32" y1="106" x2="68" y2="106" stroke="currentColor" strokeWidth="2.5" />
        <line x1="41" y1="124" x2="59" y2="124" stroke="currentColor" strokeWidth="6" />
        <T x={74} y={104} groesse={14} fett>+</T>
        <T x={74} y={130} groesse={14} fett>−</T>
        <T x={28} y={120} anker="end" groesse={12}>12 V</T>
      </g>
      {!m.quelle && <T x={74} y={160} groesse={11} farbe={FARBE.GEFAHR}>Quelle aus</T>}

      {/* Leitungen */}
      <polyline points="50,40 320,40 320,70" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <polyline points={m.offen ? '320,130 320,150' : '320,130 320,200'} fill="none" stroke="currentColor" strokeWidth="2.5" />
      <polyline points={`${m.offen ? '320,180 ' : ''}320,200 50,200`} fill="none" stroke="currentColor" strokeWidth="2.5" />
      {m.offen && (
        <g>
          <Klemme x={320} y={150} />
          <Klemme x={320} y={180} />
          {aktiv === 'Widerstand' && <T x={312} y={170} anker="end" groesse={11} farbe={FARBE.GEFAHR}>abgeklemmt</T>}
          {aktiv === 'Strom' && <T x={312} y={170} anker="end" groesse={11}>aufgetrennt</T>}
        </g>
      )}

      {/* Bauteil */}
      <rect x="310" y="70" width="20" height="60" rx="2" fill="var(--ifm-background-color)" stroke="currentColor" strokeWidth="2.5" />
      <T x={300} y={97} anker="end" groesse={12} fett>R</T>
      <T x={300} y={113} anker="end" groesse={11}>24 Ω</T>
      <Punkt x={320} y={70} />
      <Punkt x={320} y={130} />
      {m.fehler && <T x={185} y={125} anker="middle" groesse={15} fett farbe={FARBE.GEFAHR}>Kurzschluss!</T>}

      {/* Multimeter */}
      <rect x="110" y="215" width="160" height="105" rx="12" fill="#f2b632" stroke="#9a6d00" strokeWidth="2" />
      <rect x="118" y="222" width="144" height="91" rx="8" fill="#37474f" />
      <Anzeige x={127} y={229} b={126} wert={m.wert} einheit={m.einheit} />
      <text x="190" y="276" fontSize="12" textAnchor="middle" fill="#eceff1">Schalter: <tspan fill="#ffd54f" fontWeight="700">{m.stellung}</tspan></text>
      {Object.entries(BUCHSE_KLEIN).map(([name, x]) => (
        <g key={name}>
          <text x={x} y="292" fontSize="10" textAnchor="middle" fill="#eceff1">{name}</text>
          <circle cx={x} cy="303" r="6" fill="#111" stroke={name === 'COM' ? '#bbb' : '#e57373'} strokeWidth="2" />
        </g>
      ))}

      {/* Messleitungen: Rot außen, Schwarz innen – so kreuzen sie sich nicht */}
      <Kabel von={[BUCHSE_KLEIN.COM, 303]} bis={zSchwarz} seite={355} tiefe={26} farbe={FARBE.SCHWARZ} />
      <Kabel von={[BUCHSE_KLEIN[m.rot], 303]} bis={zRot} seite={380} tiefe={40} farbe={FARBE.ROT} />
    </Abbildung>
  );
}

// ---------- Stromzange ----------

const ZANGE = {
  'Ein Leiter': {wert: '16,0', text: 'Die Zange umschließt nur den Außenleiter – sie zeigt den Laststrom.'},
  'Ganze Leitung': {wert: '0,0', text: 'Hin- und Rückstrom fließen gleichzeitig durch die Zange, ihre Magnetfelder heben sich auf – Anzeige null.'},
  Differenzstrom: {wert: '0,012', text: 'Um alle aktiven Leiter (L und N) gelegt, bleibt nur der Strom übrig, der woanders zurückfließt – 12 mA über PE. So findet man Ursachen für RCD-Auslösungen.'},
};

function LeiterQuerschnitt({x, y, art, richtung}) {
  // richtung: "raus" (Punkt) oder "rein" (Kreuz)
  const farbe = art === 'PE' ? FARBE.PE : FARBE[art];
  return (
    <g>
      <circle cx={x} cy={y} r="15" fill={farbe} stroke="currentColor" strokeWidth="1" />
      {art === 'PE' && <circle cx={x} cy={y} r="15" fill="none" stroke={FARBE.GELB} strokeWidth="4" strokeDasharray="6 6" />}
      {richtung === 'raus' && <circle cx={x} cy={y} r="4" fill="#fff" />}
      {richtung === 'rein' && (
        <g stroke="#fff" strokeWidth="3">
          <line x1={x - 6} y1={y - 6} x2={x + 6} y2={y + 6} />
          <line x1={x - 6} y1={y + 6} x2={x + 6} y2={y - 6} />
        </g>
      )}
    </g>
  );
}

export function StromzangeBild() {
  const [aktiv, setAktiv] = useState('Ein Leiter');
  const z = ZANGE[aktiv];
  const ganze = aktiv !== 'Ein Leiter';
  return (
    <Abbildung
      reiter={Object.keys(ZANGE)}
      aktiv={aktiv}
      setAktiv={setAktiv}
      viewBox="0 0 400 260"
      label={`Stromzange: ${aktiv}`}
      unterschrift={<><strong>{aktiv}:</strong> {z.text} Punkt = Strom fließt auf dich zu, Kreuz = von dir weg.</>}
    >
      {/* Zangenbacken */}
      <circle cx="150" cy="110" r="78" fill="none" stroke="#f2b632" strokeWidth="16" strokeDasharray="230 15 230 15" />
      <rect x="120" y="185" width="60" height="70" rx="8" fill="#f2b632" stroke="#9a6d00" />
      {ganze ? (
        <g>
          <circle cx="150" cy="110" r="42" fill="var(--ifm-color-emphasis-300)" stroke={FARBE.RAND} />
          <LeiterQuerschnitt x={130} y={98} art="L" richtung="raus" />
          <LeiterQuerschnitt x={170} y={98} art="N" richtung="rein" />
          <LeiterQuerschnitt x={150} y={130} art="PE" richtung={aktiv === 'Differenzstrom' ? 'rein' : null} />
          <T x={150} y={60} anker="middle" groesse={11}>NYM-J 3×1,5</T>
        </g>
      ) : (
        <g>
          <circle cx="150" cy="110" r="34" fill="none" stroke={FARBE.L} strokeOpacity="0.35" strokeWidth="2" strokeDasharray="4 4" />
          <circle cx="150" cy="110" r="52" fill="none" stroke={FARBE.L} strokeOpacity="0.25" strokeWidth="2" strokeDasharray="4 4" />
          <LeiterQuerschnitt x={150} y={110} art="L" richtung="raus" />
          <T x={150} y={152} anker="middle" groesse={11}>nur L</T>
        </g>
      )}
      {/* Anzeige */}
      <Kasten x={250} y={70} b={135} h={90} titel="Anzeige">
        <Anzeige x={260} y={98} b={115} wert={z.wert} einheit="A" />
      </Kasten>
      {aktiv === 'Differenzstrom' && <T x={250} y={190} groesse={12}>Fehlerstrom fließt über PE</T>}
      {aktiv === 'Ganze Leitung' && <T x={250} y={190} groesse={12}>Felder heben sich auf</T>}
    </Abbildung>
  );
}

// ---------- Messaufbau im Stromkreis ----------

const Y = {L: 85, N: 145, PE: 205};
const X_V = 160; // Ende Verteiler
const X_S = 320; // Steckdose

const AUFBAU = {
  Niederohm: {
    anzeige: ['R', '0,46', 'Ω'],
    ls: false,
    text: 'Spannungsfrei. Im Verteiler L und PE mit einer Prüfbrücke verbinden, an der Steckdose L gegen PE messen: Ergebnis R(L) + R(PE). Brücke danach entfernen!',
  },
  Isolation: {
    anzeige: ['RISO', '>500', 'MΩ'],
    ls: false,
    text: 'Spannungsfrei, Verbraucher ab. 500 V DC zwischen L und PE (danach N und PE) – über die intakte Isolierung fließt praktisch kein Strom.',
  },
  Schleifenimpedanz: {
    anzeige: ['Zs', '0,92', 'Ω'],
    ls: true,
    text: 'Unter Spannung an der entferntesten Steckdose. Der Prüfstrom fließt durch die ganze Fehlerschleife: Trafo – L – Steckdose – PE – zurück. Hinter RCD im Modus ohne Auslösung.',
  },
  RCD: {
    anzeige: ['tA', '24', 'ms'],
    ls: true,
    text: 'Der Tester schickt IΔn von L über PE zurück. Dieser Strom umgeht den Summenstromwandler – der RCD sieht die Differenz und muss schnell genug auslösen.',
  },
};

export function Messaufbau() {
  const [aktiv, setAktiv] = useState('Schleifenimpedanz');
  const a = AUFBAU[aktiv];
  const tester = [200, 245];
  return (
    <Abbildung
      reiter={Object.keys(AUFBAU)}
      aktiv={aktiv}
      setAktiv={setAktiv}
      viewBox="0 0 400 300"
      label={`Messaufbau ${aktiv}`}
      unterschrift={<><strong>{aktiv}:</strong> {a.text}</>}
    >
      {/* Strompfade */}
      {aktiv === 'Niederohm' && <Pfad punkte={[[X_S, Y.L], [135, Y.L], [135, Y.PE], [X_S, Y.PE]]} />}
      {aktiv === 'Schleifenimpedanz' && <Pfad punkte={[[10, Y.L], [X_S, Y.L], [X_S, Y.PE], [70, Y.PE], [70, 250], [10, 250]]} />}
      {aktiv === 'RCD' && <Pfad punkte={[[10, Y.L], [X_S, Y.L], [X_S, Y.PE], [70, Y.PE], [70, 250], [10, 250]]} />}

      {/* Verteiler */}
      <Kasten x={20} y={30} b={X_V - 20} h={230} titel="Verteiler" fuellung="transparent" gestrichelt />
      <T x={4} y={Y.L - 8} groesse={10}>Netz</T>
      <Leiter punkte={[[4, Y.L], [X_S, Y.L]]} art="L" />
      <Leiter punkte={[[4, Y.N], [X_S, Y.N]]} art="N" />
      <Leiter punkte={[[70, Y.PE], [X_S, Y.PE]]} art="PE" />
      <Leiter punkte={[[70, Y.PE], [70, 250], [4, 250]]} art="PE" />
      <T x={6} y={266} groesse={10}>PEN/PE zum Trafo</T>
      {/* RCD über L und N */}
      <rect x="40" y={Y.L - 18} width="34" height={Y.N - Y.L + 36} rx="5" fill="var(--ifm-background-color)" fillOpacity="0.6" stroke="currentColor" strokeWidth="1.5" />
      <T x={57} y={Y.N + 32} anker="middle" groesse={11} fett>RCD</T>
      {/* LS im Außenleiter */}
      <rect x="92" y={Y.L - 15} width="28" height="30" rx="4" fill={a.ls ? 'var(--ifm-color-success-lightest)' : 'var(--ifm-color-emphasis-300)'} stroke="currentColor" strokeWidth="1.5" />
      <T x={106} y={Y.L - 20} anker="middle" groesse={11}>LS {a.ls ? 'ein' : 'aus'}</T>
      {!a.ls && <line x1="98" y1={Y.L} x2="116" y2={Y.L - 10} stroke={FARBE.GEFAHR} strokeWidth="3" />}
      <Punkt x={70} y={Y.PE} />

      {/* Prüfbrücke */}
      {aktiv === 'Niederohm' && (
        <g>
          <line x1="135" y1={Y.L} x2="135" y2={Y.PE} stroke={FARBE.GEFAHR} strokeWidth="3" strokeDasharray="6 4" />
          <T x={140} y={Y.N + 25} groesse={10} farbe={FARBE.GEFAHR}>Brücke</T>
        </g>
      )}

      {/* Steckdose */}
      <Kasten x={X_S - 10} y={50} b={80} h={180} titel="Steckdose" />
      <Klemme x={X_S} y={Y.L} />
      <Klemme x={X_S} y={Y.N} />
      <Klemme x={X_S} y={Y.PE} />
      <T x={X_S + 12} y={Y.L + 5}>L</T>
      <T x={X_S + 12} y={Y.N + 5}>N</T>
      <T x={X_S + 12} y={Y.PE + 5}>PE</T>

      {/* Messgerät */}
      <Kasten x={tester[0] - 15} y={tester[1] - 5} b={120} h={50} />
      <Anzeige x={tester[0] - 8} y={tester[1] + 5} b={106} wert={a.anzeige[1]} einheit={a.anzeige[2]} />
      <T x={tester[0] - 15} y={tester[1] - 10} groesse={11}>Tester: {a.anzeige[0]}</T>
      {aktiv === 'Isolation' ? (
        <g>
          <Messleitung von={[tester[0] + 30, tester[1] - 5]} bis={[145, Y.L]} farbe={FARBE.ROT} />
          <Messleitung von={[tester[0] + 60, tester[1] - 5]} bis={[150, Y.PE]} farbe={FARBE.SCHWARZ} />
          <T x={168} y={Y.N - 8} groesse={11}>500 V DC</T>
        </g>
      ) : (
        <g>
          <Messleitung von={[tester[0] + 90, tester[1] - 5]} bis={[X_S, Y.L]} farbe={FARBE.ROT} />
          <Messleitung von={[tester[0] + 100, tester[1] - 5]} bis={[X_S, Y.PE]} farbe={FARBE.SCHWARZ} />
        </g>
      )}
    </Abbildung>
  );
}
