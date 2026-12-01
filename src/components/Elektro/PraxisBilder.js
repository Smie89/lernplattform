import React, {useState} from 'react';
import {Abbildung, FARBE, Klemme, Leiter, Pfad, Punkt, T} from './Bild';

/*
 * Illustrationen für die Praxis- und Errichtungslektionen.
 *   <Installationszonen />  Wandansicht mit Zonen nach DIN 18015-3
 *   <SteckdoseAnschliessen /> Anschluss in der Dose und richtige Abisolierlänge
 *   <BadBereiche />         Bereiche 0, 1, 2 nach DIN VDE 0100-701
 *   <VerteilerAufbau />     Wohnungsverteiler mit N-Zuordnung je RCD-Gruppe
 *   <NullungBild />         TN-S und klassische Nullung mit Fehlerfällen
 */

const ZONE = 'var(--ifm-color-primary)';

// ---------- Installationszonen ----------

export function Installationszonen() {
  const [aktiv, setAktiv] = useState('Richtig verlegt');
  const s = 0.88; // px je cm (Raumhöhe 2,50 m = 220 px)
  const boden = 240;
  const decke = 20;
  const y = (cm) => boden - cm * s;
  const senkrecht = (kante, seite) => {
    // 10–30 cm neben einer Kante, seite = -1 links, +1 rechts
    const a = kante + seite * 10 * s;
    const b = kante + seite * 30 * s;
    return [Math.min(a, b), Math.abs(b - a)];
  };
  const tuer = [95, 175];
  const fenster = [245, 320];
  const kanten = [
    [20, 1], [tuer[0], -1], [tuer[1], 1], [fenster[0], -1], [fenster[1], 1], [380, -1],
  ];
  return (
    <Abbildung
      reiter={['Richtig verlegt', 'Falsch verlegt', 'Nur Zonen']}
      aktiv={aktiv}
      setAktiv={setAktiv}
      viewBox="0 0 400 275"
      label="Wandansicht mit Installationszonen nach DIN 18015-3"
      unterschrift={<>Leitungen nur <strong>waagerecht und senkrecht</strong> in den Zonen: oben und unten 15–45 cm von Decke bzw. Boden, senkrecht 10–30 cm neben Türen, Fenstern und Ecken. Die mittlere Zone (100–130 cm) gilt an Wänden mit Arbeitsflächen.</>}
    >
      <rect x="20" y={decke} width="360" height={boden - decke} fill="var(--ifm-color-emphasis-100)" stroke={FARBE.RAND} strokeWidth="2" />
      {/* waagerechte Zonen */}
      <rect x="20" y={decke + 15 * s} width="360" height={30 * s} fill={ZONE} fillOpacity="0.22" />
      <rect x="20" y={y(45)} width="360" height={30 * s} fill={ZONE} fillOpacity="0.22" />
      <rect x="20" y={y(130)} width="360" height={30 * s} fill={ZONE} fillOpacity="0.1" stroke={ZONE} strokeDasharray="4 4" />
      {/* senkrechte Zonen */}
      {kanten.map(([k, seite]) => {
        const [x, b] = senkrecht(k, seite);
        return <rect key={`${k}${seite}`} x={x} y={decke} width={b} height={boden - decke} fill={ZONE} fillOpacity="0.22" />;
      })}
      {/* Tür und Fenster */}
      <rect x={tuer[0]} y={y(200)} width={tuer[1] - tuer[0]} height={200 * s} fill="var(--ifm-background-color)" stroke="currentColor" strokeWidth="2" />
      <T x={(tuer[0] + tuer[1]) / 2} y={y(100)} anker="middle" groesse={12}>Tür</T>
      <rect x={fenster[0]} y={y(210)} width={fenster[1] - fenster[0]} height={120 * s} fill="#bbdefb" fillOpacity="0.6" stroke="currentColor" strokeWidth="2" />
      <T x={(fenster[0] + fenster[1]) / 2} y={y(150)} anker="middle" groesse={12}>Fenster</T>
      {/* Beschriftung */}
      <T x={200} y={decke + 25 * s + 4} groesse={11}>obere Zone</T>
      <T x={230} y={y(30) + 4} groesse={11}>untere Zone</T>
      <T x={351} y={y(118)} anker="middle" groesse={10}>mittlere</T>
      <T x={351} y={y(106)} anker="middle" groesse={10}>Zone</T>

      {aktiv !== 'Nur Zonen' && (
        <g>
          <Leiter punkte={[[22, decke + 40 * s], [372, decke + 40 * s]]} art="L" breite={2.5} />
          <Leiter punkte={[[185, decke + 40 * s], [185, y(105)]]} art="L" breite={2.5} />
          <Leiter punkte={[[35, decke + 40 * s], [35, y(30)], [70, y(30)]]} art="L" breite={2.5} />
          <rect x="178" y={y(105) - 7} width="14" height="14" rx="2" fill="#fff" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="70" cy={y(30)} r="8" fill="#fff" stroke="currentColor" strokeWidth="1.5" />
          <T x={197} y={y(105) - 2} groesse={10}>Schalter</T>
          <T x={197} y={y(105) + 10} groesse={10}>105 cm</T>
        </g>
      )}
      {aktiv === 'Falsch verlegt' && (
        <g>
          <line x1="185" y1={y(105)} x2="300" y2={y(60)} stroke={FARBE.GEFAHR} strokeWidth="3" strokeDasharray="6 5" />
          <circle cx="300" cy={y(60)} r="8" fill="#fff" stroke={FARBE.GEFAHR} strokeWidth="2.5" />
          <T x={290} y={236} anker="middle" groesse={11} farbe={FARBE.GEFAHR} fett>✗ schräg, außerhalb der Zone</T>
        </g>
      )}
      {/* Maße */}
      <T x={20} y={268} groesse={10}>Raumhöhe 2,50 m · Tür 2,00 m · Fensterbrüstung 90 cm</T>
    </Abbildung>
  );
}

