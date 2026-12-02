import React, {useState} from 'react';
import {MESSORTE, simuliere, formatiere} from '@site/src/lib/messsim.mjs';
import {Anzeige, FARBE, Klemme, Punkt, T} from './Bild';
import styles from './styles.module.css';

/*
 * Messsimulator: Quelle, R1 und R2 in Reihe oder parallel, Multimeter frei anschließbar.
 * Die Physik steckt in src/lib/messsim.mjs (getestet in scripts/messsim.test.mjs).
 */

const WIDERSTAENDE = [10, 22, 47, 100, 220, 470, 1000, 2200, 4700, 10000];

// Lage der Bauteile und Messpunkte im Bild; richtung = von wo die Prüfspitze kommt
const LAGE = {
  reihe: {
    quelle: [{p: [50, 70], d: [1, 0]}, {p: [50, 170], d: [1, 0]}],
    r1: [{p: [150, 40], d: [0, 1]}, {p: [230, 40], d: [0, 1]}],
    r2: [{p: [320, 80], d: [-1, 0]}, {p: [320, 150], d: [-1, 0]}],
    leitung: [{p: [240, 200], d: [0, 1]}, {p: [180, 200], d: [0, 1]}],
  },
  parallel: {
    quelle: [{p: [50, 70], d: [1, 0]}, {p: [50, 170], d: [1, 0]}],
    r1: [{p: [200, 80], d: [-1, 0]}, {p: [200, 140], d: [-1, 0]}],
    r2: [{p: [320, 80], d: [-1, 0]}, {p: [320, 140], d: [-1, 0]}],
    zweig1: [{p: [200, 155], d: [-1, 0]}, {p: [200, 185], d: [-1, 0]}],
    zweig2: [{p: [320, 155], d: [-1, 0]}, {p: [320, 185], d: [-1, 0]}],
    zuleitung: [{p: [140, 200], d: [0, 1]}, {p: [90, 200], d: [0, 1]}],
  },
};

const BUCHSE = {A: 160, COM: 200, 'VΩ': 240};
const BUCHSE_Y = 262;

const Linie = ({punkte}) => (
  <polyline points={punkte.map((x) => x.join(',')).join(' ')} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
);

function Widerstand({x, y, senkrecht, name, wert, werte}) {
  const [b, h] = senkrecht ? [20, 60] : [80, 20];
  return (
    <g>
      <rect x={x - b / 2} y={y - h / 2} width={b} height={h} rx="2" fill="var(--ifm-background-color)" stroke="currentColor" strokeWidth="2.5" />
      <T x={senkrecht ? x + 16 : x} y={senkrecht ? y - 4 : y - 16} anker={senkrecht ? 'start' : 'middle'} groesse={12} fett>{name}</T>
      <T x={senkrecht ? x + 16 : x} y={senkrecht ? y + 10 : y + 5} anker={senkrecht ? 'start' : 'middle'} groesse={senkrecht ? 11 : 10}>{wert}</T>
      {werte && werte.map((zeile, i) => (
        <T key={i} x={senkrecht ? x + 16 : x + (i ? 30 : -30)} y={senkrecht ? y + 25 + i * 12 : y + 30} anker={senkrecht ? 'start' : 'middle'} groesse={10} farbe={FARBE.PFAD}>
          {zeile}
        </T>
      ))}
    </g>
  );
}

function Kabel({von, ziel, farbe}) {
  const [bx, by] = von;
  const [tx, ty] = ziel.p;
  const [dx, dy] = ziel.d;
  // Spitze kommt aus Richtung d; davor ein kurzes gerades Stück
  const sx = tx + dx * 10;
  const sy = ty + dy * 10;
  return (
    <g>
      <path d={`M${bx},${by} C${bx},${by - 60} ${sx + dx * 70},${sy + dy * 70} ${sx},${sy}`} fill="none" stroke={farbe} strokeWidth="3.5" strokeLinecap="round" />
      <line x1={sx} y1={sy} x2={tx + dx * 2} y2={ty + dy * 2} stroke="#bdbdbd" strokeWidth="3" strokeLinecap="round" />
      <circle cx={bx} cy={by} r="4.5" fill={farbe} />
    </g>
  );
}

