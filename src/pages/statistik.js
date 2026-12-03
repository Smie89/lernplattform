import React, {useEffect, useState} from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import clsx from 'clsx';
import {ladeFortschritt, ladeAktivitaet, istFaellig, plan} from '@site/src/components/Quiz/fortschritt';
import {ALLE_FRAGEN} from '@site/src/components/Quiz/alleFragen';
import {statistik, aktivitaetVerlauf, serie} from '@site/src/lib/lernstatistik.mjs';
import styles from './lernen.module.css';

const HILFEN = {istFaellig, stufe: (e) => plan(e)?.stufe ?? 0};
const prozent = (x) => (x === null || x === undefined ? '–' : `${Math.round(x * 100)} %`);

function Kennzahl({wert, text}) {
  return (
    <div className={styles.kennzahl}>
      <span className={styles.kennzahlWert}>{wert}</span>
      <span className={styles.kennzahlText}>{text}</span>
    </div>
  );
}

function Balken({wert, gesamt, quote}) {
  const anteil = gesamt ? wert / gesamt : 0;
  const farbe = quote === null ? 'var(--ifm-color-emphasis-500)' : quote >= 0.8 ? 'var(--ifm-color-success)' : quote >= 0.6 ? 'var(--ifm-color-warning)' : 'var(--ifm-color-danger)';
  return (
    <span className={styles.balken} title={`${wert} von ${gesamt} beantwortet`}>
      <span style={{width: `${Math.round(anteil * 100)}%`, background: farbe}} />
    </span>
  );
}

