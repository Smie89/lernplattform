import React, {useState} from 'react';
import {Rahmen, Knoepfe, Schieber, Meldung, FARBEN, zahl, styles} from './Bausteine';
import {kiKosten, KI_PREISE} from '../../lib/sim-cloudkosten.mjs';

const euro = (x) => `${zahl(x, x < 10 ? 2 : 0)} €`;

function Balken({teile, max}) {
  let x = 0;
  return (
    <svg viewBox="0 0 420 34" className={styles.netz} style={{maxWidth: 560}} role="img" aria-label="Anteile Eingabe und Ausgabe an den Kosten">
      <rect x="0" y="4" width="420" height="26" rx="3" fill="var(--ifm-color-emphasis-200)" />
      {teile.map(([name, wert, farbe]) => {
        const b = max > 0 ? (wert / max) * 420 : 0;
        const el = (
          <g key={name}>
            <rect x={x} y={4} width={Math.max(0, b - 1)} height={26} fill={farbe} rx="3" />
            {b > 90 && <text x={x + b / 2} y={21} fontSize="11" textAnchor="middle" fill="#fff">{name} {euro(wert)}</text>}
          </g>
        );
        x += b;
        return el;
      })}
    </svg>
  );
}

export default function KiKostenRechner() {
  const [anfragen, setAnfragen] = useState(20000);
  const [eingabe, setEingabe] = useState(2000);
  const [ausgabe, setAusgabe] = useState(300);
  const [modell, setModell] = useState('gross');
  const [cache, setCache] = useState(0);
  const [batch, setBatch] = useState(false);

  const preis = KI_PREISE[modell];
  const k = kiKosten({anfragenProTag: anfragen, eingabeTokens: eingabe, ausgabeTokens: ausgabe, preis, cacheAnteil: cache, batch});
  const basis = kiKosten({anfragenProTag: anfragen, eingabeTokens: eingabe, ausgabeTokens: ausgabe, preis: KI_PREISE.gross});
  const ersparnis = basis.monat > 0 ? 1 - k.monat / basis.monat : 0;

  let meldung;
  if (k.eingabeTag > k.ausgabeTag && cache === 0) meldung = ['warnung', 'Die Eingabe dominiert – typisch für RAG mit viel Kontext. Kürzerer Kontext oder Prompt-Caching für den immer gleichen Anfang (Systemprompt, Dokumente) senken die Kosten deutlich.'];
  else if (ersparnis > 0.5) meldung = ['ok', `${zahl(ersparnis * 100, 0)} % günstiger als großes Modell ohne Cache und ohne Batch. Ob die Qualität reicht, zeigt nur eine Evaluierung mit echten Testfällen.`];
  else meldung = ['neutral', `Eine Anfrage kostet ${zahl(k.proAnfrage * 100, 2)} Cent. Ausgabe-Token sind teurer als Eingabe-Token – knappe Antworten sparen.`];

  return (
    <Rahmen titel="Was kostet der KI-Dienst im Monat?" symbol="🤖">
      <div className={styles.raster}>
        <Schieber label="Anfragen pro Tag" wert={anfragen} setze={setAnfragen} min={500} max={100000} schritt={500} anzeige={zahl(anfragen, 0)} />
        <Schieber label="Eingabe-Token je Anfrage (Prompt + Kontext)" wert={eingabe} setze={setEingabe} min={100} max={20000} schritt={100} anzeige={zahl(eingabe, 0)} />
        <Schieber label="Ausgabe-Token je Anfrage" wert={ausgabe} setze={setAusgabe} min={50} max={2000} schritt={50} anzeige={zahl(ausgabe, 0)} />
        <Schieber label="Anteil der Eingabe aus dem Prompt-Cache" wert={cache} setze={setCache} min={0} max={0.9} schritt={0.05} anzeige={`${zahl(cache * 100, 0)} %`} />
      </div>
      <Knoepfe titel="Modell (Beispielpreise je 1 Mio. Token)" optionen={Object.entries(KI_PREISE).map(([key, p]) => [key, `${p.name}: ${zahl(p.eingabe, 2)} € / ${zahl(p.ausgabe, 2)} €`])} wert={modell} setze={setModell} />
      <label className={styles.klein}>
        <input type="checkbox" checked={batch} onChange={() => setBatch(!batch)} /> Stapelverarbeitung (Batch): Antwort nicht sofort nötig, 50 % Rabatt
      </label>

      <div className={styles.ergebnis}>
        <table style={{width: '100%'}}>
          <tbody>
            <tr><td>Eingabe pro Tag</td><td>{zahl((anfragen * eingabe) / 1e6, 1)} Mio. Token</td><td>{euro(k.eingabeTag)}</td></tr>
            <tr><td>Ausgabe pro Tag</td><td>{zahl((anfragen * ausgabe) / 1e6, 1)} Mio. Token</td><td>{euro(k.ausgabeTag)}</td></tr>
            <tr><td><strong>pro Monat (30 Tage)</strong></td><td /><td><strong>{euro(k.monat)}</strong></td></tr>
          </tbody>
        </table>
        <Balken teile={[['Eingabe', k.eingabeTag, FARBEN.blau], ['Ausgabe', k.ausgabeTag, FARBEN.orange]]} max={Math.max(k.tag, 1e-9)} />
        <Meldung zustand={meldung[0]}>{meldung[1]}</Meldung>
      </div>
      <p className={styles.klein}>
        Beispielpreise zum Lernen, keine echten Angebote. Echte Preise unterscheiden sich je Modell, Anbieter, Region und
        Vertrag; Cache-Schreibvorgänge und Mindestlängen für den Cache sind hier nicht berücksichtigt.
      </p>
    </Rahmen>
  );
}
