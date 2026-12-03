import React, {useEffect, useState} from 'react';
import {Rahmen, Knoepfe, Schieber, Meldung, Diagramm, FARBEN, styles} from './Bausteine';
import {start, rollout, schritt, status, pruefeEinstellungen, FORTSCHRITTS_FRIST} from '../../lib/sim-rollout.mjs';

const KAPAZITAET = {genug: {knoten: 3, plaetze: 4, name: '3 Knoten × 4 Plätze'}, knapp: {knoten: 2, plaetze: 3, name: '2 Knoten × 3 Plätze'}};

const FARBE = {v1: FARBEN.blau, v2: FARBEN.gruen};
const ZUSTAND = {bereit: 'bereit', startet: 'startet', pending: 'Pending', defekt: 'nicht bereit', beendet: 'wird beendet'};

function Pod({p}) {
  const farbe = FARBE[p.version];
  const voll = p.zustand === 'bereit';
  const stil = {
    display: 'inline-flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    width: 62,
    height: 44,
    margin: 3,
    borderRadius: 6,
    fontSize: 11,
    lineHeight: 1.2,
    border: `2px ${p.zustand === 'pending' || p.zustand === 'beendet' ? 'dashed' : 'solid'} ${p.zustand === 'defekt' ? FARBEN.rot : farbe}`,
    background: voll ? farbe : 'transparent',
    color: voll ? '#fff' : 'inherit',
    opacity: p.zustand === 'beendet' ? 0.45 : 1,
  };
  return (
    <span style={stil} title={`Pod ${p.id}: ${p.version}, ${ZUSTAND[p.zustand]}`}>
      <strong>{p.version}</strong>
      <span>{p.zustand === 'defekt' ? '✖ ' : ''}{ZUSTAND[p.zustand]}</span>
    </span>
  );
}

function Cluster({z, kap}) {
  const knoten = Array.from({length: kap.knoten}, (_, k) => z.pods.filter((p) => p.knoten === k && p.zustand !== 'beendet'));
  const wartend = z.pods.filter((p) => p.zustand === 'pending');
  const beendet = z.pods.filter((p) => p.zustand === 'beendet');
  return (
    <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.5rem', margin: '0.5rem 0'}}>
      {knoten.map((pods, k) => (
        <div key={k} style={{border: '1px solid var(--ifm-color-emphasis-300)', borderRadius: 8, padding: '0.3rem'}}>
          <div className={styles.klein}>Knoten {k + 1} ({pods.length}/{kap.plaetze})</div>
          {pods.map((p) => <Pod key={p.id} p={p} />)}
        </div>
      ))}
      {(wartend.length > 0 || beendet.length > 0) && (
        <div style={{border: '1px dashed var(--ifm-color-emphasis-400)', borderRadius: 8, padding: '0.3rem'}}>
          <div className={styles.klein}>ohne Knoten</div>
          {[...wartend, ...beendet].map((p) => <Pod key={p.id} p={p} />)}
        </div>
      )}
    </div>
  );
}

