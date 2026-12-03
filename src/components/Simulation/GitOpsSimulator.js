import React, {useEffect, useState} from 'react';
import {Rahmen, Knoepfe, Meldung, FARBEN, styles} from './Bausteine';
import {start, commit, revert, kubectl, sync, takt, status, kopf, DEFEKTE_VERSIONEN} from '../../lib/sim-gitops.mjs';

const kasten = {border: '1px solid var(--ifm-color-emphasis-300)', borderRadius: 8, padding: '0.5rem', minWidth: 0};
const knopf = 'button button--sm ';

function Abzeichen({text, farbe}) {
  return (
    <span style={{display: 'inline-block', padding: '0.1rem 0.5rem', borderRadius: 12, background: farbe, color: '#fff', fontSize: 12, fontWeight: 600, marginRight: 6}}>
      {text}
    </span>
  );
}

function Pods({version, replikas}) {
  const defekt = DEFEKTE_VERSIONEN.includes(version);
  return (
    <div>
      {Array.from({length: replikas}, (_, i) => (
        <span
          key={i}
          title={defekt ? 'CrashLoopBackOff' : 'Running'}
          style={{display: 'inline-block', width: 38, height: 26, margin: 2, borderRadius: 5, fontSize: 11, lineHeight: '26px', textAlign: 'center',
            background: defekt ? 'transparent' : FARBEN.blau, color: defekt ? FARBEN.rot : '#fff', border: `2px solid ${defekt ? FARBEN.rot : FARBEN.blau}`}}>
          {defekt ? '✖' : version}
        </span>
      ))}
    </div>
  );
}