// ---------- Steckdose anschließen ----------

const KUPFER = '#c87533';

function Ader({y, isoEnde, kupferEnde, farbe}) {
  return (
    <g>
      <line x1="40" y1={y} x2={isoEnde} y2={y} stroke={farbe} strokeWidth="12" strokeLinecap="round" />
      <line x1={isoEnde} y1={y} x2={kupferEnde} y2={y} stroke={KUPFER} strokeWidth="6" />
    </g>
  );
}

function KlemmeSeitlich({y}) {
  return (
    <g>
      <rect x="220" y={y - 20} width="90" height="40" rx="6" fill="var(--ifm-color-emphasis-200)" stroke="currentColor" strokeWidth="1.5" />
      <rect x="240" y={y - 10} width="55" height="20" fill="none" stroke="#9e9e9e" strokeDasharray="3 3" />
      <T x={267} y={y - 24} anker="middle" groesse={10}>Kontaktbereich</T>
    </g>
  );
}

export function SteckdoseAnschliessen() {
  const [aktiv, setAktiv] = useState('Anschluss');
  if (aktiv === 'Abisolieren') {
    const reihen = [
      {y: 55, iso: 250, cu: 270, ok: false, text: 'zu kurz: Isolierung in der Klemme, kaum Kontakt'},
      {y: 140, iso: 222, cu: 292, ok: true, text: 'richtig: Isolierung bis an die Klemme'},
      {y: 225, iso: 175, cu: 292, ok: false, text: 'zu lang: blankes Kupfer außerhalb'},
    ];
    return (
      <Abbildung
        reiter={['Anschluss', 'Abisolieren']}
        aktiv={aktiv}
        setAktiv={setAktiv}
        viewBox="0 0 400 270"
        label="Abisolierlänge: zu kurz, richtig, zu lang"
        unterschrift={<>Die <strong>Abisolierlänge</strong> steht auf der Klemme (oft 9–12 mm). Ohne Kerben abisolieren und nach dem Klemmen an jedem Leiter ziehen (Zugprobe).</>}
      >
        {reihen.map((r) => (
          <g key={r.y}>
            <KlemmeSeitlich y={r.y} />
            <Ader y={r.y} isoEnde={r.iso} kupferEnde={r.cu} farbe={FARBE.L} />
            {!r.ok && r.iso < 220 && <rect x={r.iso} y={r.y - 10} width={220 - r.iso} height="20" fill="none" stroke={FARBE.GEFAHR} strokeWidth="2" />}
            <T x={330} y={r.y + 5} groesse={20}>{r.ok ? '✅' : '❌'}</T>
            <T x={40} y={r.y + 32} groesse={11}>{r.text}</T>
          </g>
        ))}
      </Abbildung>
    );
  }

  const dose = [140, 145];
  return (
    <Abbildung
      reiter={['Anschluss', 'Abisolieren']}
      aktiv={aktiv}
      setAktiv={setAktiv}
      viewBox="0 0 400 270"
      label="Schutzkontaktsteckdose in der Unterputzdose angeschlossen"
      unterschrift={<>Mantel bis in die Dose, <strong>PE etwas länger</strong> als L und N, Aderreserve in Schlaufen. L und N dürfen bei der Schutzkontaktsteckdose getauscht liegen – im Objekt aber einheitlich.</>}
    >
      <circle cx={dose[0]} cy={dose[1]} r="110" fill="var(--ifm-color-emphasis-100)" stroke={FARBE.RAND} strokeWidth="3" />
      {/* Mantelleitung */}
      <rect x="128" y="0" width="24" height="62" rx="4" fill="#cfd8dc" stroke="#90a4ae" />
      <T x={160} y={14} groesse={10}>NYM-J 3×1,5</T>
      {/* Steckdoseneinsatz */}
      <rect x="80" y="120" width="120" height="85" rx="10" fill="var(--ifm-color-emphasis-300)" stroke="currentColor" strokeWidth="1.5" />
      <Klemme x={100} y={140} />
      <Klemme x={180} y={140} />
      <Klemme x={140} y={190} />
      <T x={100} y={160} anker="middle" groesse={11} fett>L</T>
      <T x={180} y={160} anker="middle" groesse={11} fett>N</T>
      <T x={140} y={212} anker="middle" groesse={11} fett>PE</T>
      {/* Adern */}
      <Leiter punkte={[[134, 62], [120, 85], [70, 100], [80, 128], [100, 140]]} art="L" breite={5} />
      <Leiter punkte={[[146, 62], [165, 85], [212, 100], [200, 128], [180, 140]]} art="N" breite={5} />
      <Leiter punkte={[[140, 62], [140, 80], [60, 140], [70, 225], [140, 228], [140, 190]]} art="PE" breite={5} />
      {/* Hinweise */}
      <line x1="152" y1="58" x2="262" y2="45" stroke="currentColor" strokeWidth="1" />
      <T x={265} y={49} groesse={11}>Mantel endet in der Dose</T>
      <line x1="72" y1="215" x2="262" y2="240" stroke="currentColor" strokeWidth="1" />
      <T x={265} y={244} groesse={11}>PE länger – reißt zuletzt ab</T>
      <line x1="190" y1="140" x2="262" y2="120" stroke="currentColor" strokeWidth="1" />
      <T x={265} y={124} groesse={11}>Klemme: Länge</T>
      <T x={265} y={138} groesse={11}>nach Aufdruck</T>
    </Abbildung>
  );
}

