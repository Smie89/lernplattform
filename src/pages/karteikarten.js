import React, {useEffect, useMemo, useState} from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import clsx from 'clsx';
import {ladeFortschritt, istFaellig, speichereErgebnis} from '@site/src/components/Quiz/fortschritt';
import {ALLE_FRAGEN, BEREICHE, lektionenVon, zufaellig} from '@site/src/components/Quiz/alleFragen';
import {vorderseite, rueckseite} from '@site/src/lib/lernstatistik.mjs';
import quizStyles from '@site/src/components/Quiz/styles.module.css';
import styles from './lernen.module.css';

const AUSWAHL = [
  ['faellig', 'heute fällig'],
  ['falsch', 'zuletzt falsch'],
  ['neu', 'noch nie beantwortet'],
  ['alle', 'alle'],
];

function Zusatz({zusatz}) {
  if (!zusatz) return null;
  if (zusatz.art === 'code' || (zusatz.art === 'lueckentext' && zusatz.code)) return <pre className={styles.code}>{zusatz.text}</pre>;
  if (zusatz.art === 'lueckentext') return <p className={styles.luecke}>{zusatz.text}</p>;
  if (zusatz.art === 'optionen')
    return (
      <ul className={styles.optionen}>
        {zusatz.eintraege.map((e) => <li key={e}>{e}</li>)}
      </ul>
    );
  return (
    <div className={styles.begriffe}>
      {zusatz.eintraege.map((e) => <span key={e}>{e}</span>)}
    </div>
  );
}

function Rueckseite({frage}) {
  const r = rueckseite(frage);
  let inhalt;
  if (r.art === 'text') inhalt = <p className={styles.antwortText}>{r.text}</p>;
  else if (r.art === 'liste')
    inhalt = (
      <ul className={styles.antwortListe}>
        {r.eintraege.map((e) => <li key={e}>✔ {e}</li>)}
      </ul>
    );
  else if (r.art === 'nummeriert')
    inhalt = (
      <ol className={styles.antwortListe}>
        {r.eintraege.map((e) => <li key={e}>{e}</li>)}
      </ol>
    );
  else if (r.art === 'paare')
    inhalt = (
      <table className={styles.paare}>
        <tbody>
          {r.paare.map(([a, b]) => (
            <tr key={a}><td>{a}</td><td>→</td><td>{b}</td></tr>
          ))}
        </tbody>
      </table>
    );
  else if (r.art === 'lueckentext') {
    const Huelle = r.code ? 'pre' : 'p';
    inhalt = (
      <Huelle className={r.code ? styles.code : styles.luecke}>
        {r.teile.map((teil, i) => (
          <React.Fragment key={i}>
            {teil}
            {i < r.luecken.length && <mark className={styles.markiert}>{r.luecken[i]}</mark>}
          </React.Fragment>
        ))}
      </Huelle>
    );
  } else if (r.art === 'code')
    inhalt = (
      <pre className={styles.code}>
        {r.zeilen.map((z, i) => (
          <div key={i} className={r.markiert.includes(i) ? styles.fehlerZeile : undefined}>
            {r.markiert.includes(i) ? '✘ ' : '  '}
            {z || ' '}
          </div>
        ))}
      </pre>
    );
  const ziel = frage.artikel?.startsWith('#') && frage.seite ? frage.seite + frage.artikel : frage.artikel;
  return (
    <div className={styles.rueckseite}>
      {inhalt}
      {frage.erklaerung && <p className={styles.erklaerung}>{frage.erklaerung}</p>}
      {ziel && <Link to={ziel}>📖 Im Artikel nachlesen</Link>}
    </div>
  );
}

