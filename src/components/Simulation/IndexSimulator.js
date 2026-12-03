import React, {useState} from 'react';
import {Rahmen, Knoepfe, Schieber, Meldung, FARBEN, zahl, styles} from './Bausteine';
import {planen, insertKosten, baumHoehe, INDIZES, ABFRAGEN} from '../../lib/sim-index.mjs';

const ms = (x) => (x < 1 ? `${zahl(x, 2)} ms` : x < 10 ? `${zahl(x, 1)} ms` : x < 1000 ? `${zahl(x, 0)} ms` : `${zahl(x / 1000, 1)} s`);

function Vergleich({scan, bester}) {
  const max = Math.max(scan.ms, bester.ms);
  const zeile = (name, wert, farbe, y) => {
    const b = Math.max(2, (wert / max) * 260);
    return (
      <g>
        <text x="0" y={y + 13} fontSize="11" fill="currentColor">{name}</text>
        <rect x="110" y={y} width={b} height="18" fill={farbe} rx="3" />
        <text x={115 + b} y={y + 13} fontSize="11" fill="currentColor">{ms(wert)}</text>
      </g>
    );
  };
  return (
    <svg viewBox="0 0 420 56" className={styles.netz} style={{maxWidth: 520}} role="img" aria-label="Zeitvergleich Scan und Plan">
      {zeile('Ganze Tabelle', scan.ms, FARBEN.grau, 4)}
      {zeile('Gewählter Plan', bester.ms, bester.index ? FARBEN.gruen : FARBEN.orange, 30)}
    </svg>
  );
}

export default function IndexSimulator() {
  const [abfrage, setAbfrage] = useState('kunde');
  const [aktiv, setAktiv] = useState([]);
  const [exponent, setExponent] = useState(6);
  const n = Math.round(10 ** exponent);
  const p = planen(abfrage, aktiv, n);
  const umschalten = (k) => setAktiv(aktiv.includes(k) ? aktiv.filter((x) => x !== k) : [...aktiv, k]);
  const ungenutzt = aktiv.filter((k) => !p.kandidaten.some((c) => c.key === k));

  let meldung;
  if (p.index) meldung = ['ok', `Der Index wird genutzt: ${baumHoehe(n)} Ebenen im B-Baum hinab, dann nur die ${p.zeilenGelesen.toLocaleString('de-DE')} passenden Zeilen holen.`];
  else if (p.kandidaten.length > 0) meldung = ['warnung', 'Ein Index wäre nutzbar, aber zu teuer: Die Bedingung trifft so viele Zeilen, dass einzelnes Nachschlagen langsamer ist als die Tabelle am Stück zu lesen. Der Planer nimmt den Scan.'];
  else if (abfrage === 'funktion' && aktiv.includes('datum')) meldung = ['gefahr', 'idx_datum ist da, aber nutzlos: Die Funktion strftime() verändert die Spalte, der Index kennt nur die Originalwerte. Besser: WHERE datum >= \'2026-01-01\' AND datum < \'2027-01-01\'.'];
  else if (abfrage === 'nurDatumTag' && aktiv.includes('kundeDatum')) meldung = ['gefahr', 'idx_kunde_datum hilft hier nicht: Ein zusammengesetzter Index ist nach der ersten Spalte sortiert (wie ein Telefonbuch nach Nachname, dann Vorname). Ohne kunde_id ist die Sortierung wertlos – die Linkspräfix-Regel.'];
  else meldung = ['neutral', 'Kein passender Index – die Datenbank liest die ganze Tabelle.'];

  return (
    <Rahmen titel="Index oder Scan? Der Abfrageplaner" symbol="🔎">
      <div className={styles.label} style={{textAlign: 'center'}}>SELECT * FROM bestellungen …</div>
      <Knoepfe wert={abfrage} setze={setAbfrage} optionen={Object.entries(ABFRAGEN).map(([k, v]) => [k, v.sql.replace('WHERE ', '')])} />
      <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.2rem 1rem', marginBottom: '0.5rem'}}>
        {Object.entries(INDIZES).map(([k, idx]) => (
          <label key={k} className={styles.klein}>
            <input type="checkbox" checked={aktiv.includes(k)} onChange={() => umschalten(k)} /> <code>{idx.name} ({idx.spalten.join(', ')})</code>
          </label>
        ))}
      </div>
      <Schieber label="Zeilen in der Tabelle" wert={exponent} setze={setExponent} min={3} max={7} schritt={0.5} anzeige={n.toLocaleString('de-DE')} />

      <div className={styles.ergebnis}>
        <p style={{marginBottom: '0.3rem'}}>
          <code>EXPLAIN QUERY PLAN</code> → <strong><code>{p.plan}</code></strong>
        </p>
        <p style={{marginBottom: '0.3rem'}}>
          Treffer: <strong>{p.treffer.toLocaleString('de-DE')}</strong> · gelesene Zeilen: <strong>{p.zeilenGelesen.toLocaleString('de-DE')}</strong> ·
          Seiten: <strong>{p.seiten.toLocaleString('de-DE')}</strong>
        </p>
        <Vergleich scan={p.scan} bester={p} />
        <Meldung zustand={meldung[0]}>{meldung[1]}</Meldung>
        {ungenutzt.length > 0 && (
          <p className={styles.klein}>Nicht nutzbar für diese Abfrage: {ungenutzt.map((k) => INDIZES[k].name).join(', ')}.</p>
        )}
        <p className={styles.klein} style={{marginBottom: 0}}>
          {aktiv.length === 0
            ? 'Preis beim Schreiben: Ohne Index kostet ein INSERT etwa 1 Seitenzugriff.'
            : `Preis beim Schreiben: Jedes INSERT pflegt ${aktiv.length} Index${aktiv.length === 1 ? '' : 'e'} mit – etwa ${insertKosten(aktiv, n)} statt 1 Seitenzugriff.`}
        </p>
      </div>
      <p className={styles.klein}>
        Vereinfachtes Kostenmodell: {50} Zeilen pro Seite, Lesen am Stück 0,02 ms pro Seite, gezielter Zugriff 0,1 ms. Jeder Kunde
        hat etwa 20 Bestellungen, die Daten reichen über drei Jahre.
      </p>
    </Rahmen>
  );
}