// ---------- Bad-Bereiche ----------

export function BadBereiche() {
  const [aktiv, setAktiv] = useState('Badewanne');
  const s = 0.8;
  const boden = 240;
  const oben = boden - 225 * s; // 2,25 m
  const wand = 30;
  const wanne = aktiv === 'Badewanne';
  const b1 = wanne ? 170 * s : 120 * s;
  return (
    <Abbildung
      reiter={['Badewanne', 'Bodengleiche Dusche']}
      aktiv={aktiv}
      setAktiv={setAktiv}
      viewBox="0 0 400 275"
      label={`Bereiche im Bad, Seitenansicht: ${aktiv}`}
      unterschrift={
        wanne ? (
          <>Bereich <strong>0</strong> ist das Innere der Wanne, Bereich <strong>1</strong> der Raum darüber bis 2,25 m, Bereich <strong>2</strong> ein 60 cm breiter Streifen daneben. Steckdosen erst außerhalb von Bereich 2; alle Stromkreise mit 30-mA-RCD.</>
        ) : (
          <>Ohne Duschtasse reicht Bereich <strong>1</strong> 1,20 m weit um den festen Wasserauslass und bis 2,25 m hoch. Steckdosen und Schalter außerhalb; alle Stromkreise mit 30-mA-RCD.</>
        )
      }
    >
      {/* Raum */}
      <line x1={wand} y1="20" x2={wand} y2={boden} stroke="currentColor" strokeWidth="4" />
      <line x1={wand} y1={boden} x2="390" y2={boden} stroke="currentColor" strokeWidth="4" />
      {/* Bereich 1 */}
      <rect x={wand} y={oben} width={b1} height={boden - oben - (wanne ? 44 : 0)} fill="#ff9800" fillOpacity="0.28" />
      <T x={wand + b1 / 2} y={oben + 40} anker="middle" groesse={22} fett>1</T>
      {wanne && (
        <g>
          {/* Bereich 2 */}
          <rect x={wand + b1} y={oben} width={60 * s} height={boden - oben} fill="#ffeb3b" fillOpacity="0.35" />
          <T x={wand + b1 + 24} y={oben + 40} anker="middle" groesse={22} fett>2</T>
          {/* Wanne mit Bereich 0 */}
          <rect x={wand} y={boden - 44} width={b1} height="44" fill="#64b5f6" fillOpacity="0.45" stroke="currentColor" strokeWidth="2" />
          <T x={wand + b1 / 2} y={boden - 14} anker="middle" groesse={20} fett>0</T>
          <T x={wand + b1 + 24} y={boden + 16} anker="middle" groesse={10}>60 cm</T>
        </g>
      )}
      {!wanne && (
        <g>
          <line x1={wand} y1={boden - 200 * s} x2={wand + 22} y2={boden - 200 * s} stroke="currentColor" strokeWidth="3" />
          <path d={`M${wand + 22},${boden - 200 * s} l8,10 h-16 z`} fill="currentColor" />
          <T x={wand + 4} y={boden - 200 * s - 8} groesse={10}>fester Wasserauslass</T>
          <line x1={wand} y1={boden + 12} x2={wand + b1} y2={boden + 12} stroke="currentColor" strokeWidth="1" />
          <T x={wand + b1 / 2} y={boden + 26} anker="middle" groesse={10}>1,20 m</T>
          <rect x={wand + 40} y={boden - 4} width="24" height="4" fill="currentColor" />
        </g>
      )}
      {/* Höhe */}
      <line x1="16" y1={oben} x2="16" y2={boden} stroke="currentColor" strokeWidth="1" />
      <T x={14} y={oben - 6} groesse={10}>2,25 m</T>
      {/* Steckdose außerhalb */}
      <rect x="318" y={boden - 120} width="26" height="26" rx="4" fill="#fff" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="326" cy={boden - 107} r="2.5" fill="#333" />
      <circle cx="336" cy={boden - 107} r="2.5" fill="#333" />
      <T x={331} y={boden - 128} anker="middle" groesse={11}>✅ außerhalb</T>
    </Abbildung>
  );
}

