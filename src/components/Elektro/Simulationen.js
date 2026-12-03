import React, {useEffect, useMemo, useState} from 'react';
import {rlcReihe, drehstromLast, regelkreis, fehlerschutz, FEHLERFAELLE, STANDORTE, energiefluss, JAHRESZEITEN, stopSignal, selbsthaltungZyklus} from '@site/src/lib/sim-elektro.mjs';
import {Rahmen, Schieber, Knoepfe, Meldung, Diagramm, Legende, FARBEN, zahl, styles} from '../Simulation/Bausteine';
import {FARBE, Leiter} from './Bild';

/*
 * Simulationen der Elektrotechnik-Lektionen:
 *   <RlcSimulator />          Reihenschaltung R, L, C – Zeigerdiagramm, Liniendiagramm, Resonanz
 *   <DrehstromSimulator />    Schieflast und Neutralleiterunterbrechung
 *   <RegelkreisSimulator />   Sprungantwort mit P, PI, PID und Zweipunktregler
 *   <FehlerschutzSimulator /> Fehlerfälle im TN-S-System mit LS und RCD
 *   <EnergieflussSim />       PV, Speicher und Wallbox über einen Tag
 *   <SpsSelbsthaltung />      Selbsthaltung in KOP und ST, Drahtbruch
 */

function Pfeil({x1, y1, x2, y2, farbe, text, textDx = 6, textDy = 0, breite = 3}) {
  const winkel = Math.atan2(y2 - y1, x2 - x1);
  const laenge = Math.hypot(x2 - x1, y2 - y1);
  if (laenge < 2) return null;
  const s = Math.min(10, laenge / 2);
  const p1 = [x2 - s * Math.cos(winkel - 0.4), y2 - s * Math.sin(winkel - 0.4)];
  const p2 = [x2 - s * Math.cos(winkel + 0.4), y2 - s * Math.sin(winkel + 0.4)];
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2 - (s / 2) * Math.cos(winkel)} y2={y2 - (s / 2) * Math.sin(winkel)} stroke={farbe} strokeWidth={breite} />
      <polygon points={`${x2},${y2} ${p1.join(',')} ${p2.join(',')}`} fill={farbe} />
      {text && <text x={(x1 + x2) / 2 + textDx} y={(y1 + y2) / 2 + textDy} fontSize="12" fill={farbe} fontWeight="700">{text}</text>}
    </g>
  );
}

// ---------- RLC ----------

