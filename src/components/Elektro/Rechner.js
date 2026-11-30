import React, {useState} from 'react';
import {
  spannungsfall, querschnittFuerSpannungsfall, strombelastbarkeit, ueberlastschutz, leiterauswahl,
  abschaltbedingung, maxLaengeAbschaltung, kompensation, bewerteSteckdose, QUERSCHNITTE, LS_NENNSTROEME, VERLEGEARTEN,
} from '@site/src/lib/elektro.mjs';
import styles from './styles.module.css';

/*
 * Interaktive Rechner für die Elektrotechnik-Lektionen. Die Rechenlogik liegt getestet in src/lib/elektro.mjs.
 * Verwendung in MDX:  import {SpannungsfallRechner} from '@site/src/components/Elektro/Rechner';
 */

const zahl = (text) => Number(String(text).trim().replace(',', '.'));
const fmt = (wert, stellen = 2) => wert.toLocaleString('de-DE', {maximumFractionDigits: stellen, minimumFractionDigits: 0});

function Feld({label, wert, setzen, einheit, hinweis}) {
  return (
    <label className={styles.feld}>
      <span className={styles.label}>{label}</span>
      <span className={styles.eingabe}>
        <input type="text" inputMode="decimal" value={wert} onChange={(e) => setzen(e.target.value)} />
        {einheit && <span className={styles.einheit}>{einheit}</span>}
      </span>
      {hinweis && <span className={styles.hinweis}>{hinweis}</span>}
    </label>
  );
}

function Auswahl({label, wert, setzen, optionen}) {
  return (
    <label className={styles.feld}>
      <span className={styles.label}>{label}</span>
      <select value={wert} onChange={(e) => setzen(e.target.value)}>
        {optionen.map(([schluessel, text]) => (
          <option key={schluessel} value={schluessel}>{text}</option>
        ))}
      </select>
    </label>
  );
}

function Rahmen({titel, children, ergebnis}) {
  let inhalt;
  try {
    inhalt = ergebnis();
  } catch (fehler) {
    inhalt = <p className={styles.fehler}>{fehler.message}</p>;
  }
  return (
    <div className={styles.rechner}>
      <div className={styles.titel}>🧮 {titel}</div>
      <div className={styles.raster}>{children}</div>
      <div className={styles.ergebnis} aria-live="polite">{inhalt}</div>
    </div>
  );
}

function Ampel({ok, children}) {
  return <p className={ok ? styles.ok : styles.nichtOk}>{ok ? '✅' : '❌'} {children}</p>;
}

const QUERSCHNITT_OPTIONEN = QUERSCHNITTE.map((q) => [String(q), `${fmt(q, 1)} mm²`]);
const LEITER_OPTIONEN = [['Cu', 'Kupfer (κ = 56)'], ['Al', 'Aluminium (κ = 35)']];