// ---------- Verteiler-Aufbau ----------

const GRUPPE = {1: '#ef6c00', 2: '#ab47bc'};

function Geraet({x, y, b, h = 50, text, farbe, unter}) {
  return (
    <g>
      <rect x={x} y={y} width={b} height={h} rx="4" fill="#fafafa" stroke={farbe ?? '#616161'} strokeWidth={farbe ? 3 : 1.5} />
      <rect x={x + b / 2 - 4} y={y + 18} width="8" height="14" rx="2" fill="#424242" />
      {text && <text x={x + b / 2} y={y + 13} fontSize="10" textAnchor="middle" fill="#212121">{text}</text>}
      {unter && <text x={x + b / 2} y={y + h - 4} fontSize="10" textAnchor="middle" fill="#212121">{unter}</text>}
    </g>
  );
}

export function VerteilerAufbau() {
  const [aktiv, setAktiv] = useState('Richtig');
  const falsch = aktiv !== 'Richtig';
  const ls = (reihe, i) => 128 + i * 24;
  const nOk = [275, 245];
  const nFalsch = [135, 245];
  const n = falsch ? nFalsch : nOk;
  return (
    <Abbildung
      reiter={['Richtig', 'Fehler: N falsch aufgelegt']}
      aktiv={aktiv}
      setAktiv={setAktiv}
      viewBox="0 0 400 330"
      label={`Wohnungsverteiler, ${aktiv}`}
      unterschrift={
        falsch ? (
          <><strong>Fehler:</strong> Der N von Stromkreis 6 (Küche, hinter RCD 2) liegt auf der N-Klemme von RCD 1. Der Strom fließt über RCD 2 hin und über RCD 1 zurück – <strong>beide</strong> sehen einen Differenzstrom und lösen aus, sobald in der Küche etwas eingeschaltet wird.</>
        ) : (
          <>Jede RCD-Gruppe hat ihren <strong>eigenen N-Klemmenblock</strong>. Der N von Stromkreis 6 (Küche) liegt auf dem Block von RCD 2 – derselbe RCD, über den auch sein Außenleiter läuft.</>
        )
      }
    >
      <rect x="10" y="10" width="380" height="310" rx="10" fill="var(--ifm-color-emphasis-200)" stroke={FARBE.RAND} strokeWidth="2" />
      {[50, 120, 190].map((yy) => <line key={yy} x1="20" y1={yy} x2="380" y2={yy} stroke="#9e9e9e" strokeWidth="6" />)}
      {/* Reihe 1 */}
      <Geraet x={30} y={25} b={66} text="Hauptschalter" />
      <Geraet x={106} y={25} b={88} text="SPD Typ 2" />
      <T x={210} y={44} groesse={11} farbe={GRUPPE[1]} fett>■ Gruppe RCD 1</T>
      <T x={210} y={62} groesse={11} farbe={GRUPPE[2]} fett>■ Gruppe RCD 2</T>
      {/* Reihe 2 und 3 */}
      {[1, 2].map((g) => {
        const yy = g === 1 ? 95 : 165;
        return (
          <g key={g}>
            <Geraet x={30} y={yy} b={88} text={`RCD ${g}`} unter="40 A 30 mA" farbe={falsch && GRUPPE[g] ? FARBE.GEFAHR : GRUPPE[g]} />
            {[0, 1, 2, 3].map((i) => {
              const nr = (g - 1) * 4 + i + 1;
              return <Geraet key={i} x={ls(g, i)} y={yy} b={22} text={String(nr)} unter="B16" farbe={nr === 6 ? '#1565c0' : undefined} />;
            })}
          </g>
        );
      })}
      {falsch && (
        <g>
          <T x={240} y={122} groesse={12} farbe={FARBE.GEFAHR} fett>löst aus!</T>
          <T x={240} y={192} groesse={12} farbe={FARBE.GEFAHR} fett>löst aus!</T>
        </g>
      )}
      {/* N-Klemmenblöcke */}
      {[[30, 1], [170, 2]].map(([x, g]) => (
        <g key={g}>
          <rect x={x} y="235" width="120" height="20" rx="3" fill="#e3f2fd" stroke={GRUPPE[g]} strokeWidth="3" />
          {[0, 1, 2, 3, 4].map((i) => <circle key={i} cx={x + 15 + i * 22.5} cy="245" r="4" fill="#90a4ae" />)}
          <T x={x + 60} y={268} anker="middle" groesse={10}>N-Klemmen RCD {g}</T>
        </g>
      ))}
      {/* PE-Schiene */}
      <Leiter punkte={[[30, 285], [370, 285]]} art="PE" breite={8} />
      <T x={30} y={303} groesse={10}>PE-Schiene</T>
      {/* N von den RCDs zu ihren Blöcken */}
      <Leiter punkte={[[40, 145], [40, 155], [20, 155], [20, 245], [30, 245]]} art="N" breite={2.5} />
      <Leiter punkte={[[40, 215], [40, 226], [165, 226], [165, 245], [170, 245]]} art="N" breite={2.5} />
      {/* Abgang Stromkreis 6 */}
      {falsch && <Pfad punkte={[[n[0], n[1]], [n[0], 263], [345, 263], [345, 312]]} farbe={FARBE.GEFAHR} />}
      <Leiter punkte={[[163, 215], [163, 221], [335, 221], [335, 312]]} art="L" breite={2.5} />
      <Leiter punkte={[[n[0], n[1]], [n[0], 263], [345, 263], [345, 312]]} art="N" breite={2.5} />
      <Leiter punkte={[[355, 285], [355, 312]]} art="PE" breite={2.5} />
      <Punkt x={n[0]} y={n[1]} r={4} farbe={falsch ? FARBE.GEFAHR : FARBE.N} />
      <T x={330} y={308} anker="end" groesse={10}>Abgang 6 Küche</T>
    </Abbildung>
  );
}