export function RlcSimulator() {
  const [r, setR] = useState(20);
  const [l, setL] = useState(500);
  const [c, setC] = useState(0);
  const [f, setF] = useState(50);
  const u = 230;
  const e = rlcReihe({r, l, c, f, u});

  // Zeigerdiagramm: Strom als Bezug waagerecht
  const groesste = Math.max(u, e.ur, e.ul, e.uc, 1);
  const k = 150 / groesste;
  const o = [40, 160];
  const pR = [o[0] + e.ur * k, o[1]];
  const pL = [pR[0], pR[1] - e.ul * k];
  const pC = [pL[0], pL[1] + e.uc * k];
  const hoch = Math.max(e.ul * k, e.ul * k - e.uc * k, 0);
  const tief = Math.max(e.uc * k - e.ul * k, 0);

  // Liniendiagramm über zwei Perioden, normiert auf die Amplitude
  const linien = useMemo(() => {
    const ui = [];
    const ii = [];
    for (let n = 0; n <= 200; n++) {
      const wt = (n / 200) * 4 * Math.PI;
      ui.push([(n / 200) * 720, Math.sin(wt)]);
      ii.push([(n / 200) * 720, Math.sin(wt - (e.phi * Math.PI) / 180)]);
    }
    return [{name: 'u', punkte: ui, farbe: FARBEN.blau}, {name: 'i', punkte: ii, farbe: FARBEN.rot}];
  }, [e.phi]);

  const vorNach = e.art === 'ohmsch' ? 'in Phase mit' : e.art === 'induktiv' ? `${zahl(Math.abs(e.phi), 0)}° hinter` : `${zahl(Math.abs(e.phi), 0)}° vor`;

  return (
    <Rahmen titel="R, L und C in Reihe">
      <div className={styles.raster}>
        <Schieber label="R" wert={r} setze={setR} min={1} max={300} anzeige={`${r} Ω`} />
        <Schieber label="L" wert={l} setze={setL} min={0} max={1000} schritt={10} anzeige={`${l} mH`} />
        <Schieber label="C" wert={c} setze={setC} min={0} max={200} schritt={1} anzeige={c === 0 ? 'kein C' : `${c} µF`} />
        <Schieber label="Frequenz" wert={f} setze={setF} min={10} max={200} anzeige={`${f} Hz`} />
      </div>
      <p className={styles.klein} style={{textAlign: 'center'}}>
        Beispiele:{' '}
        <button type="button" className="button button--link button--sm" onClick={() => { setR(20); setL(500); setC(0); setF(50); }}>Drossel aus der Lektion</button>{' '}
        <button type="button" className="button button--link button--sm" onClick={() => { setR(10); setL(100); setC(101); setF(50); }}>Resonanz bei 50 Hz</button>{' '}
        <button type="button" className="button button--link button--sm" onClick={() => { setR(100); setL(0); setC(10); setF(50); }}>RC-Glied</button>
      </p>

      <svg viewBox={`0 0 400 ${Math.round(40 + hoch + tief + 40)}`} className={styles.netz} style={{maxWidth: 480}} role="img" aria-label="Zeigerdiagramm der Spannungen">
        <g transform={`translate(0 ${hoch - 150 + 20})`}>
          <Pfeil x1={o[0]} y1={o[1]} x2={o[0] + 70} y2={o[1]} farbe={FARBEN.rot} text="I" textDy={16} breite={2} />
          <Pfeil x1={o[0]} y1={o[1]} x2={pR[0]} y2={pR[1]} farbe={FARBEN.gruen} text="UR" textDy={-6} textDx={-8} />
          <Pfeil x1={pR[0]} y1={pR[1]} x2={pL[0]} y2={pL[1]} farbe={FARBEN.orange} text="UL" />
          {/* UC etwas versetzt zeichnen, damit es nicht auf UL liegt */}
          <Pfeil x1={pL[0] + 16} y1={pL[1]} x2={pC[0] + 16} y2={pC[1]} farbe={FARBEN.lila} text="UC" textDx={6} />
          {e.uc > 0 && <line x1={pL[0]} y1={pL[1]} x2={pL[0] + 16} y2={pL[1]} stroke={FARBEN.lila} strokeDasharray="3 3" />}
          {e.uc > 0 && <line x1={pC[0]} y1={pC[1]} x2={pC[0] + 16} y2={pC[1]} stroke={FARBEN.lila} strokeDasharray="3 3" />}
          <Pfeil x1={o[0]} y1={o[1]} x2={pC[0]} y2={pC[1]} farbe={FARBEN.blau} text="U" textDx={-22} textDy={-4} breite={3.5} />
        </g>
      </svg>

      <Diagramm label="Spannung und Strom über der Zeit" linien={linien} xMax={720} yMin={-1.1} yMax={1.1} xText="ωt in Grad" yText="normiert" yFormat={(y) => zahl(y, 1)} hoehe={190} />
      <Legende eintraege={[[FARBEN.blau, 'Spannung u'], [FARBEN.rot, 'Strom i']]} />

      <div className={styles.ergebnis}>
        <div style={{overflowX: 'auto'}}>
          <table style={{fontSize: '0.88rem'}}>
            <tbody>
              <tr><th>XL = ωL</th><td>{zahl(e.xl, 1)} Ω</td><th>XC = 1/(ωC)</th><td>{c ? `${zahl(e.xc, 1)} Ω` : '–'}</td></tr>
              <tr><th>Z</th><td>{zahl(e.z, 1)} Ω</td><th>I = U/Z</th><td>{zahl(e.i, 2)} A</td></tr>
              <tr><th>UR</th><td>{zahl(e.ur, 0)} V</td><th>UL / UC</th><td>{zahl(e.ul, 0)} V / {zahl(e.uc, 0)} V</td></tr>
              <tr><th>φ</th><td>{zahl(e.phi, 1)}°</td><th>cos φ</th><td>{zahl(e.cosPhi, 3)}</td></tr>
              <tr><th>P</th><td>{zahl(e.p, 0)} W</td><th>Q</th><td>{zahl(e.q, 0)} var</td></tr>
            </tbody>
          </table>
        </div>
        <Meldung zustand={e.ul > 1.5 * u || e.uc > 1.5 * u ? 'warnung' : 'neutral'}>
          Die Schaltung wirkt <strong>{e.art}</strong>, der Strom liegt {vorNach} der Spannung.
          {e.f0 ? ` Resonanzfrequenz f₀ = ${zahl(e.f0, 1)} Hz.` : ''}
          {e.ul > 1.5 * u || e.uc > 1.5 * u ? ` Achtung: An L oder C liegen ${zahl(Math.max(e.ul, e.uc), 0)} V – weit mehr als die Netzspannung.` : ''}
        </Meldung>
      </div>
    </Rahmen>
  );
}

// ---------- Drehstrom ----------

const PHASEN_FARBE = [FARBE.L, FARBE.SCHWARZ, FARBE.L3];