export default function Karteikarten() {
  const [fortschritt, setFortschritt] = useState(null);
  const [bereich, setBereich] = useState('');
  const [lektion, setLektion] = useState('');
  const [auswahl, setAuswahl] = useState('faellig');
  const [anzahl, setAnzahl] = useState(20);
  const [stapel, setStapel] = useState(null); // {karten, nr, offen, gewusst: [], nichtGewusst: []}

  useEffect(() => {
    if (!stapel) setFortschritt(ladeFortschritt());
  }, [stapel]);

  // Aufruf aus der Lernstatistik: /karteikarten?lektion=/lernen/…&auswahl=alle
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const seite = p.get('lektion');
    const treffer = seite && ALLE_FRAGEN.find((f) => f.seite === seite);
    if (treffer) {
      setBereich(treffer.bereich);
      setLektion(seite);
    }
    if (AUSWAHL.some(([k]) => k === p.get('auswahl'))) setAuswahl(p.get('auswahl'));
  }, []);

  const kandidaten = useMemo(() => {
    if (!fortschritt) return [];
    const jetzt = new Date();
    return ALLE_FRAGEN.filter((f) => (!bereich || f.bereich === bereich) && (!lektion || f.seite === lektion)).filter((f) => {
      const e = fortschritt[f.id];
      if (auswahl === 'faellig') return istFaellig(e, jetzt);
      if (auswahl === 'falsch') return e && !e.zuletztRichtig;
      if (auswahl === 'neu') return !e;
      return true;
    });
  }, [fortschritt, bereich, lektion, auswahl]);

  const starte = (karten) => {
    setStapel({karten, nr: 0, offen: false, gewusst: [], nichtGewusst: []});
    window.scrollTo({top: 0});
  };

  const bewerten = (gewusst) => {
    const karte = stapel.karten[stapel.nr];
    speichereErgebnis(karte.id, gewusst);
    setStapel({
      ...stapel,
      nr: stapel.nr + 1,
      offen: false,
      gewusst: gewusst ? [...stapel.gewusst, karte] : stapel.gewusst,
      nichtGewusst: gewusst ? stapel.nichtGewusst : [...stapel.nichtGewusst, karte],
    });
  };

  // Tastatur: Leertaste aufdecken, 1 / ← nicht gewusst, 2 / → gewusst
  useEffect(() => {
    if (!stapel || stapel.nr >= stapel.karten.length) return undefined;
    const taste = (e) => {
      if (e.target.closest?.('input, select, textarea')) return;
      if (!stapel.offen && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        setStapel({...stapel, offen: true});
      } else if (stapel.offen && (e.key === '1' || e.key === 'ArrowLeft')) bewerten(false);
      else if (stapel.offen && (e.key === '2' || e.key === 'ArrowRight')) bewerten(true);
    };
    window.addEventListener('keydown', taste);
    return () => window.removeEventListener('keydown', taste);
  });

  let inhalt;
  if (!stapel) {
    inhalt = (
      <>
        <p>
          Karteikarten fragen ohne Antwortauswahl ab: Lies die Frage, überlege dir die Antwort, decke auf und bewerte dich
          ehrlich. Das Ergebnis fließt in denselben Wiederholungsplan wie die Quizfragen.
        </p>
        <div className={styles.filterzeile}>
          <label>
            Bereich
            <select className={quizStyles.auswahlfeld} value={bereich} onChange={(e) => { setBereich(e.target.value); setLektion(''); }}>
              <option value="">Alle Bereiche</option>
              {BEREICHE.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </label>
          {bereich && (
            <label>
              Lektion
              <select className={quizStyles.auswahlfeld} value={lektion} onChange={(e) => setLektion(e.target.value)}>
                <option value="">Alle Lektionen</option>
                {lektionenVon(bereich).map((l) => <option key={l.seite} value={l.seite}>{l.lektion}</option>)}
              </select>
            </label>
          )}
          <label>
            Karten
            <select className={quizStyles.auswahlfeld} value={auswahl} onChange={(e) => setAuswahl(e.target.value)}>
              {AUSWAHL.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
            </select>
          </label>
          <label>
            Anzahl
            <select className={quizStyles.auswahlfeld} value={anzahl} onChange={(e) => setAnzahl(Number(e.target.value))}>
              {[10, 20, 50].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        </div>
        {!fortschritt ? (
          <p>Lade deinen Lernstand …</p>
        ) : (
          <div className={quizStyles.aktionen}>
            <button
              className={clsx(quizStyles.knopf, quizStyles.primaer)}
              disabled={kandidaten.length === 0}
              onClick={() => starte(zufaellig(kandidaten, anzahl))}>
              {kandidaten.length === 0 ? 'Keine passenden Karten' : `${Math.min(anzahl, kandidaten.length)} Karten starten`}
            </button>
            <span className={styles.klein}>{kandidaten.length} passende Karten</span>
          </div>
        )}
        <p className={styles.klein}>
          Tastatur: <kbd>Leertaste</kbd> aufdecken, <kbd>1</kbd> oder <kbd>←</kbd> nicht gewusst, <kbd>2</kbd> oder{' '}
          <kbd>→</kbd> gewusst.
        </p>
      </>
    );
  } else if (stapel.nr >= stapel.karten.length) {
    const n = stapel.karten.length;
    inhalt = (
      <section className={styles.karte}>
        <h2>Stapel geschafft</h2>
        <p className={styles.antwortText}>
          {stapel.gewusst.length} von {n} gewusst ({Math.round((stapel.gewusst.length / n) * 100)} %)
        </p>
        {stapel.nichtGewusst.length > 0 && (
          <>
            <p>Noch nicht sicher:</p>
            <ul>
              {stapel.nichtGewusst.map((f) => <li key={f.id}>{f.frage}</li>)}
            </ul>
          </>
        )}
        <div className={quizStyles.aktionen}>
          {stapel.nichtGewusst.length > 0 && (
            <button className={clsx(quizStyles.knopf, quizStyles.primaer)} onClick={() => starte(zufaellig(stapel.nichtGewusst))}>
              Nicht gewusste wiederholen ({stapel.nichtGewusst.length})
            </button>
          )}
          <button className={quizStyles.knopf} onClick={() => setStapel(null)}>
            Neuer Stapel
          </button>
          <Link className={quizStyles.knopf} to="/statistik">📊 Lernstatistik</Link>
        </div>
      </section>
    );
  } else {
    const karte = stapel.karten[stapel.nr];
    const v = vorderseite(karte);
    inhalt = (
      <section className={styles.karte} aria-live="polite">
        <div className={styles.kartenkopf}>
          <span>{karte.bereich} · {karte.lektion}</span>
          <span>Karte {stapel.nr + 1} / {stapel.karten.length}</span>
        </div>
        <p className={styles.kartenfrage}>{v.frage}</p>
        <Zusatz zusatz={v.zusatz} />
        {!stapel.offen ? (
          <div className={quizStyles.aktionen}>
            <button className={clsx(quizStyles.knopf, quizStyles.primaer)} onClick={() => setStapel({...stapel, offen: true})}>
              Antwort zeigen
            </button>
          </div>
        ) : (
          <>
            <Rueckseite frage={karte} />
            <div className={quizStyles.aktionen}>
              <button className={clsx(quizStyles.knopf, styles.nichtGewusst)} onClick={() => bewerten(false)}>
                ✘ Nicht gewusst
              </button>
              <button className={clsx(quizStyles.knopf, styles.gewusst)} onClick={() => bewerten(true)}>
                ✔ Gewusst
              </button>
            </div>
          </>
        )}
      </section>
    );
  }

  return (
    <Layout title="Karteikarten" description="Fragen aus allen Lektionen als Karteikarten wiederholen">
      <main className={clsx('container', 'margin-vert--lg', styles.seite)}>
        <h1>🗂️ Karteikarten</h1>
        {inhalt}
        <p className={styles.fuss}>
          <Link to="/wiederholen">🔁 Wiederholen</Link> · <Link to="/statistik">📊 Lernstatistik</Link>
        </p>
      </main>
    </Layout>
  );
}