function Schaltbild({schaltung, messort, r1, r2, u, quelleEin, ergebnis, modus, buchse, zeigeWerte}) {
  const offen = MESSORTE[schaltung][messort].art === 'reihe' ? messort : null;
  const w = ergebnis.werte;
  const wertText = (uu, ii) => {
    const fu = formatiere(uu, 'V');
    const fi = formatiere(ii, 'A');
    return [`${fu.text} V`, `${fi.text} ${fi.einheit}`];
  };
  const [ziRot, ziSchwarz] = LAGE[schaltung][messort];
  const rStr = (r) => {
    const f = formatiere(r, 'Ω');
    return `${f.text.replace(/,0+$/, '')} ${f.einheit}`;
  };
  const rahmen = {ok: '#5d7d63', warnung: '#ef6c00', gefahr: FARBE.GEFAHR}[ergebnis.zustand];

  return (
    <svg viewBox="0 0 400 365" className={styles.netz} style={{maxWidth: 460}} role="img" aria-label={`Messung ${MESSORTE[schaltung][messort].name}, Anzeige ${ergebnis.anzeige} ${ergebnis.einheit}`}>
      {/* Quelle */}
      <g opacity={quelleEin ? 1 : 0.35}>
        <Linie punkte={[[50, 40], [50, 106]]} />
        <Linie punkte={[[50, 124], [50, 200]]} />
        <line x1="32" y1="106" x2="68" y2="106" stroke="currentColor" strokeWidth="2.5" />
        <line x1="41" y1="124" x2="59" y2="124" stroke="currentColor" strokeWidth="6" />
        <T x={60} y={100} groesse={13} fett>+</T>
        <T x={60} y={140} groesse={13} fett>−</T>
      </g>
      <T x={28} y={120} anker="end" groesse={11}>{quelleEin ? `${String(u).replace('.', ',')} V` : 'aus'}</T>

      {schaltung === 'reihe' ? (
        <g>
          <Linie punkte={[[50, 40], [150, 40]]} />
          <Linie punkte={[[230, 40], [320, 40], [320, 80]]} />
          <Linie punkte={offen === 'leitung' ? [[320, 150], [320, 200], [240, 200]] : [[320, 150], [320, 200], [50, 200]]} />
          {offen === 'leitung' && <Linie punkte={[[180, 200], [50, 200]]} />}
          <Widerstand x={190} y={40} name="R1" wert={rStr(r1)} werte={zeigeWerte && wertText(w.u1, w.i1)} />
          <Widerstand x={320} y={115} senkrecht name="R2" wert={rStr(r2)} werte={zeigeWerte && wertText(w.u2, w.i2)} />
          {offen === 'leitung' && (<><Klemme x={240} y={200} /><Klemme x={180} y={200} /></>)}
        </g>
      ) : (
        <g>
          <Linie punkte={[[50, 40], [320, 40], [320, 80]]} />
          <Linie punkte={[[200, 40], [200, 80]]} />
          <Punkt x={200} y={40} />
          {[[200, 'zweig1'], [320, 'zweig2']].map(([x, ort]) => (
            offen === ort ? (
              <g key={ort}>
                <Linie punkte={[[x, 140], [x, 155]]} />
                <Linie punkte={[[x, 185], [x, 200]]} />
                <Klemme x={x} y={155} />
                <Klemme x={x} y={185} />
              </g>
            ) : <Linie key={ort} punkte={[[x, 140], [x, 200]]} />
          ))}
          {offen === 'zuleitung' ? (
            <g>
              <Linie punkte={[[320, 200], [140, 200]]} />
              <Linie punkte={[[90, 200], [50, 200]]} />
              <Klemme x={140} y={200} />
              <Klemme x={90} y={200} />
            </g>
          ) : <Linie punkte={[[320, 200], [50, 200]]} />}
          <Punkt x={200} y={200} />
          <Widerstand x={200} y={110} senkrecht name="R1" wert={rStr(r1)} werte={zeigeWerte && wertText(w.u1, w.i1)} />
          <Widerstand x={320} y={110} senkrecht name="R2" wert={rStr(r2)} werte={zeigeWerte && wertText(w.u2, w.i2)} />
        </g>
      )}

      {/* Multimeter: Buchsen oben, damit die Leitungen frei zum Stromkreis laufen */}
      <rect x="110" y="240" width="180" height="120" rx="14" fill="#f2b632" stroke="#9a6d00" strokeWidth="2" />
      <rect x="119" y="249" width="162" height="102" rx="9" fill="#37474f" />
      {Object.entries(BUCHSE).map(([name, x]) => (
        <g key={name}>
          <circle cx={x} cy={BUCHSE_Y} r="6" fill="#111" stroke={name === 'COM' ? '#bbb' : '#e57373'} strokeWidth="2" />
          <text x={x} y="282" fontSize="10" textAnchor="middle" fill="#eceff1">{name}</text>
        </g>
      ))}
      <rect x="133" y="288" width="134" height="34" rx="6" fill="none" stroke={rahmen} strokeWidth="3" />
      <Anzeige x={135} y={290} b={130} wert={ergebnis.anzeige} einheit={ergebnis.einheit} />
      <text x="200" y="341" fontSize="12" textAnchor="middle" fill="#eceff1">
        Schalter: <tspan fill="#ffd54f" fontWeight="700">{modus === 'Ω' ? 'Ω' : `${modus}⎓`}</tspan>
      </text>

      <Kabel von={[BUCHSE.COM, BUCHSE_Y]} ziel={ziSchwarz} farbe={FARBE.SCHWARZ} />
      <Kabel von={[BUCHSE[buchse], BUCHSE_Y]} ziel={ziRot} farbe={FARBE.ROT} />
    </svg>
  );
}