// ---------- Klassische Nullung ----------

const NULLUNG = {
  'TN-S': 'Getrennter Schutzleiter: Das Gehäuse liegt über den PE am Erdpotential. Ein Körperschluss wird zum Kurzschluss, der LS schaltet ab.',
  Nullung: 'Klassische Nullung: In der Steckdose verbindet eine Brücke den Schutzkontakt mit dem Neutralleiter. Solange alles intakt ist, funktioniert das – mit 1,5 mm² als PEN.',
  'N-Bruch': 'Der Neutralleiter ist unterbrochen. Über das eingeschaltete Gerät zieht der Außenleiter den N hinter der Bruchstelle auf 230 V – und über die Brücke das Gehäuse gleich mit.',
  'L/N vertauscht': 'L und N wurden in der Steckdose vertauscht angeschlossen. Die Brücke verbindet den Schutzkontakt jetzt direkt mit dem Außenleiter – das Gehäuse steht sofort unter Spannung.',
};

export function NullungBild() {
  const [aktiv, setAktiv] = useState('Nullung');
  const nullung = aktiv !== 'TN-S';
  const bruch = aktiv === 'N-Bruch';
  const vertauscht = aktiv === 'L/N vertauscht';
  const gefahr = bruch || vertauscht;
  const yL = 70;
  const yN = 130;
  const yPE = 190;
  return (
    <Abbildung
      reiter={Object.keys(NULLUNG)}
      aktiv={aktiv}
      setAktiv={setAktiv}
      viewBox="0 0 400 250"
      label={`Steckdose ${aktiv}`}
      unterschrift={<><strong>{aktiv}:</strong> {NULLUNG[aktiv]}</>}
    >
      {/* Gefährlicher Pfad */}
      {bruch && <Pfad punkte={[[20, yL], [260, yL], [330, yL], [330, 140], [260, yN], [215, yN], [215, yPE], [300, yPE]]} farbe={FARBE.GEFAHR} />}
      {vertauscht && <Pfad punkte={[[20, yL], [160, yL], [200, yN], [215, yN], [215, yPE], [300, yPE]]} farbe={FARBE.GEFAHR} />}

      <T x={10} y={yL - 8} groesse={11}>vom Verteiler</T>
      {/* Zuleitungen */}
      {vertauscht ? (
        <g>
          <Leiter punkte={[[20, yL], [160, yL], [200, yN], [215, yN]]} art="L" />
          <Leiter punkte={[[20, yN], [160, yN], [200, yL], [215, yL]]} art={nullung ? 'PEN' : 'N'} />
        </g>
      ) : (
        <g>
          <Leiter punkte={[[20, yL], [215, yL]]} art="L" />
          <Leiter punkte={[[20, yN], [215, yN]]} art={nullung ? 'PEN' : 'N'} />
        </g>
      )}
      <T x={24} y={yN - 8} groesse={11}>{nullung ? 'N als PEN' : 'N'}</T>
      {!nullung && (
        <g>
          <Leiter punkte={[[20, yPE], [215, yPE]]} art="PE" />
          <T x={24} y={yPE - 8} groesse={11}>PE</T>
        </g>
      )}
      {bruch && (
        <g stroke={FARBE.GEFAHR} strokeWidth="4">
          <line x1="105" y1={yN - 14} x2="125" y2={yN + 14} />
          <line x1="105" y1={yN + 14} x2="125" y2={yN - 14} />
        </g>
      )}
      {bruch && <T x={115} y={yN + 32} anker="middle" groesse={11} farbe={FARBE.GEFAHR} fett>Bruch</T>}

      {/* Steckdose */}
      <rect x="200" y="45" width="60" height="170" rx="8" fill="var(--ifm-color-emphasis-200)" stroke={FARBE.RAND} strokeWidth="1.5" />
      <T x={230} y={40} anker="middle" groesse={11} fett>Steckdose</T>
      <Klemme x={215} y={yL} />
      <Klemme x={215} y={yN} />
      <rect x="208" y={yPE - 6} width="14" height="12" rx="2" fill={FARBE.PE} />
      <T x={248} y={yPE + 22} anker="middle" groesse={10}>Schutz-</T>
      <T x={248} y={yPE + 33} anker="middle" groesse={10}>kontakt</T>
      {nullung && (
        <g>
          <line x1="215" y1={yN} x2="215" y2={yPE} stroke={FARBE.GEFAHR} strokeWidth="4" />
          <T x={222} y={(yN + yPE) / 2 + 4} groesse={10} farbe={FARBE.GEFAHR} fett>Brücke</T>
        </g>
      )}

      {/* Gerät */}
      <rect x="290" y="45" width="100" height="170" rx="10" fill={gefahr ? '#ffcdd2' : 'var(--ifm-color-emphasis-100)'} stroke={gefahr ? FARBE.GEFAHR : 'currentColor'} strokeWidth={gefahr ? 4 : 2} />
      <T x={340} y={62} anker="middle" groesse={11} fett farbe={gefahr ? '#b71c1c' : 'currentColor'}>Gerät, SK I</T>
      <Leiter punkte={[[215, yL], [330, yL], [330, 95]]} art="L" breite={2.5} />
      <rect x="320" y="95" width="20" height="35" fill="var(--ifm-background-color)" stroke="currentColor" strokeWidth="2" />
      <Leiter punkte={[[330, 130], [330, 140], [260, yN], [215, yN]]} art="N" breite={2.5} />
      <Leiter punkte={[[215, yPE], [300, yPE]]} art="PE" breite={2.5} />
      <Punkt x={300} y={yPE} r={5} />
      <T x={340} y={yPE + 4} anker="middle" groesse={11} farbe={gefahr ? '#b71c1c' : 'currentColor'} fett>
        {gefahr ? '230 V!' : 'Gehäuse'}
      </T>
    </Abbildung>
  );
}