export default function RolloutSimulator() {
  const [replikas, setReplikas] = useState(4);
  const [maxSurge, setMaxSurge] = useState('1');
  const [maxUnavailable, setMaxUnavailable] = useState('0');
  const [strategie, setStrategie] = useState('RollingUpdate');
  const [kapName, setKapName] = useState('genug');
  const [defekt, setDefekt] = useState(false);
  const [readiness, setReadiness] = useState(2);
  const [laeuft, setLaeuft] = useState(false);
  const kap = KAPAZITAET[kapName];
  const e = {replikas, maxSurge: Number(maxSurge), maxUnavailable: Number(maxUnavailable), strategie, readiness, defekt};
  const [z, setZ] = useState(() => start({replikas, ...kap}));
  const fehler = pruefeEinstellungen(e);
  const s = status(z, e);
  const imGang = z.ziel === 'v2' || z.pods.some((p) => p.version === 'v2');

  const zuruecksetzen = (r = replikas, k = kap) => {
    setLaeuft(false);
    setZ(start({replikas: r, ...k}));
  };
  useEffect(() => zuruecksetzen(), [replikas, kapName]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!laeuft || fehler) return undefined;
    if (s.fertig || s.steckt) {
      setLaeuft(false);
      return undefined;
    }
    const t = setTimeout(() => setZ((alt) => schritt(alt, e)), 700);
    return () => clearTimeout(t);
  });

  let meldung;
  if (fehler) meldung = ['gefahr', fehler];
  else if (!imGang) meldung = ['neutral', `${replikas} Pods der Version v1 laufen. Starte den Rollout auf v2.`];
  else if (s.fertig && z.ziel === 'v1') meldung = ['ok', 'Rollback abgeschlossen: wieder alle Pods auf v1.'];
  else if (s.fertig) meldung = s.ausfall
    ? ['gefahr', `Fertig nach ${z.takt} Takten – aber zwischendurch war kein einziger Pod bereit: Ausfall. So arbeitet Recreate.`]
    : ['ok', `Fertig nach ${z.takt} Takten. Minimum bereiter Pods während des Updates: ${s.minBereit} von ${replikas}.`];
  else if (s.steckt && s.defekt > 0) meldung = ['warnung', `ProgressDeadlineExceeded: Die neuen Pods werden nie bereit (Readiness-Probe schlägt fehl). Das Update steht – die alten Pods tragen weiter ${s.bereit} von ${replikas}. Jetzt: kubectl rollout undo.`];
  else if (s.steckt && s.pending > 0) meldung = ['warnung', 'Der Rollout hängt: Der zusätzliche Pod findet keinen freien Platz (Pending), und maxUnavailable 0 verbietet, vorher einen alten zu beenden. Abhilfe: maxUnavailable 1 oder mehr Kapazität.'];
  else meldung = ['neutral', `Takt ${z.takt}: ${s.bereit} von ${replikas} Pods bereit, ${s.gesamt} Pods insgesamt.`];

  const verlauf = z.verlauf;
  const xMax = Math.max(10, verlauf[verlauf.length - 1][0]);

  return (
    <Rahmen titel="Rolling Update im Deployment" symbol="🚢">
      <div className={styles.raster}>
        <Knoepfe titel="Strategie" optionen={[['RollingUpdate', 'RollingUpdate'], ['Recreate', 'Recreate']]} wert={strategie} setze={setStrategie} />
        <Knoepfe titel="Knoten" optionen={Object.entries(KAPAZITAET).map(([k, v]) => [k, v.name])} wert={kapName} setze={setKapName} />
      </div>
      {strategie === 'RollingUpdate' && (
        <div className={styles.raster}>
          <Knoepfe titel="maxSurge" optionen={['0', '1', '2', '4'].map((x) => [x, x])} wert={maxSurge} setze={setMaxSurge} />
          <Knoepfe titel="maxUnavailable" optionen={['0', '1', '2'].map((x) => [x, x])} wert={maxUnavailable} setze={setMaxUnavailable} />
        </div>
      )}
      <div className={styles.raster}>
        <Schieber label="Replikas" wert={replikas} setze={setReplikas} min={2} max={6} anzeige={replikas} />
        <Schieber label="Takte bis Readiness-Probe grün" wert={readiness} setze={setReadiness} min={1} max={4} anzeige={readiness} />
      </div>
      <label className={styles.klein}>
        <input type="checkbox" checked={defekt} onChange={() => setDefekt(!defekt)} /> v2 ist defekt (Readiness-Probe schlägt fehl)
      </label>

      <div style={{display: 'flex', flexWrap: 'wrap', gap: '0.4rem', margin: '0.6rem 0'}}>
        <button type="button" className="button button--primary button--sm" disabled={!!fehler || z.ziel === 'v2'} onClick={() => { setZ(rollout(z, 'v2')); setLaeuft(true); }}>
          Rollout auf v2
        </button>
        <button type="button" className="button button--secondary button--sm" disabled={!!fehler || !imGang} onClick={() => setZ(schritt(z, e))}>
          Ein Takt
        </button>
        <button type="button" className="button button--secondary button--sm" disabled={!!fehler || !imGang || s.fertig} onClick={() => setLaeuft(!laeuft)}>
          {laeuft ? 'Pause' : 'Abspielen'}
        </button>
        <button type="button" className="button button--warning button--sm" disabled={z.ziel !== 'v2'} onClick={() => { setZ(rollout(z, 'v1')); setLaeuft(true); }}>
          rollout undo
        </button>
        <button type="button" className="button button--secondary button--sm" onClick={() => zuruecksetzen()}>
          Zurücksetzen
        </button>
      </div>

      <Cluster z={z} kap={kap} />

      <div className={styles.ergebnis}>
        <Meldung zustand={meldung[0]}>{meldung[1]}</Meldung>
        <Diagramm
          label="Bereite Pods über die Zeit"
          linien={[{name: 'bereit', farbe: FARBEN.gruen, punkte: verlauf}]}
          xMax={xMax}
          yMax={replikas + 1}
          xText="Takt"
          yText="bereite Pods"
          markierungen={[{y: replikas, text: 'gewünscht', farbe: FARBEN.grau}]}
          hoehe={170}
          yFormat={(y) => String(Math.round(y))}
        />
      </div>
      <p className={styles.klein}>
        Vereinfachtes Modell des Deployment-Controllers: pro Takt Readiness auswerten, bis zu replikas + maxSurge Pods
        anlegen, alte Pods nur beenden, solange mindestens replikas − maxUnavailable bereit bleiben. Ohne Fortschritt in{' '}
        {FORTSCHRITTS_FRIST} Takten meldet das Deployment ProgressDeadlineExceeded.
      </p>
    </Rahmen>
  );
}