export function DrehstromSimulator() {
  const [p, setP] = useState([2000, 300, 1000]);
  const [nIntakt, setNIntakt] = useState(true);
  const e = drehstromLast({leistungen: p, nIntakt});
  const setzeP = (k) => (v) => setP(p.map((x, i) => (i === k ? v : x)));

  // Darstellung: L1 oben (Drehung um 90°)
  const m = [200, 130];
  const s = 0.42;
  // um 90° gedreht, damit L1 oben liegt: (re, im) → (−im, re); y wächst im Bild nach unten
  const punkt = ([re, im]) => [m[0] - im * s, m[1] - re * s];
  const ecke = [0, -120, 120].map((w) => punkt([230 * Math.cos((w * Math.PI) / 180), 230 * Math.sin((w * Math.PI) / 180)]));
  const stern = punkt(e.sternpunkt);
  const zustand = (u) => (u > 253 ? 'gefahr' : u < 207 ? 'warnung' : 'ok');

  return (
    <Rahmen titel="Schieflast und N-Bruch">
      <div className={styles.raster}>
        {['L1', 'L2', 'L3'].map((n, k) => (
          <Schieber key={n} label={`Last an ${n}`} wert={p[k]} setze={setzeP(k)} min={0} max={3500} schritt={50} anzeige={`${p[k].toLocaleString('de-DE')} W`} />
        ))}
      </div>
      <Knoepfe titel="Neutralleiter" wert={nIntakt} setze={setNIntakt} optionen={[[true, 'verbunden'], [false, 'unterbrochen']]} />

      <svg viewBox="0 0 400 250" className={styles.netz} style={{maxWidth: 440}} role="img" aria-label="Zeigerbild der Strangspannungen">
        <polygon points={ecke.map((q) => q.join(',')).join(' ')} fill="none" stroke="var(--ifm-color-emphasis-400)" strokeDasharray="4 4" />
        {ecke.map((q, k) => (
          <g key={k}>
            <line x1={stern[0]} y1={stern[1]} x2={q[0]} y2={q[1]} stroke={zustand(e.spannungen[k]) === 'gefahr' ? FARBEN.rot : zustand(e.spannungen[k]) === 'warnung' ? FARBEN.orange : PHASEN_FARBE[k]} strokeWidth="4" />
            <circle cx={q[0]} cy={q[1]} r="5" fill={PHASEN_FARBE[k]} />
            <text x={q[0] + (k === 0 ? 10 : k === 1 ? 8 : -8)} y={q[1] + (k === 0 ? 4 : 18)} fontSize="13" fontWeight="700" textAnchor={k === 2 ? 'end' : 'start'} fill="currentColor">
              L{k + 1}: {zahl(e.spannungen[k], 0)} V
            </text>
          </g>
        ))}
        <circle cx={m[0]} cy={m[1]} r="4" fill="var(--ifm-color-emphasis-500)" />
        <circle cx={stern[0]} cy={stern[1]} r="7" fill={nIntakt ? FARBE.N : FARBEN.rot} />
        <text x={stern[0] + 10} y={stern[1] - 8} fontSize="11" fill="currentColor">{nIntakt ? 'N' : `Sternpunkt (${zahl(e.verschiebung, 0)} V verschoben)`}</text>
      </svg>

      <div style={{overflowX: 'auto'}}>
        <table style={{fontSize: '0.88rem', margin: '0 auto'}}>
          <thead><tr><th /><th>L1</th><th>L2</th><th>L3</th></tr></thead>
          <tbody>
            <tr><th>Spannung</th>{e.spannungen.map((u, k) => <td key={k} className={styles[{ok: 'ok', warnung: 'warnung', gefahr: 'nichtOk'}[zustand(u)]]}>{zahl(u, 0)} V</td>)}</tr>
            <tr><th>Strom</th>{e.stroeme.map((i, k) => <td key={k}>{zahl(i, 1)} A</td>)}</tr>
            <tr><th>Leistung</th>{e.leistungen.map((w, k) => <td key={k}>{Math.round(w).toLocaleString('de-DE')} W {p[k] > 0 && Math.abs(w / p[k] - 1) > 0.1 ? `(${zahl((w / p[k]) * 100, 0)} %)` : ''}</td>)}</tr>
          </tbody>
        </table>
      </div>
      <div className={styles.ergebnis}>
        {nIntakt ? (
          <Meldung zustand="neutral">Jeder Strang bekommt 230 V. Der Neutralleiter führt die geometrische Summe der Ströme zurück: <strong>{zahl(e.iN, 1)} A</strong>{e.iN < 0.05 ? ' – bei gleicher Last ist er stromlos.' : '.'}</Meldung>
        ) : e.spannungen.some((u) => u > 253) ? (
          <Meldung zustand="gefahr">Ohne Neutralleiter verschiebt sich der Sternpunkt zur stärksten Last. Der Strang mit der kleinsten Last bekommt bis zu {zahl(Math.max(...e.spannungen), 0)} V – dort brennen Geräte durch, anderswo wird das Licht dunkel.</Meldung>
        ) : (
          <Meldung zustand={e.spannungen.some((u) => u < 207) ? 'warnung' : 'ok'}>Bei (fast) gleicher Last bleibt der Sternpunkt in der Mitte – darum fällt ein N-Bruch nicht immer sofort auf. Ändere eine Last und beobachte die Spannungen.</Meldung>
        )}
      </div>
    </Rahmen>
  );
}

// ---------- Regelkreis ----------