export function SpannungsfallRechner() {
  const [system, setSystem] = useState('1~');
  const [spannung, setSpannung] = useState('230');
  const [laenge, setLaenge] = useState('25');
  const [strom, setStrom] = useState('16');
  const [querschnitt, setQuerschnitt] = useState('2.5');
  const [cosPhi, setCosPhi] = useState('1');
  const [leiter, setLeiter] = useState('Cu');
  const [temperatur, setTemperatur] = useState('20');
  const [grenze, setGrenze] = useState('3');

  const systemWechsel = (neu) => {
    setSystem(neu);
    setSpannung(neu === '3~' ? '400' : neu === 'DC' ? '48' : '230');
  };

  return (
    <Rahmen
      titel="Spannungsfall"
      ergebnis={() => {
        const eingabe = {system, laenge: zahl(laenge), strom: zahl(strom), cosPhi: zahl(cosPhi), leiter, temperatur: zahl(temperatur), spannung: zahl(spannung)};
        const r = spannungsfall({...eingabe, querschnitt: zahl(querschnitt)});
        const g = zahl(grenze);
        const besser = querschnittFuerSpannungsfall(eingabe, g);
        return (
          <>
            <p>
              ΔU = <strong>{fmt(r.deltaU)} V</strong> = <strong>{fmt(r.prozent)} %</strong> von {fmt(zahl(spannung), 0)} V
              <span className={styles.klein}> (κ = {fmt(r.kappa, 1)} m/(Ω·mm²))</span>
            </p>
            <Ampel ok={r.prozent <= g}>Grenze {fmt(g, 1)} % {r.prozent <= g ? 'eingehalten' : 'überschritten'}</Ampel>
            <p className={styles.klein}>
              Kleinster Querschnitt für höchstens {fmt(g, 1)} %: {besser ? `${fmt(besser, 1)} mm²` : 'über 35 mm² – Leitung kürzen oder Spannung erhöhen'}
            </p>
          </>
        );
      }}
    >
      <Auswahl label="System" wert={system} setzen={systemWechsel} optionen={[['1~', 'Wechselstrom'], ['3~', 'Drehstrom'], ['DC', 'Gleichstrom']]} />
      <Feld label="Spannung" wert={spannung} setzen={setSpannung} einheit="V" hinweis={system === '3~' ? 'Leiterspannung' : undefined} />
      <Feld label="Einfache Länge" wert={laenge} setzen={setLaenge} einheit="m" />
      <Feld label="Strom" wert={strom} setzen={setStrom} einheit="A" />
      <Auswahl label="Querschnitt" wert={querschnitt} setzen={setQuerschnitt} optionen={QUERSCHNITT_OPTIONEN} />
      {system !== 'DC' && <Feld label="cos φ" wert={cosPhi} setzen={setCosPhi} />}
      <Auswahl label="Leiter" wert={leiter} setzen={setLeiter} optionen={LEITER_OPTIONEN} />
      <Auswahl label="Leitertemperatur" wert={temperatur} setzen={setTemperatur} optionen={[['20', '20 °C (Tabellenwert)'], ['70', '70 °C (voll belastet, PVC)']]} />
      <Feld label="Zulässig" wert={grenze} setzen={setGrenze} einheit="%" />
    </Rahmen>
  );
}

export function LeiterRechner() {
  const [ib, setIb] = useState('14');
  const [inenn, setInenn] = useState('16');
  const [verlegeart, setVerlegeart] = useState('C');
  const [adern, setAdern] = useState('2');
  const [querschnitt, setQuerschnitt] = useState('1.5');
  const [umgebung, setUmgebung] = useState('30');
  const [stromkreise, setStromkreise] = useState('1');

  return (
    <Rahmen
      titel="Leiterauswahl und Überlastschutz"
      ergebnis={() => {
        const bedingungen = {verlegeart, belasteteAdern: Number(adern), umgebung: zahl(umgebung), stromkreise: zahl(stromkreise)};
        const b = strombelastbarkeit({...bedingungen, querschnitt: zahl(querschnitt)});
        const pruefung = ueberlastschutz({ib: zahl(ib), inenn: zahl(inenn), iz: b.iz});
        const vorschlag = leiterauswahl({ib: zahl(ib), ...bedingungen});
        return (
          <>
            <p>
              Iz = {fmt(b.izTabelle, 1)} A · {fmt(b.f1)} (Temperatur) · {fmt(b.f2)} (Häufung) = <strong>{fmt(b.iz, 1)} A</strong>
            </p>
            {pruefung.bedingungen.map((x) => (
              <Ampel key={x.text} ok={x.erfuellt}>{x.text}</Ampel>
            ))}
            {b.hinweise.map((h) => (
              <p key={h.richtung} className={styles.klein}>
                {h.richtung}: Kein Tabellenwert für die Eingabe – gerechnet mit der nächsten Stufe {h.stufe} (sichere Seite).
              </p>
            ))}
            <p className={styles.klein}>
              Vorschlag für Ib = {fmt(zahl(ib), 1)} A: {vorschlag ? `${fmt(vorschlag.querschnitt, 1)} mm² mit ${vorschlag.inenn} A (Iz = ${fmt(vorschlag.iz, 1)} A)` : 'mehr als 35 mm² nötig'}
              . Spannungsfall und Abschaltbedingung zusätzlich prüfen!
            </p>
          </>
        );
      }}
    >
      <Feld label="Betriebsstrom Ib" wert={ib} setzen={setIb} einheit="A" />
      <Auswahl label="Schutzorgan In" wert={inenn} setzen={setInenn} optionen={LS_NENNSTROEME.map((n) => [String(n), `${n} A`])} />
      <Auswahl label="Verlegeart" wert={verlegeart} setzen={setVerlegeart} optionen={Object.entries(VERLEGEARTEN).map(([k, t]) => [k, `${k} – ${t}`])} />
      <Auswahl label="Belastete Adern" wert={adern} setzen={setAdern} optionen={[['2', '2 (Wechselstrom)'], ['3', '3 (Drehstrom)']]} />
      <Auswahl label="Querschnitt Cu" wert={querschnitt} setzen={setQuerschnitt} optionen={QUERSCHNITT_OPTIONEN} />
      <Feld label="Umgebung" wert={umgebung} setzen={setUmgebung} einheit="°C" />
      <Feld label="Gehäufte Stromkreise" wert={stromkreise} setzen={setStromkreise} hinweis="gebündelt auf der Wand" />
    </Rahmen>
  );
}