function Knoepfe({titel, optionen, wert, setze}) {
  return (
    <div style={{marginBottom: '0.5rem'}}>
      <div className={styles.label} style={{textAlign: 'center', marginBottom: '0.25rem'}}>{titel}</div>
      <div className={styles.reiter} role="group" aria-label={titel}>
        {optionen.map(([k, name]) => (
          <button key={k} type="button" aria-pressed={wert === k} onClick={() => setze(k)}>
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

export function MessSimulator() {
  const [schaltung, setSchaltung] = useState('reihe');
  const [u, setU] = useState(12);
  const [quelleEin, setQuelleEin] = useState(true);
  const [r1, setR1] = useState(100);
  const [r2, setR2] = useState(220);
  const [messort, setMessort] = useState('r1');
  const [modus, setModus] = useState('V');
  const [buchse, setBuchse] = useState('VΩ');
  const [zeigeWerte, setZeigeWerte] = useState(false);

  const orte = MESSORTE[schaltung];
  const ort = orte[messort] ? messort : 'r1';
  const ergebnis = simuliere({u, r1, r2, schaltung, messort: ort, modus, buchse, quelleEin});
  const klasse = {ok: styles.ok, warnung: styles.warnung, gefahr: styles.nichtOk}[ergebnis.zustand];
  const symbol = {ok: '✅', warnung: '⚠️', gefahr: '⛔'}[ergebnis.zustand];

  const auswahlR = (wert, setze, label) => (
    <label className={styles.feld}>
      <span className={styles.label}>{label}</span>
      <span className={styles.eingabe}>
        <select value={wert} onChange={(e) => setze(Number(e.target.value))}>
          {WIDERSTAENDE.map((r) => (
            <option key={r} value={r}>{r >= 1000 ? `${String(r / 1000).replace('.', ',')} kΩ` : `${r} Ω`}</option>
          ))}
        </select>
      </span>
    </label>
  );

  return (
    <div className={styles.rechner}>
      <div className={styles.titel}>🔬 Messsimulator</div>

      <Knoepfe titel="Schaltung" wert={schaltung} setze={(s) => { setSchaltung(s); if (!MESSORTE[s][messort]) setMessort('r1'); }} optionen={[['reihe', 'Reihe'], ['parallel', 'Parallel']]} />

      <div className={styles.raster}>
        <label className={styles.feld}>
          <span className={styles.label}>Spannung der Quelle: {String(u).replace('.', ',')} V</span>
          <input type="range" min="0" max="24" step="0.5" value={u} onChange={(e) => setU(Number(e.target.value))} style={{padding: 0}} />
        </label>
        {auswahlR(r1, setR1, 'R1')}
        {auswahlR(r2, setR2, 'R2')}
        <label className={styles.feld}>
          <span className={styles.label}>Quelle</span>
          <span className={styles.eingabe}>
            <select value={quelleEin ? 'ein' : 'aus'} onChange={(e) => setQuelleEin(e.target.value === 'ein')}>
              <option value="ein">eingeschaltet</option>
              <option value="aus">ausgeschaltet (abgeklemmt)</option>
            </select>
          </span>
        </label>
      </div>

      <div style={{marginTop: '0.75rem'}}>
        <Knoepfe titel="Messgerät anschließen" wert={ort} setze={setMessort} optionen={Object.entries(orte).map(([k, o]) => [k, o.name])} />
        <Knoepfe titel="Drehschalter" wert={modus} setze={setModus} optionen={[['V', 'V⎓ Spannung'], ['A', 'A⎓ Strom'], ['Ω', 'Ω Widerstand']]} />
        <Knoepfe titel="Rote Messleitung steckt in" wert={buchse} setze={setBuchse} optionen={[['VΩ', 'VΩ-Buchse'], ['A', 'A-Buchse']]} />
      </div>

      <Schaltbild schaltung={schaltung} messort={ort} r1={r1} r2={r2} u={u} quelleEin={quelleEin} ergebnis={ergebnis} modus={modus} buchse={buchse} zeigeWerte={zeigeWerte} />

      <div className={styles.ergebnis} aria-live="polite">
        <p className={klasse}>{symbol} {ergebnis.hinweis}</p>
        <label className={styles.klein} style={{display: 'flex', gap: '0.4rem', alignItems: 'center', cursor: 'pointer'}}>
          <input type="checkbox" checked={zeigeWerte} onChange={(e) => setZeigeWerte(e.target.checked)} />
          tatsächliche Spannungen und Ströme an R1 und R2 einblenden (mit Messgerät)
        </label>
      </div>
    </div>
  );
}