export function RegelkreisSimulator() {
  const [art, setArt] = useState('PI');
  const [kp, setKp] = useState(2);
  const [tn, setTn] = useState(10);
  const [tv, setTv] = useState(2);
  const [hysterese, setHysterese] = useState(0.1);
  const [t1, setT1] = useState(10);
  const [t2, setT2] = useState(3);
  const [tt, setTt] = useState(1);
  const dauer = 120;

  const r = useMemo(
    () => regelkreis({strecke: {ks: 1, t1, t2, tt}, regler: {art, kp, tn, tv, hysterese}, dauer}),
    [art, kp, tn, tv, hysterese, t1, t2, tt],
  );
  const yMax = Math.max(2.1, Math.min(4, Math.max(...r.x) * 1.1));
  const kw = r.kennwerte;

  return (
    <Rahmen titel="Regelkreis einstellen">
      <Knoepfe titel="Regler" wert={art} setze={setArt} optionen={[['P', 'P'], ['PI', 'PI'], ['PID', 'PID'], ['Zweipunkt', 'Zweipunkt']]} />
      <div className={styles.raster}>
        {art === 'Zweipunkt' ? (
          <Schieber label="Hysterese" wert={hysterese} setze={setHysterese} min={0.02} max={0.4} schritt={0.02} anzeige={zahl(hysterese, 2)} />
        ) : (
          <>
            <Schieber label="Kp" wert={kp} setze={setKp} min={0.2} max={20} schritt={0.2} anzeige={zahl(kp, 1)} />
            {art !== 'P' && <Schieber label="Tn (Nachstellzeit)" wert={tn} setze={setTn} min={1} max={60} anzeige={`${tn} s`} />}
            {art === 'PID' && <Schieber label="Tv (Vorhaltezeit)" wert={tv} setze={setTv} min={0} max={10} schritt={0.5} anzeige={`${zahl(tv, 1)} s`} />}
          </>
        )}
      </div>
      <details style={{margin: '0.5rem 0'}}>
        <summary className={styles.klein}>Strecke ändern (PT2 mit Totzeit)</summary>
        <div className={styles.raster} style={{marginTop: '0.5rem'}}>
          <Schieber label="T1" wert={t1} setze={setT1} min={1} max={30} anzeige={`${t1} s`} />
          <Schieber label="T2" wert={t2} setze={setT2} min={0} max={15} anzeige={`${t2} s`} />
          <Schieber label="Totzeit Tt" wert={tt} setze={setTt} min={0} max={10} schritt={0.5} anzeige={`${zahl(tt, 1)} s`} />
        </div>
      </details>

      <Diagramm
        label="Sprungantwort des Regelkreises"
        linien={[
          {name: 'w', punkte: [[0, 1], [dauer, 1]], farbe: FARBEN.grau, gestrichelt: true, breite: 1.5},
          {name: 'y', punkte: r.t.map((t, i) => [t, r.y[i]]), farbe: FARBEN.orange, breite: 1.5},
          {name: 'x', punkte: r.t.map((t, i) => [t, r.x[i]]), farbe: FARBEN.blau},
        ]}
        xMax={dauer}
        yMax={yMax}
        xText="Zeit in s"
        xMarken={[{x: dauer / 2, text: 'Störung'}]}
        hoehe={230}
      />
      <Legende eintraege={[[FARBEN.blau, 'Regelgröße x'], [FARBEN.grau, 'Sollwert w', true], [FARBEN.orange, 'Stellgröße y']]} />

      <div className={styles.ergebnis}>
        <p className={styles.klein}>
          Überschwingen: <strong>{zahl(kw.ueberschwingen, 0)} %</strong> · bleibende Abweichung: <strong>{zahl(kw.bleibend * 100, 0)} %</strong> ·
          Ausregelzeit (±5 %): <strong>{kw.schwingt ? '–' : `${zahl(kw.ausregelzeit, 0)} s`}</strong>
        </p>
        {art === 'Zweipunkt' ? (
          <Meldung zustand="neutral">Der Zweipunktregler kennt nur Ein und Aus – die Regelgröße pendelt um den Sollwert. Kleinere Hysterese: genauer, aber häufigeres Schalten.</Meldung>
        ) : kw.schwingt ? (
          <Meldung zustand="gefahr">Der Kreis schwingt dauerhaft – Kp zu groß oder Tn zu klein für diese Strecke. Je größer die Totzeit, desto vorsichtiger muss man einstellen.</Meldung>
        ) : art === 'P' && kw.bleibend > 0.02 ? (
          <Meldung zustand="warnung">Der P-Regler lässt {zahl(kw.bleibend * 100, 0)} % bleibende Abweichung: Er stellt nur, solange eine Abweichung da ist. Höheres Kp verkleinert sie – bis der Kreis schwingt. Ein I-Anteil beseitigt sie.</Meldung>
        ) : kw.ueberschwingen > 20 ? (
          <Meldung zustand="warnung">Schnell, aber {zahl(kw.ueberschwingen, 0)} % Überschwingen. Für Heizung oder Druck oft zu viel – Kp verkleinern oder Tn vergrößern.</Meldung>
        ) : (
          <Meldung>Stabil{kw.bleibend < 0.02 ? ' und ohne bleibende Abweichung' : ''}. Nach der Störung zur Halbzeit regelt der {art}-Regler wieder auf den Sollwert{art === 'P' ? ' – mit Abweichung' : ''}.</Meldung>
        )}
      </div>
    </Rahmen>
  );
}

// ---------- Fehlerschutz ----------

const LS_TYPEN = [['B16', {char: 'B', in: 16}], ['C16', {char: 'C', in: 16}], ['B10', {char: 'B', in: 10}], ['B32', {char: 'B', in: 32}]];
const R_ISO = [1000, 2000, 5000, 10000, 20000, 50000, 100000, 1000000];

function Mensch({x, y, haende}) {
  // Strichmännchen, Füße bei y, Hände an den angegebenen Punkten
  const kopf = [x, y - 72];
  const schulter = [x, y - 58];
  const huefte = [x, y - 28];
  return (
    <g stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round">
      <circle cx={kopf[0]} cy={kopf[1]} r="9" />
      <line x1={schulter[0]} y1={kopf[1] + 9} x2={huefte[0]} y2={huefte[1]} />
      <line x1={huefte[0]} y1={huefte[1]} x2={x - 10} y2={y} />
      <line x1={huefte[0]} y1={huefte[1]} x2={x + 10} y2={y} />
      {haende.map(([hx, hy], i) => <polyline key={i} points={`${schulter[0]},${schulter[1]} ${(schulter[0] + hx) / 2},${(schulter[1] + hy) / 2 + 6} ${hx},${hy}`} />)}
    </g>
  );
}

