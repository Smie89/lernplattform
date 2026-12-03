import React, {useState} from 'react';
import {Rahmen, Knoepfe, Meldung, FARBEN, styles} from './Bausteine';
import {startZustand, commit, branch, wechsle, merge, rebase, unerreichbar} from '../../lib/sim-git.mjs';

const SPUR_FARBEN = [FARBEN.blau, FARBEN.orange, FARBEN.gruen, FARBEN.lila, FARBEN.braun, FARBEN.rot];
const DX = 54;
const DY = 46;
const LINKS = 30;
const OBEN = 46;

function Graph({z}) {
  const verwaist = unerreichbar(z);
  const pos = {};
  z.reihenfolge.forEach((id, i) => {
    pos[id] = {x: LINKS + i * DX, y: OBEN + z.commits[id].spur * DY};
  });
  const maxSpur = Math.max(...z.reihenfolge.map((id) => z.commits[id].spur));
  const breite = Math.max(360, LINKS + z.reihenfolge.length * DX + 60);
  const hoehe = OBEN + maxSpur * DY + 40;
  const etiketten = {};
  for (const [name, spitze] of Object.entries(z.branches)) (etiketten[spitze] ??= []).push(name);

  return (
    <div style={{overflowX: 'auto'}}>
      <svg viewBox={`0 0 ${breite} ${hoehe}`} width={breite} height={hoehe} role="img" aria-label="Commit-Graph" style={{maxWidth: 'none'}}>
        {z.reihenfolge.flatMap((id) =>
          z.commits[id].eltern.map((e) => {
            const a = pos[e];
            const b = pos[id];
            const farbe = SPUR_FARBEN[z.commits[id].spur % SPUR_FARBEN.length];
            const d = a.y === b.y ? `M${a.x},${a.y} L${b.x},${b.y}` : `M${a.x},${a.y} C${a.x + DX * 0.6},${a.y} ${b.x - DX * 0.6},${b.y} ${b.x},${b.y}`;
            return <path key={`${e}-${id}`} d={d} fill="none" stroke={farbe} strokeWidth="2.5" opacity={verwaist.has(id) ? 0.35 : 1} strokeDasharray={verwaist.has(id) ? '4 4' : undefined} />;
          }),
        )}
        {z.reihenfolge.map((id) => {
          const c = z.commits[id];
          const {x, y} = pos[id];
          const farbe = SPUR_FARBEN[c.spur % SPUR_FARBEN.length];
          const alt = verwaist.has(id);
          return (
            <g key={id} opacity={alt ? 0.4 : 1}>
              <circle cx={x} cy={y} r={c.eltern.length > 1 ? 9 : 7} fill={c.eltern.length > 1 ? 'var(--ifm-background-color)' : farbe} stroke={farbe} strokeWidth="3" strokeDasharray={alt ? '3 2' : undefined}>
                <title>{`${id} ${c.nachricht}${c.kopieVon ? ` (Kopie von ${c.kopieVon})` : ''}${alt ? ' – von keinem Branch mehr erreichbar' : ''}`}</title>
              </circle>
              <text x={x} y={y + 22} fontSize="9" textAnchor="middle" fill="currentColor" fontFamily="monospace">{id.slice(0, 4)}</text>
              {(etiketten[id] ?? []).map((name, i) => (
                <text key={name} x={x} y={y - 13 - i * 12} fontSize="10.5" textAnchor="middle" fontWeight="700" fill={SPUR_FARBEN[z.spuren[name] % SPUR_FARBEN.length]}>
                  {z.head === name ? `HEAD → ${name}` : name}
                </text>
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

const ERKLAERUNG = {
  'fast-forward': ['ok', 'Fast-Forward: Der Ziel-Branch hatte keine eigenen neuen Commits. Git schiebt den Zeiger einfach nach vorn – kein Merge-Commit.'],
  'merge-commit': ['ok', 'Merge-Commit: Beide Linien hatten neue Commits. Der Merge-Commit (hohler Kreis) hat zwei Eltern und verbindet die Linien.'],
  nichts: ['neutral', 'Nichts zu tun – alle Commits sind schon enthalten.'],
  rebase: ['warnung', 'Rebase: Die eigenen Commits wurden auf die Spitze des Ziels neu angewendet – mit neuen IDs. Die Originale (blass, gestrichelt) hängt kein Branch mehr. Wer sie schon hatte (nach einem Push), bekommt Chaos. Ein Merge in main ist jetzt ein Fast-Forward.'],
};

export default function GitSimulator() {
  const [z, setZ] = useState(startZustand);
  const [verlauf, setVerlauf] = useState([]);
  const [meldung, setMeldung] = useState(null);
  const [nachricht, setNachricht] = useState('');
  const [neuerName, setNeuerName] = useState('');

  const fuehreAus = (f, art) => {
    try {
      const r = f(z);
      setZ(r.zustand);
      setVerlauf((v) => [...v.slice(-5), {befehl: r.befehl, ausgabe: r.ausgabe, fehler: false}]);
      const schluessel = art === 'rebase' ? (r.alt.length ? 'rebase' : 'nichts') : r.art;
      setMeldung(ERKLAERUNG[schluessel] ?? null);
    } catch (e) {
      setVerlauf((v) => [...v.slice(-5), {befehl: '', ausgabe: e.message, fehler: true}]);
      setMeldung(null);
    }
  };

  const andere = Object.keys(z.branches).filter((b) => b !== z.head);
  const vorschlagCommit = `Änderung ${z.zaehler + 1}`;
  const vorschlagBranch = `feature-${Object.keys(z.branches).length}`;

  return (
    <Rahmen titel="Git zum Anfassen" symbol="🌿">
      <Graph z={z} />

      <div style={{display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', margin: '0.5rem 0'}}>
        <input aria-label="Commit-Nachricht" placeholder={vorschlagCommit} value={nachricht} onChange={(e) => setNachricht(e.target.value)} style={{width: '11rem'}} />
        <button type="button" className="button button--primary button--sm" onClick={() => { fuehreAus((s) => commit(s, nachricht.trim() || vorschlagCommit)); setNachricht(''); }}>
          Commit
        </button>
        <input aria-label="Name des neuen Branches" placeholder={vorschlagBranch} value={neuerName} onChange={(e) => setNeuerName(e.target.value)} style={{width: '8rem'}} />
        <button type="button" className="button button--secondary button--sm" onClick={() => { fuehreAus((s) => branch(s, neuerName.trim() || vorschlagBranch)); setNeuerName(''); }}>
          Branch anlegen
        </button>
      </div>

      <Knoepfe titel="Aktueller Branch (git switch)" wert={z.head} setze={(b) => fuehreAus((s) => wechsle(s, b))} optionen={Object.keys(z.branches).map((b) => [b, b])} />

      {andere.length > 0 && (
        <div style={{display: 'flex', gap: '0.4rem', flexWrap: 'wrap', justifyContent: 'center', marginBottom: '0.5rem'}}>
          {andere.map((b) => (
            <button key={`m-${b}`} type="button" className="button button--outline button--success button--sm" onClick={() => fuehreAus((s) => merge(s, b))}>
              {b} in {z.head} mergen
            </button>
          ))}
          {andere.map((b) => (
            <button key={`r-${b}`} type="button" className="button button--outline button--warning button--sm" onClick={() => fuehreAus((s) => rebase(s, b), 'rebase')}>
              {z.head} auf {b} rebasen
            </button>
          ))}
        </div>
      )}

      <pre style={{fontSize: '0.78rem', minHeight: '3rem', marginBottom: '0.5rem'}} aria-live="polite">
        {verlauf.length === 0
          ? '$ # Leg einen Branch an, committe auf beiden Linien, dann merge oder rebase.'
          : verlauf.map((v, i) => (v.fehler ? `${v.ausgabe}\n` : `$ ${v.befehl}\n${v.ausgabe}\n`)).join('')}
      </pre>

      {meldung && <Meldung zustand={meldung[0]}>{meldung[1]}</Meldung>}

      <div style={{textAlign: 'center'}}>
        <button type="button" className="button button--link button--sm" onClick={() => { setZ(startZustand()); setVerlauf([]); setMeldung(null); }}>
          Zurücksetzen
        </button>
      </div>
      <p className={styles.klein}>Gefüllter Kreis: Commit · hohler Kreis: Merge-Commit · blass und gestrichelt: von keinem Branch mehr erreichbar. Fahr mit der Maus über einen Commit für Details.</p>
    </Rahmen>
  );
}
