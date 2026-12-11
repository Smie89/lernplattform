import React, {useState} from 'react';
import {Rahmen, Knoepfe, Schieber, Meldung, FARBEN, zahl, styles} from './Bausteine';
import {empfehleMechanismus, MECHANISMEN, rollenPassung, INTERESSEN} from '../../lib/ki-wegweiser.mjs';

const BEISPIELE = [
  ['Nach jeder Dateiänderung soll Prettier laufen', {dauer: 'immer', art: 'zwang', teilen: true}],
  ['Claude soll wissen, dass Tests mit „npm run pruefen“ laufen', {dauer: 'immer', art: 'wissen', teilen: true}],
  ['Neue Quizfragen immer nach unserem Schema prüfen', {dauer: 'immer', art: 'ablauf', teilen: false}],
  ['Jira-Tickets lesen und kommentieren', {dauer: 'immer', art: 'extern', teilen: true}],
  ['Gründliches Code-Review, ohne das Gespräch zu füllen', {dauer: 'immer', art: 'teilaufgabe', teilen: false}],
  ['Diese eine Funktion umbenennen', {dauer: 'einmal', art: 'ablauf', teilen: false}],
];

/** Entscheidungshelfer: Welcher Mechanismus von Claude Code passt? */
export function MechanismusWegweiser() {
  const [dauer, setDauer] = useState('immer');
  const [art, setArt] = useState('ablauf');
  const [teilen, setTeilen] = useState(false);
  const e = empfehleMechanismus({dauer, art, teilen});
  const haupt = MECHANISMEN[e.haupt];

  const setze = (b) => {
    setDauer(b.dauer);
    setArt(b.art);
    setTeilen(b.teilen);
  };

  return (
    <Rahmen titel="Welche Erweiterung passt?" symbol="🧭">
      <div className={styles.label} style={{marginBottom: '0.3rem'}}>Beispiel wählen oder selbst einstellen:</div>
      <div style={{display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginBottom: '0.6rem'}}>
        {BEISPIELE.map(([text, b]) => (
          <button key={text} type="button" className="button button--sm button--secondary" onClick={() => setze(b)}>{text}</button>
        ))}
      </div>
      <Knoepfe titel="Wie oft?" optionen={[['einmal', 'einmalig'], ['immer', 'immer wieder']]} wert={dauer} setze={setDauer} />
      <Knoepfe
        titel="Worum geht es?"
        optionen={[['wissen', 'Wissen / Regeln'], ['ablauf', 'Ablauf mit Schritten'], ['zwang', 'muss garantiert passieren'], ['extern', 'anderes System'], ['teilaufgabe', 'große Teilaufgabe']]}
        wert={art}
        setze={setArt}
      />
      <Knoepfe titel="Mit dem Team teilen?" optionen={[[false, 'nein'], [true, 'ja']]} wert={teilen} setze={setTeilen} />
      <div className={styles.ergebnis}>
        <Meldung zustand="ok">
          <strong>{haupt.name}</strong>: {haupt.kurz}
        </Meldung>
        <p style={{marginBottom: e.zusatz.length ? '0.4rem' : 0}}>{e.grund}</p>
        {e.zusatz.map((z) => (
          <p key={z} style={{marginBottom: 0}}>➕ <strong>{MECHANISMEN[z].name}</strong>: {MECHANISMEN[z].kurz}</p>
        ))}
      </div>
    </Rahmen>
  );
}

/** Rollen-Kompass: Welche KI-Rolle passt zu den eigenen Interessen? */
export function RollenKompass() {
  const [werte, setWerte] = useState({testen: 3, programmieren: 2, daten: 1, betrieb: 1, recht: 1, sicherheit: 1, produkt: 1});
  const liste = rollenPassung(werte);
  const keinInteresse = Object.values(werte).every((x) => x === 0);
  const beste = liste[0];

  return (
    <Rahmen titel="Rollen-Kompass" symbol="🧭">
      <p className={styles.klein} style={{marginTop: 0}}>Wie sehr reizt dich das jeweils? 0 = gar nicht, 3 = sehr.</p>
      <div className={styles.raster}>
        {INTERESSEN.map(([k, name]) => (
          <Schieber key={k} label={name} wert={werte[k]} setze={(v) => setWerte({...werte, [k]: v})} min={0} max={3} anzeige={'●'.repeat(werte[k]) || '–'} />
        ))}
      </div>
      <div className={styles.ergebnis}>
        {keinInteresse ? (
          <Meldung zustand="neutral">Stell mindestens ein Interesse ein.</Meldung>
        ) : (
          <>
            <Meldung zustand="ok">Am besten passt: <strong>{beste.name}</strong> ({zahl(beste.passung * 100, 0)} %)</Meldung>
            <div role="list" aria-label="Passung je Rolle" style={{maxWidth: 560}}>
              {liste.map((r, i) => (
                <div key={r.key} role="listitem" style={{marginBottom: '0.35rem'}}>
                  <div style={{display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem'}}>
                    <span style={{fontWeight: i === 0 ? 600 : 400}}>{r.name}</span>
                    <span>{zahl(r.passung * 100, 0)} %</span>
                  </div>
                  <div style={{height: 10, borderRadius: 3, background: 'var(--ifm-color-emphasis-200)'}}>
                    <div style={{height: '100%', width: `${r.passung * 100}%`, borderRadius: 3, background: i === 0 ? FARBEN.gruen : FARBEN.blau}} />
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      <p className={styles.klein}>
        Grobe Orientierung über Ähnlichkeit von Interessen und typischen Rollenschwerpunkten – keine Eignungsdiagnose.
        Viele Stellen mischen mehrere Rollen.
      </p>
    </Rahmen>
  );
}