export function FehlerschutzSimulator() {
  const [fehler, setFehler] = useState('koerperschluss');
  const [zs, setZs] = useState(0.8);
  const [lsName, setLsName] = useState('B16');
  const [rcd, setRcd] = useState(30);
  const [standort, setStandort] = useState('beton');
  const [isoIndex, setIsoIndex] = useState(3);
  const ls = Object.fromEntries(LS_TYPEN)[lsName];
  const r = fehlerschutz({fehler, zs, ls, rcd, standort, rIso: R_ISO[isoIndex]});

  const lsAus = r.lsAus === 'sofort';
  const rcdAus = r.rcdAus === 'ja';
  const aus = lsAus || rcdAus;
  const mensch = ['peOffen', 'beruehrungL', 'beruehrungLN'].includes(fehler);
  const yL = 50;
  const yN = 80;
  const yPE = 110;
  const boden = 222;
  const pfad = FARBEN.rot;

  let haende = [];
  if (fehler === 'peOffen') haende = [[300, 125]];
  if (fehler === 'beruehrungL') haende = [[236, yL]];
  if (fehler === 'beruehrungLN') haende = [[236, yL], [262, yN]];

  return (
    <Rahmen titel="Fehlerfälle und Schutzorgane">
      <Knoepfe titel="Fehler" wert={fehler} setze={setFehler} optionen={Object.entries(FEHLERFAELLE)} />
      <div className={styles.raster}>
        <Schieber label="Schleifenimpedanz Zs" wert={zs} setze={setZs} min={0.2} max={6} schritt={0.1} anzeige={`${zahl(zs, 1)} Ω`} />
        {fehler === 'isolation' && (
          <Schieber label="Isolationswiderstand" wert={isoIndex} setze={setIsoIndex} min={0} max={R_ISO.length - 1} anzeige={R_ISO[isoIndex] >= 1e6 ? '1 MΩ' : `${R_ISO[isoIndex] / 1000} kΩ`} />
        )}
      </div>
      <Knoepfe titel="Leitungsschutzschalter" wert={lsName} setze={setLsName} optionen={LS_TYPEN.map(([n]) => [n, n])} />
      <Knoepfe titel="RCD" wert={rcd} setze={setRcd} optionen={[[0, 'keiner'], [30, '30 mA'], [300, '300 mA']]} />
      {mensch && <Knoepfe titel="Standort des Menschen" wert={standort} setze={setStandort} optionen={Object.entries(STANDORTE).map(([k, s]) => [k, s.name])} />}

      <svg viewBox="0 0 400 235" className={styles.netz} style={{maxWidth: 480}} role="img" aria-label={`Stromkreis: ${FEHLERFAELLE[fehler]}`}>
        {/* Fehlerstrompfad */}
        {fehler === 'koerperschluss' && <polyline points={`20,${yL} 320,${yL} 330,${yPE - 25} 300,${yPE} 20,${yPE}`} fill="none" stroke={pfad} strokeWidth="11" strokeOpacity="0.3" strokeLinejoin="round" />}
        {fehler === 'isolation' && <polyline points={`20,${yL} 345,${yL} 345,${yPE} 20,${yPE}`} fill="none" stroke={pfad} strokeWidth="11" strokeOpacity="0.2" strokeLinejoin="round" />}
        {fehler === 'peOffen' && <polyline points={`20,${yL} 320,${yL} 330,${yPE - 25} 300,125 270,${boden - 50} 270,${boden}`} fill="none" stroke={pfad} strokeWidth="11" strokeOpacity="0.3" strokeLinejoin="round" />}
        {fehler === 'beruehrungL' && <polyline points={`20,${yL} 236,${yL} 250,${boden - 50} 250,${boden}`} fill="none" stroke={pfad} strokeWidth="11" strokeOpacity="0.3" strokeLinejoin="round" />}
        {fehler === 'beruehrungLN' && <polyline points={`20,${yL} 236,${yL} 250,${boden - 58} 262,${yN} 20,${yN}`} fill="none" stroke={pfad} strokeWidth="11" strokeOpacity="0.3" strokeLinejoin="round" />}

        <text x="4" y="20" fontSize="11" fill="currentColor">Netz (TN-S)</text>
        <Leiter punkte={[[20, yL], [320, yL]]} art="L" />
        <Leiter punkte={[[20, yN], [300, yN]]} art="N" />
        <Leiter punkte={fehler === 'peOffen' ? [[20, yPE], [235, yPE]] : [[20, yPE], [300, yPE]]} art="PE" />
        {fehler === 'peOffen' && (
          <g>
            <Leiter punkte={[[260, yPE], [300, yPE]]} art="PE" />
            <text x="247" y={yPE + 5} fontSize="16" textAnchor="middle" fill={FARBEN.rot} fontWeight="700">✕</text>
          </g>
        )}
        <text x="24" y={yL - 5} fontSize="10" fill="currentColor">L</text>
        <text x="24" y={yN - 5} fontSize="10" fill="currentColor">N</text>
        <text x="24" y={yPE - 5} fontSize="10" fill="currentColor">PE</text>

        {/* LS */}
        <rect x="70" y={yL - 13} width="36" height="26" rx="4" fill={lsAus ? FARBEN.rot : 'var(--ifm-background-color)'} stroke="currentColor" strokeWidth="1.5" />
        <text x="88" y={yL + 4} fontSize="10" textAnchor="middle" fill={lsAus ? '#fff' : 'currentColor'} fontWeight="700">{lsName}</text>
        <text x="88" y={yL - 17} fontSize="10" textAnchor="middle" fill={lsAus ? FARBEN.rot : 'currentColor'}>{lsAus ? 'ausgelöst' : 'LS'}</text>
        {/* RCD */}
        {rcd > 0 && (
          <g>
            <rect x="130" y={yL - 15} width="40" height={yN - yL + 30} rx="4" fill={rcdAus ? FARBEN.rot : 'var(--ifm-background-color)'} fillOpacity={rcdAus ? 1 : 0.7} stroke="currentColor" strokeWidth="1.5" />
            <text x="150" y={(yL + yN) / 2 + 4} fontSize="10" textAnchor="middle" fill={rcdAus ? '#fff' : 'currentColor'} fontWeight="700">{rcd} mA</text>
            <text x="150" y={yL - 19} fontSize="10" textAnchor="middle" fill={rcdAus ? FARBEN.rot : r.rcdAus === 'moeglich' ? FARBEN.orange : 'currentColor'}>
              {rcdAus ? 'ausgelöst' : r.rcdAus === 'moeglich' ? 'evtl. Auslösung' : 'RCD'}
            </text>
          </g>
        )}

        {/* Gerät */}
        <rect x="300" y="30" width="80" height="100" rx="6" fill="var(--ifm-color-emphasis-300)" stroke={r.ub > 50 && !aus ? FARBEN.rot : 'currentColor'} strokeWidth={r.ub > 50 && !aus ? 3 : 1.5} />
        <text x="340" y="146" fontSize="10" textAnchor="middle" fill="currentColor">Gerät, Schutzklasse I</text>
        <rect x="350" y="45" width="16" height="45" rx="2" fill="var(--ifm-background-color)" stroke="currentColor" />
        <Leiter punkte={[[320, yL], [358, yL], [358, 45]]} art="L" breite={2} />
        <Leiter punkte={[[300, yN], [358, yN], [358, 90]]} art="N" breite={2} />
        {(fehler === 'koerperschluss' || fehler === 'peOffen') && <polyline points={`320,${yL} 326,${yL + 10} 318,${yL + 18} 330,${yPE - 25}`} fill="none" stroke={FARBEN.rot} strokeWidth="3" />}
        {fehler === 'isolation' && (
          <g>
            <rect x="339" y={yL + 18} width="12" height="26" fill="var(--ifm-background-color)" stroke={FARBEN.rot} strokeWidth="2" />
            <line x1="345" y1={yL} x2="345" y2={yL + 18} stroke={FARBEN.rot} strokeWidth="2" />
            <line x1="345" y1={yL + 44} x2="345" y2={yPE} stroke={FARBEN.rot} strokeWidth="2" />
            <text x="337" y={yL + 34} fontSize="9" textAnchor="end" fill={FARBEN.rot}>RISO</text>
          </g>
        )}
        {r.ub > 0.5 && <text x="340" y="22" fontSize="11" textAnchor="middle" fill={r.ub > 50 ? FARBEN.rot : 'currentColor'} fontWeight="700">Gehäuse {zahl(r.ub, 0)} V</text>}

        {/* Mensch und Boden */}
        {mensch && (
          <g>
            <line x1="200" y1={boden} x2="320" y2={boden} stroke="currentColor" strokeWidth="2" />
            {[0, 1, 2, 3, 4, 5].map((i) => <line key={i} x1={205 + i * 20} y1={boden} x2={195 + i * 20} y2={boden + 10} stroke="currentColor" />)}
            <Mensch x={fehler === 'beruehrungL' || fehler === 'beruehrungLN' ? 250 : 270} y={boden} haende={haende} />
          </g>
        )}
      </svg>

      <div className={styles.ergebnis} aria-live="polite">
        <Meldung zustand={r.zustand}>{r.text}</Meldung>
        {fehler !== 'keiner' && (
          <p className={styles.klein}>
            Fehlerstrom {r.fehlerstrom >= 1 ? `${zahl(r.fehlerstrom, 1)} A` : `${zahl(r.fehlerstrom * 1000, 1)} mA`} · Differenzstrom für den RCD{' '}
            {r.differenz >= 1 ? `${zahl(r.differenz, 1)} A` : `${zahl(r.differenz * 1000, 1)} mA`} · LS löst unverzögert ab {r.ia} A aus
            {r.koerperstrom > 0 ? <> · Körperstrom <strong>{zahl(r.koerperstrom * 1000, 0)} mA</strong>: {r.wirkung.text}</> : null}
          </p>
        )}
      </div>
    </Rahmen>
  );
}

