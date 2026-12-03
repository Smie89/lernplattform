import React, {useState} from 'react';
import {Rahmen, Knoepfe, Schieber, Meldung, Diagramm, Legende, FARBEN, zahl, styles} from './Bausteine';
import {serverless, vm, egress, gleichstand, STUNDEN_MONAT, ARBEITSZEIT_STUNDEN, PREISE} from '../../lib/sim-cloudkosten.mjs';

const euro = (x) => `${zahl(x, x < 10 ? 2 : 0)} €`;
const mio = (n) => (n >= 1e6 ? `${zahl(n / 1e6, n < 1e7 ? 1 : 0)} Mio.` : zahl(n, 0));

export default function CloudKostenRechner() {
  const [exponent, setExponent] = useState(7);
  const [dauer, setDauer] = useState('120');
  const [speicher, setSpeicher] = useState('512');
  const [betrieb, setBetrieb] = useState('immer');
  const [egressGb, setEgressGb] = useState(50);

  const aufrufe = Math.round(10 ** exponent);
  const e = {dauerMs: Number(dauer), speicherMb: Number(speicher)};
  const stunden = betrieb === 'immer' ? STUNDEN_MONAT : ARBEITSZEIT_STUNDEN;
  const s = serverless({...e, aufrufe});
  const v = vm({...e, aufrufe, stunden});
  const dk = egress(egressGb);
  const g = gleichstand(e);

  const xMax = Math.max(10, (aufrufe / 1e6) * 2);
  const punkte = (f) => Array.from({length: 81}, (_, i) => {
    const x = (xMax * i) / 80;
    return [x, f(x * 1e6)];
  });
  const linieS = punkte((n) => serverless({...e, aufrufe: n}).gesamt);
  const linieV = punkte((n) => vm({...e, aufrufe: n, stunden}).gesamt);
  const yMax = Math.max(50, ...linieS.map(([, y]) => y), ...linieV.map(([, y]) => y)) * 1.1;

  let meldung;
  if (betrieb === 'arbeitszeit') meldung = ['warnung', 'VMs nur zur Arbeitszeit sparen viel – taugt aber nur für Testumgebungen. Ein Shop muss auch nachts erreichbar sein.'];
  else if (s.gesamt < v.gesamt) meldung = ['ok', `Serverless ist hier günstiger: ${euro(s.gesamt)} statt ${euro(v.gesamt)} im Monat. Bei wenig oder schwankendem Verkehr zahlt man nur, was läuft.`];
  else meldung = ['warnung', `Hier sind die VMs günstiger: ${euro(v.gesamt)} statt ${euro(s.gesamt)}. Serverless rechnet jede Millisekunde und jedes Megabyte einzeln ab – bei vielen oder langen Aufrufen summiert sich das.`];

  return (
    <Rahmen titel="Was kostet es im Monat? VM gegen Serverless" symbol="💶">
      <Schieber label="Aufrufe pro Monat" wert={exponent} setze={setExponent} min={5} max={9} schritt={0.25} anzeige={mio(aufrufe)} />
      <div className={styles.raster}>
        <Knoepfe titel="Laufzeit je Aufruf" optionen={['50', '120', '500', '1000'].map((x) => [x, `${x} ms`])} wert={dauer} setze={setDauer} />
        <Knoepfe titel="Speicher der Funktion" optionen={['128', '512', '1024', '2048'].map((x) => [x, `${x} MB`])} wert={speicher} setze={setSpeicher} />
      </div>
      <div className={styles.raster}>
        <Knoepfe titel="VMs laufen" optionen={[['immer', 'rund um die Uhr'], ['arbeitszeit', 'nur Mo–Fr 10 h']]} wert={betrieb} setze={setBetrieb} />
        <Schieber label="Ausgehende Daten (Egress)" wert={egressGb} setze={setEgressGb} min={0} max={2000} schritt={50} anzeige={`${egressGb} GB`} />
      </div>

      <div className={styles.ergebnis}>
        <table style={{width: '100%', marginBottom: '0.4rem'}}>
          <thead>
            <tr><th /><th>Serverless</th><th>{v.anzahl} VMs</th></tr>
          </thead>
          <tbody>
            <tr><td>Rechenleistung</td><td>{euro(s.gesamt)}</td><td>{euro(v.gesamt)}</td></tr>
            <tr><td>davon</td><td className={styles.klein}>Aufrufe {euro(s.aufrufKosten)}, Laufzeit {euro(s.laufzeitKosten)} ({zahl(s.gbSekunden, 0)} GB-s)</td><td className={styles.klein}>{v.anzahl} × {stunden} h × {zahl(PREISE.vmProStunde, 2)} €</td></tr>
            <tr><td>Egress (beide gleich)</td><td>{euro(dk)}</td><td>{euro(dk)}</td></tr>
            <tr><td><strong>Summe</strong></td><td><strong>{euro(s.gesamt + dk)}</strong></td><td><strong>{euro(v.gesamt + dk)}</strong></td></tr>
          </tbody>
        </table>
        <Meldung zustand={meldung[0]}>{meldung[1]}</Meldung>
        <Diagramm
          label="Monatskosten abhängig von der Zahl der Aufrufe"
          linien={[
            {name: 'Serverless', farbe: FARBEN.orange, punkte: linieS},
            {name: 'VMs', farbe: FARBEN.blau, punkte: linieV},
          ]}
          xMax={xMax}
          yMax={yMax}
          xText="Aufrufe pro Monat (Mio.)"
          yText="€ pro Monat"
          xMarken={[{x: aufrufe / 1e6, text: 'jetzt'}]}
          yFormat={(y) => zahl(y, 0)}
        />
        <Legende eintraege={[[FARBEN.orange, 'Serverless'], [FARBEN.blau, 'VMs (mind. 2, Spitzenlast × 5)']]} />
        <p className={styles.klein} style={{marginBottom: 0}}>
          {g === null
            ? 'Mit diesen Einstellungen bleibt Serverless bis 10 Mrd. Aufrufe günstiger.'
            : `Gleichstand bei etwa ${mio(g)} Aufrufen pro Monat (VMs rund um die Uhr).`}
        </p>
      </div>
      <p className={styles.klein}>
        Beispielpreise, angelehnt an übliche Listenpreise: VM {zahl(PREISE.vmProStunde, 2)} €/h, Funktion{' '}
        {zahl(PREISE.proMioAufrufe, 2)} € je Mio. Aufrufe und {zahl(PREISE.proGbSekunde * 1e6, 1)} € je Mio. GB-Sekunden,
        Freikontingent 1 Mio. Aufrufe und 400 000 GB-s, Egress ab 100 GB {zahl(PREISE.egressProGb, 2)} €/GB. Echte Tarife
        unterscheiden sich je Anbieter und Region.
      </p>
    </Rahmen>
  );
}
