import React, {useState} from 'react';
import {Rahmen, Schieber, Meldung, FARBEN, zahl, styles} from '../Simulation/Bausteine';
import {stundensatz, angebot, handwerkerbonus} from '@site/src/lib/meister.mjs';

const euro = (x) => `${zahl(x, 2)} €`;
const prozent = (x) => `${zahl(x * 100, 0)} %`;

function Aufbau({s}) {
  const teile = [
    ['Grundlohn', s.anteile.lohn, FARBEN.blau],
    ['Lohnzusatzkosten', s.anteile.lohnzusatz, FARBEN.lila],
    ['Gemeinkosten', s.anteile.gemeinkosten, FARBEN.orange],
    ['Wagnis und Gewinn', s.anteile.gewinn, FARBEN.gruen],
  ];
  let x = 0;
  const legende = teile.map(([name, , farbe], i) => (
    <g key={`l-${name}`}>
      <rect x={i * 105} y={42} width={10} height={10} fill={farbe} />
      <text x={i * 105 + 13} y={51} fontSize="10" fill="currentColor">{name}</text>
    </g>
  ));
  return (
    <svg viewBox="0 0 420 70" className={styles.netz} style={{maxWidth: 560}} role="img" aria-label="Aufbau des Stundenverrechnungssatzes">
      {teile.map(([name, wert, farbe]) => {
        const b = (wert / s.netto) * 420;
        const el = (
          <g key={name}>
            <rect x={x} y={4} width={Math.max(0, b - 1)} height={28} fill={farbe} rx="3" />
            {b > 60 && <text x={x + b / 2} y={23} fontSize="11" textAnchor="middle" fill="#fff">{zahl(wert, 2)} €</text>}
          </g>
        );
        x += b;
        return el;
      })}
      {legende}
    </svg>
  );
}