// ---------- Energiefluss: PV, Speicher, Wallbox ----------

export function EnergieflussSim() {
  const [kwp, setKwp] = useState(10);
  const [jahreszeit, setJahreszeit] = useState('sommer');
  const [wetter, setWetter] = useState(1);
  const [speicher, setSpeicher] = useState(0);
  const [auto, setAuto] = useState(15);
  const [laden, setLaden] = useState('sofort');
  const r = energiefluss({kwp, jahreszeit, wetter, speicher, auto, laden});
  const s = r.summe;
  const v = r.verlauf;
  const yMax = Math.max(4, ...v.map((p) => Math.max(p.pv, p.haus + p.auto))) * 1.05;
  const kwh = (x) => `${zahl(x, 1)} kWh`;

  return (
    <Rahmen titel="Energiefluss im Haus über einen Tag" symbol="☀️">
      <Knoepfe titel="Jahreszeit" wert={jahreszeit} setze={setJahreszeit} optionen={Object.entries(JAHRESZEITEN).map(([k, j]) => [k, j.name])} />
      <Knoepfe titel="Wetter" wert={wetter} setze={setWetter} optionen={[[1, 'sonnig'], [0.55, 'wechselhaft'], [0.25, 'bedeckt']]} />
      <div className={styles.raster}>
        <Schieber label="PV-Anlage" wert={kwp} setze={setKwp} min={0} max={20} schritt={0.5} anzeige={`${zahl(kwp, 1)} kWp`} />
        <Schieber label="Batteriespeicher" wert={speicher} setze={setSpeicher} min={0} max={20} anzeige={speicher ? `${speicher} kWh` : 'keiner'} />
        <Schieber label="E-Auto laden" wert={auto} setze={setAuto} min={0} max={40} anzeige={auto ? `${auto} kWh` : 'nicht'} />
      </div>
      {auto > 0 && <Knoepfe titel="Laden" wert={laden} setze={setLaden} optionen={[['sofort', 'sofort ab 18 Uhr (11 kW)'], ['pv', 'mit PV-Überschuss']]} />}

      <Diagramm
        label="Leistungen über den Tag"
        linien={[
          {name: 'pv', punkte: v.map((p) => [p.t, p.pv]), farbe: FARBEN.orange},
          {name: 'last', punkte: v.map((p) => [p.t, p.haus + p.auto]), farbe: FARBEN.blau},
          {name: 'bezug', punkte: v.map((p) => [p.t, p.bezug]), farbe: FARBEN.rot, breite: 1.5, gestrichelt: true},
        ]}
        xMax={24}
        yMax={yMax}
        xText="Uhrzeit"
        yText="kW"
        xFormat={(x) => `${zahl(x, 0)} h`}
        hoehe={210}
      />
      <Legende eintraege={[[FARBEN.orange, 'PV-Erzeugung'], [FARBEN.blau, 'Verbrauch mit Auto'], [FARBEN.rot, 'Netzbezug', true]]} />
      {speicher > 0 && (
        <>
          <Diagramm label="Ladezustand des Speichers" linien={[{name: 'soc', punkte: v.map((p) => [p.t, p.soc * 100]), farbe: FARBEN.gruen}]} xMax={24} yMax={100} xText="Uhrzeit" yText="Speicher %" xFormat={(x) => `${zahl(x, 0)} h`} yFormat={(y) => zahl(y, 0)} hoehe={140} />
        </>
      )}

      <div className={styles.ergebnis}>
        <div style={{overflowX: 'auto'}}>
          <table style={{fontSize: '0.88rem'}}>
            <tbody>
              <tr><th>PV-Ertrag</th><td>{kwh(s.pv)}</td><th>Verbrauch</th><td>{kwh(s.verbrauch)}</td></tr>
              <tr><th>Eingespeist</th><td>{kwh(s.einspeisung)}</td><th>Netzbezug</th><td>{kwh(s.bezug)}</td></tr>
              <tr><th>Eigenverbrauchsquote</th><td><strong>{zahl(r.eigenverbrauchsquote * 100, 0)} %</strong></td><th>Autarkiegrad</th><td><strong>{zahl(r.autarkie * 100, 0)} %</strong></td></tr>
              <tr><th>Stromkosten heute</th><td>{zahl(r.kosten, 2)} €</td><th>ohne PV</th><td>{zahl(r.kostenOhnePv, 2)} €</td></tr>
            </tbody>
          </table>
        </div>
        <p className={styles.klein}>
          Eigenverbrauchsquote = Anteil des PV-Stroms, der im Haus bleibt. Autarkiegrad = Anteil des Verbrauchs, der nicht aus dem Netz kommt.
          Angenommen: 35 ct/kWh Bezug, 8 ct/kWh Vergütung, Speicher mit 4 kW und 95 % Wirkungsgrad je Richtung.
        </p>
        {kwp === 0 ? (
          <Meldung zustand="neutral">Ohne PV kommt alles aus dem Netz.</Meldung>
        ) : r.eigenverbrauchsquote < 0.3 && auto > 0 && laden === 'sofort' ? (
          <Meldung zustand="warnung">Mittags wird viel eingespeist, abends lädt das Auto aus dem Netz. Stell auf „mit PV-Überschuss“ um und vergleiche Netzbezug und Kosten.</Meldung>
        ) : r.eigenverbrauchsquote < 0.35 ? (
          <Meldung zustand="neutral">Ein Großteil des PV-Stroms geht ins Netz – für wenige Cent. Speicher oder verschiebbare Verbraucher (Auto, Wärmepumpe, Waschmaschine) heben den Eigenverbrauch.</Meldung>
        ) : (
          <Meldung>Viel Eigenverbrauch: {zahl(r.eigenverbrauchsquote * 100, 0)} % des PV-Stroms werden im Haus genutzt. Probier den Winter – dann sieht es ganz anders aus.</Meldung>
        )}
      </div>
    </Rahmen>
  );
}