export function AbschaltRechner() {
  const [charakteristik, setCharakteristik] = useState('B');
  const [inenn, setInenn] = useState('16');
  const [zs, setZs] = useState('0,95');
  const [zsVor, setZsVor] = useState('0,35');
  const [querschnitt, setQuerschnitt] = useState('2.5');

  return (
    <Rahmen
      titel="Abschaltbedingung im TN-System (LS-Schalter, U0 = 230 V)"
      ergebnis={() => {
        const r = abschaltbedingung({charakteristik, inenn: zahl(inenn), zs: zahl(zs)});
        const l = maxLaengeAbschaltung({charakteristik, inenn: zahl(inenn), zsVorgeschaltet: zahl(zsVor), querschnitt: zahl(querschnitt)});
        return (
          <>
            <p>
              Ia = {LS_CHARAKTERISTIK_TEXT[charakteristik]} · {inenn} A = <strong>{fmt(r.ia, 0)} A</strong> → Zs ≤ 230 V / {fmt(r.ia, 0)} A ={' '}
              <strong>{fmt(r.zsMax, 3)} Ω</strong>, Messwert wegen Erwärmung ≤ 2/3 · Zs = <strong>{fmt(r.zsMaxMessung, 3)} Ω</strong>
            </p>
            <Ampel ok={r.erfuellt}>
              Gemessen {fmt(zahl(zs), 3)} Ω (Ik ≈ {fmt(r.ik, 0)} A) – {r.erfuellt ? 'Abschaltung rechtzeitig' : 'Abschaltbedingung nicht erfüllt'}
            </Ampel>
            <p className={styles.klein}>
              Größte Leitungslänge ab einem Verteiler mit Zs = {fmt(zahl(zsVor), 3)} Ω bei {fmt(zahl(querschnitt), 1)} mm² Cu:{' '}
              <strong>{fmt(l.laenge, 0)} m</strong>
            </p>
          </>
        );
      }}
    >
      <Auswahl label="Charakteristik" wert={charakteristik} setzen={setCharakteristik} optionen={[['B', 'B (5 · In)'], ['C', 'C (10 · In)'], ['D', 'D (20 · In)']]} />
      <Auswahl label="Nennstrom" wert={inenn} setzen={setInenn} optionen={LS_NENNSTROEME.map((n) => [String(n), `${n} A`])} />
      <Feld label="Gemessene Zs" wert={zs} setzen={setZs} einheit="Ω" hinweis="am Ende des Stromkreises" />
      <Feld label="Zs am Verteiler" wert={zsVor} setzen={setZsVor} einheit="Ω" hinweis="für die maximale Länge" />
      <Auswahl label="Querschnitt" wert={querschnitt} setzen={setQuerschnitt} optionen={QUERSCHNITT_OPTIONEN} />
    </Rahmen>
  );
}

const LS_CHARAKTERISTIK_TEXT = {B: '5', C: '10', D: '20'};