function Aktivitaet({verlauf}) {
  const max = Math.max(5, ...verlauf.map((t) => t.gesamt));
  const B = 560;
  const H = 120;
  const breite = B / verlauf.length;
  return (
    <svg viewBox={`0 0 ${B} ${H + 18}`} className={styles.aktivitaet} role="img" aria-label="Beantwortete Fragen der letzten 28 Tage">
      {verlauf.map((t, i) => {
        const hR = (t.richtig / max) * H;
        const hF = (t.falsch / max) * H;
        const x = i * breite + 2;
        const tag = new Date(`${t.tag}T12:00:00`);
        return (
          <g key={t.tag}>
            <title>{`${tag.toLocaleDateString('de-DE', {weekday: 'short', day: 'numeric', month: 'short'})}: ${t.richtig} richtig, ${t.falsch} falsch`}</title>
            <rect x={x} y={H - hR} width={breite - 4} height={hR} fill="var(--ifm-color-success)" rx="2" />
            <rect x={x} y={H - hR - hF} width={breite - 4} height={hF} fill="var(--ifm-color-danger)" rx="2" />
            {t.gesamt === 0 && <rect x={x} y={H - 2} width={breite - 4} height={2} fill="var(--ifm-color-emphasis-300)" />}
            {(i % 7 === 6 || i === verlauf.length - 1) && (
              <text x={i === verlauf.length - 1 ? x + breite - 4 : x + (breite - 4) / 2} y={H + 14} fontSize="10" textAnchor={i === verlauf.length - 1 ? 'end' : 'middle'} fill="currentColor">
                {i === verlauf.length - 1 ? 'heute' : tag.toLocaleDateString('de-DE', {day: 'numeric', month: 'numeric'})}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export default function Statistik() {
  const [daten, setDaten] = useState(null);

  useEffect(() => {
    const fortschritt = ladeFortschritt();
    const aktivitaet = ladeAktivitaet();
    setDaten({s: statistik(ALLE_FRAGEN, fortschritt, HILFEN), verlauf: aktivitaetVerlauf(aktivitaet), serie: serie(aktivitaet)});
  }, []);

  let inhalt;
  if (!daten) inhalt = <p>Lade deinen Lernstand …</p>;
  else if (daten.s.gesamt.beantwortet === 0)
    inhalt = (
      <p>
        Noch keine Fragen beantwortet. Starte mit den Quizfragen am Ende einer Lektion, mit{' '}
        <Link to="/wiederholen">🔁 Wiederholen</Link> oder <Link to="/karteikarten">🗂️ Karteikarten</Link> – danach siehst du
        hier, wo du stehst.
      </p>
    );
  else {
    const {s, verlauf} = daten;
    const lektionenJeBereich = (bereich) => s.lektionen.filter((l) => l.bereich === bereich);
    inhalt = (
      <>
        <div className={styles.kennzahlen}>
          <Kennzahl wert={`${s.gesamt.beantwortet} / ${s.gesamt.gesamt}`} text="Fragen beantwortet" />
          <Kennzahl wert={prozent(s.gesamt.quote)} text="aller Antworten richtig" />
          <Kennzahl wert={s.gesamt.sicher} text="sicher (3× in Folge richtig)" />
          <Kennzahl wert={s.gesamt.faellig} text="heute fällig" />
          <Kennzahl wert={`${daten.serie} ${daten.serie === 1 ? 'Tag' : 'Tage'}`} text="Lernserie" />
        </div>

        <h2>Letzte 28 Tage</h2>
        <Aktivitaet verlauf={verlauf} />
        <p className={styles.klein}>
          <span style={{color: 'var(--ifm-color-success)'}}>■</span> richtig · <span style={{color: 'var(--ifm-color-danger)'}}>■</span> falsch ·
          {' '}{verlauf.reduce((n, t) => n + t.gesamt, 0)} Antworten in 28 Tagen (gezählt seit Einführung der Statistik)
        </p>

        <h2>Schwachstellen</h2>
        {s.schwacheLektionen.length === 0 ? (
          <p>Keine Lektion unter 80 % – oder noch zu wenige Antworten (mindestens 3 Fragen je Lektion). 👍</p>
        ) : (
          <table className={styles.tabelle}>
            <thead>
              <tr><th>Lektion</th><th>richtig</th><th>zuletzt falsch</th><th /></tr>
            </thead>
            <tbody>
              {s.schwacheLektionen.slice(0, 8).map((l) => (
                <tr key={l.seite}>
                  <td>
                    <Link to={l.seite}>{l.name}</Link>
                    <div className={styles.klein}>{l.bereich}</div>
                  </td>
                  <td>{prozent(l.quote)}</td>
                  <td>{l.zuletztFalsch}</td>
                  <td>
                    <Link to={`/karteikarten?lektion=${encodeURIComponent(l.seite)}&auswahl=alle`}>🗂️ üben</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {s.schwacheThemen.length > 0 && (
          <>
            <h3>Themen mit den meisten Fehlern</h3>
            <div className={styles.begriffe}>
              {s.schwacheThemen.slice(0, 12).map((t) => (
                <span key={t.name} title={`${t.richtig} richtig, ${t.falsch} falsch`}>
                  {t.name} · {prozent(t.quote)}
                </span>
              ))}
            </div>
          </>
        )}

        {s.schwierigste.length > 0 && (
          <>
            <h3>Deine schwierigsten Fragen</h3>
            <ol className={styles.schwierig}>
              {s.schwierigste.slice(0, 10).map(({frage, falsch, richtig, zuletztRichtig}) => (
                <li key={frage.id}>
                  {frage.frage}
                  <div className={styles.klein}>
                    {falsch}× falsch, {richtig}× richtig{zuletztRichtig ? ', zuletzt richtig ✔' : ''} ·{' '}
                    <Link to={frage.artikel?.startsWith('#') ? frage.seite + frage.artikel : frage.seite}>{frage.lektion}</Link>
                  </div>
                </li>
              ))}
            </ol>
          </>
        )}

        <h2>Fortschritt je Bereich</h2>
        {s.bereiche.map((b) => (
          <details key={b.name} className={styles.bereich}>
            <summary>
              <span className={styles.bereichName}>{b.name}</span>
              <Balken wert={b.beantwortet} gesamt={b.gesamt} quote={b.quote} />
              <span className={styles.bereichZahl}>
                {b.beantwortet}/{b.gesamt} · {prozent(b.quote)}
              </span>
            </summary>
            <table className={styles.tabelle}>
              <thead>
                <tr><th>Lektion</th><th>beantwortet</th><th>richtig</th><th>sicher</th><th>fällig</th></tr>
              </thead>
              <tbody>
                {lektionenJeBereich(b.name).map((l) => (
                  <tr key={l.seite}>
                    <td><Link to={l.seite}>{l.name}</Link></td>
                    <td>{l.beantwortet}/{l.gesamt}</td>
                    <td>{prozent(l.quote)}</td>
                    <td>{l.sicher}</td>
                    <td>{l.faellig}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        ))}
      </>
    );
  }

  return (
    <Layout title="Lernstatistik" description="Lernfortschritt je Bereich und Lektion, Schwachstellen und Lernserie">
      <main className={clsx('container', 'margin-vert--lg', styles.seite)}>
        <h1>📊 Lernstatistik</h1>
        <p>Alles wird nur in diesem Browser berechnet und gespeichert.</p>
        {inhalt}
        <p className={styles.fuss}>
          <Link to="/wiederholen">🔁 Wiederholen</Link> · <Link to="/karteikarten">🗂️ Karteikarten</Link> ·{' '}
          <Link to="/fortschritt">💾 Fortschritt übertragen</Link>
        </p>
      </main>
    </Layout>
  );
}