export default function KalkulationsRechner() {
  const [lohn, setLohn] = useState(21);
  const [lohnzusatz, setLohnzusatz] = useState(0.75);
  const [gemeinkosten, setGemeinkosten] = useState(0.65);
  const [produktiv, setProduktiv] = useState(0.8);
  const [gewinn, setGewinn] = useState(0.1);
  const [stunden, setStunden] = useState(12);
  const [materialEk, setMaterialEk] = useState(850);
  const [zuschlag, setZuschlag] = useState(0.2);

  const s = stundensatz({lohn, lohnzusatz, gemeinkosten, produktiv, gewinn});
  const a = angebot({stunden, satz: s.netto, materialEk, materialzuschlag: zuschlag});
  const bonus = handwerkerbonus(a.lohnanteil * 1.19);

  let meldung;
  if (s.netto < 60) meldung = ['warnung', 'Ein so niedriger Satz deckt in einem Elektrobetrieb mit Fahrzeugen, Messtechnik und Büro selten alle Kosten. Prüfe Gemeinkosten und produktive Stunden.'];
  else if (produktiv < 0.7) meldung = ['warnung', 'Weniger als 70 % verrechenbare Stunden: Fahrten, Lager, Angebote und Nacharbeit fressen viel Zeit. Jede verrechnete Stunde muss das mittragen.'];
  else meldung = ['ok', `Jede verrechnete Stunde muss ${euro(s.netto)} netto bringen – davon entfallen nur ${euro(s.anteile.lohn)} auf den Grundlohn (${zahl(lohn, 2)} € je bezahlter Stunde, umgelegt auf die verrechneten Stunden).`];

  return (
    <Rahmen titel="Stundenverrechnungssatz und Angebot" symbol="🧾">
      <div className={styles.raster}>
        <Schieber label="Grundlohn Geselle" wert={lohn} setze={setLohn} min={16} max={32} schritt={0.5} anzeige={`${zahl(lohn, 2)} €/h`} />
        <Schieber label="Lohnzusatzkosten" wert={lohnzusatz} setze={setLohnzusatz} min={0.5} max={1.1} schritt={0.05} anzeige={prozent(lohnzusatz)} />
        <Schieber label="Gemeinkosten auf Lohnkosten" wert={gemeinkosten} setze={setGemeinkosten} min={0.3} max={1.2} schritt={0.05} anzeige={prozent(gemeinkosten)} />
        <Schieber label="Verrechenbare (produktive) Stunden" wert={produktiv} setze={setProduktiv} min={0.6} max={0.95} schritt={0.01} anzeige={prozent(produktiv)} />
        <Schieber label="Wagnis und Gewinn" wert={gewinn} setze={setGewinn} min={0} max={0.25} schritt={0.01} anzeige={prozent(gewinn)} />
      </div>

      <div className={styles.ergebnis}>
        <table style={{width: '100%'}}>
          <tbody>
            <tr><td>Lohnkosten je bezahlter Stunde</td><td>{zahl(lohn, 2)} € × (1 + {prozent(lohnzusatz)})</td><td><strong>{euro(s.lohnkosten)}</strong></td></tr>
            <tr><td>+ Gemeinkosten</td><td>× (1 + {prozent(gemeinkosten)})</td><td><strong>{euro(s.mitGemeinkosten)}</strong></td></tr>
            <tr><td>Selbstkosten je verrechneter Stunde</td><td>÷ {prozent(produktiv)}</td><td><strong>{euro(s.selbstkosten)}</strong></td></tr>
            <tr><td>+ Wagnis und Gewinn</td><td>× (1 + {prozent(gewinn)})</td><td><strong>{euro(s.netto)}</strong> netto</td></tr>
            <tr><td>für Privatkunden</td><td>+ 19 % USt</td><td><strong>{euro(s.brutto)}</strong> brutto</td></tr>
          </tbody>
        </table>
        <Aufbau s={s} />
        <Meldung zustand={meldung[0]}>{meldung[1]}</Meldung>
      </div>

      <p className={styles.label}>Angebot: Unterverteilung erneuern</p>
      <div className={styles.raster}>
        <Schieber label="Arbeitszeit" wert={stunden} setze={setStunden} min={1} max={60} anzeige={`${stunden} h`} />
        <Schieber label="Material Einkauf" wert={materialEk} setze={setMaterialEk} min={0} max={5000} schritt={50} anzeige={euro(materialEk)} />
        <Schieber label="Materialzuschlag" wert={zuschlag} setze={setZuschlag} min={0} max={0.4} schritt={0.01} anzeige={prozent(zuschlag)} />
      </div>
      <div className={styles.ergebnis}>
        <table style={{width: '100%'}}>
          <tbody>
            <tr><td>Arbeitskosten</td><td>{stunden} h × {euro(s.netto)}</td><td>{euro(a.lohnanteil)}</td></tr>
            <tr><td>Material</td><td>{euro(materialEk)} × (1 + {prozent(zuschlag)})</td><td>{euro(a.material)}</td></tr>
            <tr><td>Nettobetrag</td><td /><td>{euro(a.netto)}</td></tr>
            <tr><td>Umsatzsteuer 19 %</td><td /><td>{euro(a.ust)}</td></tr>
            <tr><td><strong>Angebotspreis</strong></td><td /><td><strong>{euro(a.brutto)}</strong></td></tr>
          </tbody>
        </table>
        <p className={styles.klein} style={{marginBottom: 0}}>
          Privatkunden können 20 % der Arbeitskosten (inkl. USt) von der Einkommensteuer abziehen (§ 35a EStG, höchstens
          1 200 € im Jahr) – hier {euro(bonus)}. Dafür müssen Arbeits- und Materialkosten auf der Rechnung getrennt stehen.
        </p>
      </div>
      <p className={styles.klein}>
        Vereinfachtes Zuschlagsschema zum Lernen. In der Praxis werden Gemeinkosten aus dem Betriebsabrechnungsbogen
        ermittelt, oft getrennt nach Lohn- und Materialgemeinkosten.
      </p>
    </Rahmen>
  );
}