export function KompensationRechner() {
  const [p, setP] = useState('10');
  const [cosIst, setCosIst] = useState('0,7');
  const [cosZiel, setCosZiel] = useState('0,95');
  const [schaltung, setSchaltung] = useState('dreieck');
  const [spannung, setSpannung] = useState('400');

  return (
    <Rahmen
      titel="Blindleistungskompensation"
      ergebnis={() => {
        const r = kompensation({p: zahl(p) * 1000, cosIst: zahl(cosIst), cosZiel: zahl(cosZiel), spannung: zahl(spannung), schaltung});
        return (
          <>
            <p>
              Qc = P · (tan φ1 − tan φ2) = <strong>{fmt(r.qc / 1000)} kvar</strong>
            </p>
            <p>
              Kapazität {schaltung === 'wechselstrom' ? '' : 'je Kondensator '}: <strong>{fmt(r.c * 1e6, 1)} µF</strong>
            </p>
            <p className={styles.klein}>
              Scheinleistung sinkt von {fmt(r.sVorher / 1000)} kVA auf {fmt(r.sNachher / 1000)} kVA – um{' '}
              {fmt((1 - r.sNachher / r.sVorher) * 100, 0)} % weniger Strom in der Zuleitung.
            </p>
          </>
        );
      }}
    >
      <Feld label="Wirkleistung P" wert={p} setzen={setP} einheit="kW" />
      <Feld label="cos φ vorher" wert={cosIst} setzen={setCosIst} />
      <Feld label="cos φ Ziel" wert={cosZiel} setzen={setCosZiel} />
      <Auswahl
        label="Schaltung"
        wert={schaltung}
        setzen={(s) => {
          setSchaltung(s);
          setSpannung(s === 'wechselstrom' ? '230' : '400');
        }}
        optionen={[['dreieck', 'Drehstrom, Dreieck'], ['stern', 'Drehstrom, Stern'], ['wechselstrom', 'Wechselstrom']]}
      />
      <Feld label="Spannung" wert={spannung} setzen={setSpannung} einheit="V" hinweis={schaltung === 'wechselstrom' ? undefined : 'Leiterspannung'} />
    </Rahmen>
  );
}

const ZUSTAND = {
  aus: {symbol: '⚪', text: 'Keine Spannung', klasse: 'klein'},
  ok: {symbol: '✅', text: 'In Ordnung', klasse: 'ok'},
  warnung: {symbol: '⚠️', text: 'Auffällig', klasse: 'warnung'},
  gefahr: {symbol: '⛔', text: 'Gefahr', klasse: 'nichtOk'},
};

export function MesswertCheck() {
  const [uLN, setULN] = useState('231');
  const [uLPE, setULPE] = useState('232');
  const [uNPE, setUNPE] = useState('1,2');
  const [last, setLast] = useState(false);

  return (
    <Rahmen
      titel="Messwert-Check Steckdose"
      ergebnis={() => {
        const r = bewerteSteckdose({uLN: zahl(uLN), uLPE: zahl(uLPE), uNPE: zahl(uNPE), last});
        const z = ZUSTAND[r.zustand];
        return (
          <>
            <p className={styles[z.klasse]}>{z.symbol} {z.text}</p>
            <p>{r.befund}</p>
            <p className={styles.klein}><strong>Was tun:</strong> {r.massnahme}</p>
            {r.hinweis && <p className={styles.klein}>💡 {r.hinweis}</p>}
          </>
        );
      }}
    >
      <Feld label="Spannung L–N" wert={uLN} setzen={setULN} einheit="V" />
      <Feld label="Spannung L–PE" wert={uLPE} setzen={setULPE} einheit="V" />
      <Feld label="Spannung N–PE" wert={uNPE} setzen={setUNPE} einheit="V" />
      <label className={styles.feld}>
        <span className={styles.label}>Verbraucher im Stromkreis eingeschaltet?</span>
        <span className={styles.eingabe}>
          <input type="checkbox" checked={last} onChange={(e) => setLast(e.target.checked)} style={{width: 'auto'}} /> ja
        </span>
      </label>
    </Rahmen>
  );
}