export default function GitOpsSimulator() {
  const [z, setZ] = useState(start);
  const [autoSync, setAutoSync] = useState(true);
  const [selfHeal, setSelfHeal] = useState(false);
  const [prune, setPrune] = useState(false);
  const [laeuft, setLaeuft] = useState(true);
  const opt = {autoSync, selfHeal, prune, intervall: 3};
  const s = status(z);
  const k = kopf(z);

  useEffect(() => {
    if (!laeuft) return undefined;
    const t = setTimeout(() => setZ((alt) => takt(alt, opt)), 1000);
    return () => clearTimeout(t);
  });

  const naechsteVersion = k.spec.version === 'v1' ? 'v2' : 'v1';
  const bis = 3 - (z.takt % 3);

  let meldung;
  if (z.fehlgeschlagen === k.nr) meldung = ['gefahr', `Sync fehlgeschlagen: Das Manifest in Commit ${k.nr} lässt sich nicht rendern. Der Cluster läuft unverändert weiter – korrigiere den Fehler mit einem neuen Commit oder git revert.`];
  else if (s.health === 'Degraded' && s.sync === 'Synced') meldung = ['gefahr', 'Synced, aber Degraded: Git und Cluster stimmen überein, doch die Version stürzt ab. GitOps stellt nur den Sollzustand her – ein fehlerhafter Sollzustand wird genauso treu ausgerollt. Rückweg: git revert.'];
  else if (s.sync === 'OutOfSync' && k.nr !== z.synchronisiert) meldung = ['neutral', autoSync ? `Neuer Commit ${k.nr} wartet. Der Controller fragt Git in ${bis} Takt(en) wieder ab.` : `Neuer Commit ${k.nr} wartet. Auto-Sync ist aus – erst ein manueller Sync wendet ihn an.`];
  else if (s.sync === 'OutOfSync' && s.unterschiede.every((d) => d.ueberzaehlig)) meldung = ['warnung', 'OutOfSync: Im Cluster steht eine Ressource, die nicht (mehr) in Git ist. Ohne Prune löscht der Controller sie nicht.'];
  else if (s.sync === 'OutOfSync') meldung = ['warnung', selfHeal ? 'Drift erkannt – Self-Heal dreht sie im nächsten Takt zurück.' : 'Drift: Jemand hat den Cluster von Hand geändert. Ohne Self-Heal bleibt das so, bis zum nächsten Sync – und Git beschreibt nicht mehr die Wirklichkeit.'];
  else meldung = ['ok', `Synced und Healthy: Der Cluster entspricht Commit ${z.synchronisiert}.`];

  return (
    <Rahmen titel="GitOps: Controller gleicht Git und Cluster ab" symbol="🔁">
      <div className={styles.raster}>
        <Knoepfe titel="Auto-Sync" optionen={[[true, 'an'], [false, 'aus']]} wert={autoSync} setze={setAutoSync} />
        <Knoepfe titel="Self-Heal" optionen={[[true, 'an'], [false, 'aus']]} wert={selfHeal} setze={setSelfHeal} />
        <Knoepfe titel="Prune" optionen={[[true, 'an'], [false, 'aus']]} wert={prune} setze={setPrune} />
      </div>

      <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.6rem', margin: '0.5rem 0'}}>
        <div style={kasten}>
          <div className={styles.label}>📦 Git-Repository (Sollzustand)</div>
          <div style={{display: 'flex', flexWrap: 'wrap', gap: '0.3rem', margin: '0.4rem 0'}}>
            <button type="button" className={knopf + 'button--primary'} onClick={() => setZ(commit(z, {version: naechsteVersion}, `Version ${naechsteVersion}`))}>Commit: {naechsteVersion}</button>
            <button type="button" className={knopf + 'button--primary'} onClick={() => setZ(commit(z, {version: 'v3'}, 'Version v3 (Fehler im Code)'))}>Commit: v3 (fehlerhaft)</button>
            <button type="button" className={knopf + 'button--primary'} onClick={() => setZ(commit(z, {replikas: k.spec.replikas === 3 ? 5 : 3}, `Replikas ${k.spec.replikas === 3 ? 5 : 3}`))}>Commit: Replikas {k.spec.replikas === 3 ? 5 : 3}</button>
            <button type="button" className={knopf + 'button--primary'} disabled={!k.spec.ressourcen.includes('ConfigMap')} onClick={() => setZ(commit(z, {entferne: 'ConfigMap'}, 'ConfigMap entfernt'))}>Commit: ConfigMap löschen</button>
            <button type="button" className={knopf + 'button--primary'} onClick={() => setZ(commit(z, {gueltig: false}, 'Tippfehler im YAML'))}>Commit: kaputtes YAML</button>
            <button type="button" className={knopf + 'button--warning'} disabled={z.commits.length < 2} onClick={() => setZ(revert(z))}>git revert</button>
          </div>
          <ol reversed style={{fontSize: 13, margin: 0, paddingLeft: '1.6rem', maxHeight: 150, overflowY: 'auto'}}>
            {[...z.commits].reverse().slice(0, 6).map((c) => (
              <li key={c.nr} value={c.nr} style={{fontWeight: c.nr === k.nr ? 700 : 400}}>
                {c.nachricht}{c.nr === z.synchronisiert ? ' ✔ im Cluster' : ''}{c.nr === z.fehlgeschlagen ? ' ✖ Sync fehlgeschlagen' : ''}
              </li>
            ))}
          </ol>
        </div>

        <div style={kasten}>
          <div className={styles.label}>☸️ Cluster (Istzustand)</div>
          <div style={{margin: '0.4rem 0'}}>
            <Abzeichen text={s.sync} farbe={s.sync === 'Synced' ? FARBEN.gruen : FARBEN.orange} />
            <Abzeichen text={s.health} farbe={s.health === 'Healthy' ? FARBEN.gruen : FARBEN.rot} />
          </div>
          <Pods version={z.cluster.version} replikas={z.cluster.replikas} />
          <div className={styles.klein}>Ressourcen: {z.cluster.ressourcen.join(', ')}</div>
          <div style={{display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginTop: '0.4rem'}}>
            <button type="button" className={knopf + 'button--secondary'} onClick={() => setZ(kubectl(z, {replikas: 1}, 'kubectl scale --replicas=1'))}>kubectl scale 1</button>
            <button type="button" className={knopf + 'button--secondary'} onClick={() => setZ(kubectl(z, {version: 'v2-hotfix'}, 'kubectl set image … v2-hotfix'))}>kubectl set image hotfix</button>
            <button type="button" className={knopf + 'button--secondary'} onClick={() => setZ(kubectl(z, {hinzu: 'Debug-Pod'}, 'kubectl run debug'))}>kubectl run debug</button>
          </div>
        </div>
      </div>

      <div style={{display: 'flex', flexWrap: 'wrap', gap: '0.4rem', margin: '0.4rem 0'}}>
        <button type="button" className={knopf + 'button--success'} onClick={() => setZ(sync(z, {prune}, 'Manueller Sync'))}>Jetzt synchronisieren</button>
        <button type="button" className={knopf + 'button--secondary'} onClick={() => setLaeuft(!laeuft)}>{laeuft ? 'Zeit anhalten' : 'Zeit laufen lassen'}</button>
        <button type="button" className={knopf + 'button--secondary'} disabled={laeuft} onClick={() => setZ(takt(z, opt))}>Ein Takt</button>
        <button type="button" className={knopf + 'button--secondary'} onClick={() => setZ(start())}>Zurücksetzen</button>
      </div>

      <div className={styles.ergebnis}>
        <Meldung zustand={meldung[0]}>{meldung[1]}</Meldung>
        {s.unterschiede.length > 0 && (
          <table style={{width: '100%', fontSize: 13}}>
            <thead><tr><th>Unterschied</th><th>Git (Soll)</th><th>Cluster (Ist)</th></tr></thead>
            <tbody>
              {s.unterschiede.map((d) => <tr key={d.feld}><td>{d.feld}</td><td>{String(d.soll)}</td><td>{String(d.ist)}</td></tr>)}
            </tbody>
          </table>
        )}
        <div className={styles.klein} style={{marginTop: '0.4rem'}}>
          <strong>Protokoll (Takt {z.takt})</strong>
          <ul style={{margin: 0}}>
            {[...z.ereignisse].reverse().slice(0, 5).map(([t, text], i) => <li key={`${t}-${i}`}>Takt {t}: {text}</li>)}
          </ul>
        </div>
      </div>
      <p className={styles.klein}>
        Vereinfachtes Modell eines GitOps-Controllers wie Argo CD oder Flux: Git wird alle 3 Takte abgefragt (in der
        Praxis etwa alle 3 Minuten oder sofort per Webhook). Self-Heal reagiert auf Änderungen im Cluster, Prune löscht
        Ressourcen, die nicht mehr in Git stehen.
      </p>
    </Rahmen>
  );
}