// ---------- SPS: Selbsthaltung ----------

function Kontakt({x, y, name, oeffner, leitet, beschriftung}) {
  const farbe = leitet ? FARBEN.gruen : 'currentColor';
  return (
    <g>
      <line x1={x} y1={y - 14} x2={x} y2={y + 14} stroke={farbe} strokeWidth="2.5" />
      <line x1={x + 22} y1={y - 14} x2={x + 22} y2={y + 14} stroke={farbe} strokeWidth="2.5" />
      {oeffner && <line x1={x - 2} y1={y + 12} x2={x + 24} y2={y - 12} stroke={farbe} strokeWidth="2" />}
      <text x={x + 11} y={y - 20} fontSize="11" textAnchor="middle" fill="currentColor" fontWeight="700">{name}</text>
      {beschriftung && <text x={x + 11} y={y + 28} fontSize="9" textAnchor="middle" fill="currentColor">{beschriftung}</text>}
    </g>
  );
}

export function SpsSelbsthaltung() {
  const [k1, setK1] = useState(false);
  const [startGedrueckt, setStart] = useState(false);
  const [stopGedrueckt, setStop] = useState(false);
  const [f1, setF1] = useState(false);
  const [drahtbruch, setDrahtbruch] = useState(false);
  const [stopAlsOeffner, setStopAlsOeffner] = useState(true);

  const s0Signal = stopSignal({gedrueckt: stopGedrueckt, drahtbruch, stopAlsOeffner});
  // Die SPS rechnet zyklisch; hier genügt es, den Zyklus nach jeder Änderung zweimal auszuführen.
  const zyklus = (zustand) => selbsthaltungZyklus({k1: zustand, s1: startGedrueckt, s0Signal, f1Ausgeloest: f1, stopAlsOeffner});
  const neu = zyklus(zyklus(k1));
  useEffect(() => {
    if (neu !== k1) setK1(neu);
  }, [neu, k1]);

  const stopFrei = stopAlsOeffner ? s0Signal : !s0Signal;
  const y = 70;
  const strom1 = startGedrueckt || k1;
  const halteweg = k1;

  return (
    <Rahmen titel="SPS: Selbsthaltung" symbol="🔌">
      <div style={{display: 'flex', gap: '0.4rem', flexWrap: 'wrap', justifyContent: 'center', marginBottom: '0.5rem'}}>
        <button type="button" className="button button--success button--sm" onPointerDown={() => setStart(true)} onPointerUp={() => setStart(false)} onPointerLeave={() => setStart(false)} onKeyDown={(e) => e.key === ' ' && setStart(true)} onKeyUp={() => setStart(false)}>
          S1 Start (gedrückt halten)
        </button>
        <button type="button" className="button button--danger button--sm" onPointerDown={() => setStop(true)} onPointerUp={() => setStop(false)} onPointerLeave={() => setStop(false)} onKeyDown={(e) => e.key === ' ' && setStop(true)} onKeyUp={() => setStop(false)}>
          S0 Stop (gedrückt halten)
        </button>
      </div>
      <div style={{display: 'flex', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center'}} className={styles.klein}>
        <label><input type="checkbox" checked={f1} onChange={(e) => setF1(e.target.checked)} /> Motorschutz F1 ausgelöst</label>
        <label><input type="checkbox" checked={drahtbruch} onChange={(e) => setDrahtbruch(e.target.checked)} /> Drahtbruch an S0</label>
      </div>
      <Knoepfe titel="Stop-Taster verdrahtet als" wert={stopAlsOeffner} setze={setStopAlsOeffner} optionen={[[true, 'Öffner (richtig)'], [false, 'Schließer']]} />

      <svg viewBox="0 0 400 150" className={styles.netz} style={{maxWidth: 500}} role="img" aria-label={`Kontaktplan der Selbsthaltung, K1 ist ${k1 ? 'an' : 'aus'}`}>
        {/* Stromschienen */}
        <line x1="15" y1="20" x2="15" y2="135" stroke="currentColor" strokeWidth="3" />
        <line x1="385" y1="20" x2="385" y2="135" stroke="currentColor" strokeWidth="3" />
        {/* Netzwerk: S1 parallel K1, dann S0, F1, Spule K1 */}
        <line x1="15" y1={y} x2="60" y2={y} stroke={FARBEN.gruen} strokeWidth="2.5" />
        <Kontakt x={60} y={y} name="S1" leitet={startGedrueckt} beschriftung="E0.1 Start" />
        <line x1="40" y1={y} x2="40" y2={y + 45} stroke={FARBEN.gruen} strokeWidth="2.5" />
        <line x1="40" y1={y + 45} x2="60" y2={y + 45} stroke={FARBEN.gruen} strokeWidth="2.5" />
        <Kontakt x={60} y={y + 45} name="K1" leitet={halteweg} beschriftung="Selbsthaltung" />
        <line x1="82" y1={y + 45} x2="110" y2={y + 45} stroke={halteweg ? FARBEN.gruen : 'currentColor'} strokeWidth="2.5" />
        <line x1="110" y1={y + 45} x2="110" y2={y} stroke={halteweg ? FARBEN.gruen : 'currentColor'} strokeWidth="2.5" />
        <line x1="82" y1={y} x2="140" y2={y} stroke={strom1 ? FARBEN.gruen : 'currentColor'} strokeWidth="2.5" />
        <Kontakt x={140} y={y} name="S0" oeffner={!stopAlsOeffner ? true : false} leitet={strom1 && stopFrei} beschriftung="E0.0 Stop" />
        <line x1="162" y1={y} x2="210" y2={y} stroke={strom1 && stopFrei ? FARBEN.gruen : 'currentColor'} strokeWidth="2.5" />
        <Kontakt x={210} y={y} name="F1" oeffner leitet={strom1 && stopFrei && !f1} beschriftung="E0.2 Motorschutz" />
        <line x1="232" y1={y} x2="300" y2={y} stroke={k1 ? FARBEN.gruen : 'currentColor'} strokeWidth="2.5" />
        <circle cx="315" cy={y} r="15" fill={k1 ? FARBEN.gruen : 'none'} stroke="currentColor" strokeWidth="2.5" />
        <text x="315" y={y + 4} fontSize="11" textAnchor="middle" fill={k1 ? '#fff' : 'currentColor'} fontWeight="700">K1</text>
        <text x="315" y={y - 22} fontSize="10" textAnchor="middle" fill="currentColor">A0.0 Motor</text>
        <line x1="330" y1={y} x2="385" y2={y} stroke="currentColor" strokeWidth="2.5" />
        {drahtbruch && <text x="151" y={y - 32} fontSize="14" textAnchor="middle" fill={FARBEN.rot} fontWeight="700">✕ Draht</text>}
      </svg>

      <pre style={{fontSize: '0.8rem'}}>
        {stopAlsOeffner
          ? '(* Structured Text, IEC 61131-3 *)\n%Q0.0 := (%I0.1 OR %Q0.0) AND %I0.0 AND NOT %I0.2;'
          : '(* Stop als Schließer – Signal 1 heißt "Stop gedrückt" *)\n%Q0.0 := (%I0.1 OR %Q0.0) AND NOT %I0.0 AND NOT %I0.2;'}
      </pre>

      <div className={styles.ergebnis}>
        <p>
          Eingang E0.0 (Stop): <strong>{s0Signal ? '1' : '0'}</strong> · Motor K1: <strong className={k1 ? styles.ok : undefined}>{k1 ? 'läuft' : 'steht'}</strong>
        </p>
        {drahtbruch && !stopAlsOeffner && k1 ? (
          <Meldung zustand="gefahr">Drahtbruch, und der Motor läuft weiter: Mit einem Schließer als Stop-Taster kann man ihn jetzt nicht mehr ausschalten. Deshalb werden Stop-Taster immer als Öffner angeschlossen.</Meldung>
        ) : drahtbruch && stopAlsOeffner ? (
          <Meldung>Drahtbruch: Am Eingang fehlt das Signal – für die SPS sieht das aus wie „Stop gedrückt“. Der Motor bleibt sicher aus. Das ist Drahtbruchsicherheit.</Meldung>
        ) : f1 ? (
          <Meldung zustand="warnung">Der Motorschutz hat ausgelöst – der Motor lässt sich nicht starten, bis F1 zurückgesetzt ist.</Meldung>
        ) : (
          <Meldung zustand="neutral">Drück kurz Start: K1 zieht an und hält sich über den eigenen Kontakt, auch wenn du loslässt. Stop unterbricht den Pfad. Probier dann den Drahtbruch – einmal mit Öffner, einmal mit Schließer.</Meldung>
        )}
        <p className={styles.klein}>NOT-HALT ist mehr als ein Stop-Taster: Er gehört in eine Sicherheitsschaltung (Sicherheitsrelais oder Sicherheits-SPS) und wirkt unabhängig vom Standardprogramm.</p>
      </div>
    </Rahmen>
  );
}
