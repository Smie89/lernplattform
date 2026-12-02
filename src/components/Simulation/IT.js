import React, {useState} from 'react';
import {
  subnetz, imSelbenNetz, bitsZuOktal, bitsZuText, oktalZuBits, chmodSymbolisch, wahrscheinlichkeiten, topP, ziehe, fehlerbudget,
} from '@site/src/lib/sim-it.mjs';
import {Rahmen, Schieber, Feld, Meldung, Knoepfe, FARBEN, zahl, styles} from './Bausteine';

/*
 * Simulationen in Netzwerke, Linux, KI und Observability:
 *   <SubnetzRechner />     IPv4, Präfix, Binärdarstellung, gleiches Netz?
 *   <RechteRechner />      rwx ↔ oktal ↔ chmod symbolisch
 *   <TemperaturSim />      nächstes Token mit Temperatur und Top-p
 *   <FehlerbudgetRechner/> SLO, Fehlerbudget, Burn-Rate
 */

// ---------- Subnetze ----------

function BinaerZeile({titel, bits, praefix}) {
  let index = 0;
  return (
    <div style={{fontFamily: 'var(--ifm-font-family-monospace)', fontSize: '0.8rem', whiteSpace: 'nowrap'}}>
      <span style={{display: 'inline-block', minWidth: '4.5rem'}}>{titel}</span>
      {[...bits].map((b, i) => {
        if (b === '.') return <span key={i}>.</span>;
        const netz = index < praefix;
        index += 1;
        return (
          <span key={i} style={{color: netz ? FARBEN.blau : FARBEN.orange, fontWeight: netz ? 700 : 400}}>{b}</span>
        );
      })}
    </div>
  );
}

export function SubnetzRechner() {
  const [ip, setIp] = useState('192.168.10.37');
  const [praefix, setPraefix] = useState(26);
  const [ip2, setIp2] = useState('192.168.10.70');
  let s;
  let fehler;
  try {
    s = subnetz(ip, praefix);
  } catch (e) {
    fehler = e.message;
  }
  let gleich = null;
  try {
    if (s && ip2.trim()) gleich = imSelbenNetz(ip, ip2, praefix);
  } catch {
    gleich = 'ungültig';
  }

  return (
    <Rahmen titel="Subnetz-Rechner" symbol="🌐">
      <div className={styles.raster}>
        <Feld label="IPv4-Adresse">
          <input type="text" value={ip} onChange={(e) => setIp(e.target.value)} spellCheck="false" />
        </Feld>
        <Schieber label="Präfix" wert={praefix} setze={setPraefix} min={8} max={32} anzeige={`/${praefix}`} />
      </div>
      {fehler ? <p className={styles.fehler}>{fehler}</p> : (
        <>
          <div style={{overflowX: 'auto', margin: '0.75rem 0'}}>
            <BinaerZeile titel="Adresse" bits={s.binaer.adresse} praefix={praefix} />
            <BinaerZeile titel="Maske" bits={s.binaer.maske} praefix={praefix} />
            <div className={styles.klein}>
              <span style={{color: FARBEN.blau, fontWeight: 700}}>{praefix} Bit Netz</span> ·{' '}
              <span style={{color: FARBEN.orange}}>{32 - praefix} Bit Host</span> → 2<sup>{32 - praefix}</sup> = {s.adressen.toLocaleString('de-DE')} Adressen
            </div>
          </div>
          <div style={{overflowX: 'auto'}}>
            <table style={{fontSize: '0.9rem'}}>
              <tbody>
                <tr><th>Netz</th><td><code>{s.netz}</code></td></tr>
                <tr><th>Maske</th><td><code>{s.maske}</code></td></tr>
                <tr><th>Erster Host</th><td><code>{s.erster}</code></td></tr>
                <tr><th>Letzter Host</th><td><code>{s.letzter}</code></td></tr>
                <tr><th>Broadcast</th><td><code>{praefix >= 31 ? '– (Sonderfall)' : s.broadcast}</code></td></tr>
                <tr><th>Nutzbare Hosts</th><td>{s.hosts.toLocaleString('de-DE')}</td></tr>
                <tr><th>Bereich</th><td>{s.privat ? 'privat (RFC 1918)' : 'öffentlich bzw. kein privater Bereich'}</td></tr>
              </tbody>
            </table>
          </div>
          <div className={styles.ergebnis}>
            <Feld label="Zweite Adresse – im selben Netz?">
              <input type="text" value={ip2} onChange={(e) => setIp2(e.target.value)} spellCheck="false" />
            </Feld>
            {gleich === 'ungültig' ? <p className={styles.fehler}>Die zweite Adresse ist ungültig.</p>
              : gleich === true ? <Meldung>Ja – beide liegen in <code>{s.netz}</code> und können direkt miteinander sprechen.</Meldung>
                : gleich === false ? <Meldung zustand="warnung">Nein – bei /{praefix} liegt die zweite Adresse in einem anderen Netz. Der Weg führt über ein Gateway (Router).</Meldung>
                  : null}
          </div>
        </>
      )}
    </Rahmen>
  );
}

// ---------- Linux-Rechte ----------

const GRUPPEN = ['Besitzer (u)', 'Gruppe (g)', 'Andere (o)'];

export function RechteRechner() {
  const [bits, setBits] = useState(oktalZuBits('644'));
  const [oktalEingabe, setOktalEingabe] = useState('644');
  const [ausdruck, setAusdruck] = useState('u+x');
  const [fehler, setFehler] = useState('');
  const oktal = bitsZuOktal(bits);
  const text = bitsZuText(bits);

  const setze = (neu) => {
    setBits(neu);
    setOktalEingabe(bitsZuOktal(neu));
    setFehler('');
  };

  let hinweis = null;
  if (bits[7]) hinweis = <Meldung zustand="gefahr">Alle anderen dürfen schreiben – {oktal === '777' ? '777 ist fast nie richtig' : 'fast nie gewollt'}.</Meldung>;
  else if (oktal === '600') hinweis = <Meldung>Typisch für private Dateien und SSH-Schlüssel: Nur der Besitzer darf lesen und schreiben.</Meldung>;
  else if (oktal === '755') hinweis = <Meldung>Typisch für Skripte und Verzeichnisse: Alle dürfen ausführen, nur der Besitzer ändern.</Meldung>;
  else if (oktal === '644') hinweis = <Meldung>Typisch für normale Dateien: Alle lesen, nur der Besitzer schreibt.</Meldung>;
  else if (!bits[2] && (bits[5] || bits[8])) hinweis = <Meldung zustand="warnung">Ungewöhnlich: Andere dürfen ausführen, der Besitzer selbst nicht.</Meldung>;

  return (
    <Rahmen titel="Rechte-Rechner" symbol="🐧">
      <div style={{overflowX: 'auto'}}>
        <table style={{fontSize: '0.9rem', margin: '0 auto'}}>
          <thead><tr><th /><th>r (4)</th><th>w (2)</th><th>x (1)</th><th>Ziffer</th></tr></thead>
          <tbody>
            {GRUPPEN.map((g, gi) => (
              <tr key={g}>
                <th style={{textAlign: 'left'}}>{g}</th>
                {[0, 1, 2].map((r) => (
                  <td key={r} style={{textAlign: 'center'}}>
                    <input
                      type="checkbox"
                      aria-label={`${g} ${'rwx'[r]}`}
                      checked={bits[gi * 3 + r]}
                      onChange={(e) => setze(bits.map((b, k) => (k === gi * 3 + r ? e.target.checked : b)))}
                    />
                  </td>
                ))}
                <td style={{textAlign: 'center', fontWeight: 700}}>{oktal[gi]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <pre style={{fontSize: '0.85rem', margin: '0.6rem 0'}}>
        {`$ ls -l skript.sh\n-${text} 1 anna entwickler 1204 Dez  2 10:15 skript.sh\n\n$ chmod ${oktal} skript.sh`}
      </pre>
      <div className={styles.raster}>
        <Feld label="Oktal eingeben">
          <input
            type="text"
            inputMode="numeric"
            maxLength={3}
            value={oktalEingabe}
            onChange={(e) => {
              setOktalEingabe(e.target.value);
              try { setBits(oktalZuBits(e.target.value)); setFehler(''); } catch (err) { setFehler(err.message); }
            }}
          />
        </Feld>
        <Feld label="chmod symbolisch anwenden">
          <input type="text" value={ausdruck} onChange={(e) => setAusdruck(e.target.value)} spellCheck="false" />
          <button
            type="button"
            className="button button--primary button--sm"
            onClick={() => { try { setze(chmodSymbolisch(bits, ausdruck)); } catch (err) { setFehler(err.message); } }}
          >
            anwenden
          </button>
        </Feld>
      </div>
      <div className={styles.ergebnis}>
        {fehler ? <p className={styles.fehler}>{fehler}</p> : hinweis}
        <p className={styles.klein}>Probiere: <code>go-w</code>, <code>a+x</code>, <code>u=rw,go=</code>, <code>o-r</code>.</p>
      </div>
    </Rahmen>
  );
}

// ---------- LLM: Temperatur ----------

const TOKENS = [
  ['heiß', 3.0], ['kalt', 2.3], ['lecker', 2.0], ['fertig', 1.5], ['stark', 0.9], ['alle', 0.5], ['grün', -1.0], ['Datenbank', -3.0],
];

export function TemperaturSim() {
  const [temperatur, setTemperatur] = useState(1);
  const [p, setP] = useState(1);
  const [gezogen, setGezogen] = useState([]);
  const roh = wahrscheinlichkeiten(TOKENS.map((t) => t[1]), temperatur);
  const w = p < 1 ? topP(roh, p) : roh;
  const ziehen = () => setGezogen(Array.from({length: 10}, () => TOKENS[ziehe(w, Math.random())][0]));
  const anzahl = w.filter((x) => x > 0.0005).length;

  return (
    <Rahmen titel="Das nächste Token ziehen" symbol="🎲">
      <p style={{fontSize: '1.05rem', textAlign: 'center'}}>„Der Kaffee ist <strong>…</strong>“</p>
      <div className={styles.raster}>
        <Schieber label="Temperatur" wert={temperatur} setze={(v) => { setTemperatur(v); setGezogen([]); }} min={0} max={2} schritt={0.1} anzeige={zahl(temperatur, 1)} />
        <Schieber label="Top-p" wert={p} setze={(v) => { setP(v); setGezogen([]); }} min={0.1} max={1} schritt={0.05} anzeige={zahl(p, 2)} />
      </div>
      <div style={{margin: '0.75rem 0'}}>
        {TOKENS.map(([name], i) => (
          <div key={name} style={{display: 'grid', gridTemplateColumns: '5.5rem 1fr 3.5rem', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem'}}>
            <span style={{textAlign: 'right', opacity: w[i] > 0 ? 1 : 0.45}}>{name}</span>
            <div style={{background: 'var(--ifm-color-emphasis-200)', height: 14, borderRadius: 4, overflow: 'hidden'}}>
              <div style={{width: `${w[i] * 100}%`, height: '100%', background: i === 0 ? FARBEN.blau : FARBEN.orange, transition: 'width 0.25s'}} />
            </div>
            <span style={{fontVariantNumeric: 'tabular-nums'}}>{zahl(w[i] * 100, 1)} %</span>
          </div>
        ))}
      </div>
      <button type="button" className="button button--primary button--sm" onClick={ziehen}>10-mal dieselbe Frage stellen</button>
      {gezogen.length > 0 && <p style={{marginTop: '0.5rem'}}>{gezogen.map((t, i) => <span key={i} className="badge badge--secondary" style={{margin: '0.15rem'}}>{t}</span>)}</p>}
      <div className={styles.ergebnis}>
        {temperatur === 0 ? (
          <Meldung zustand="neutral">Temperatur 0: Es wird immer das wahrscheinlichste Token genommen („greedy“) – die Antwort ist reproduzierbar.</Meldung>
        ) : temperatur >= 1.5 ? (
          <Meldung zustand="warnung">Hohe Temperatur: Auch unpassende Tokens wie „grün“ oder „Datenbank“ bekommen spürbare Chancen – kreativ, aber fehleranfällig.</Meldung>
        ) : (
          <Meldung zustand="neutral">Es kommen {anzahl} Tokens in Frage. Die Temperatur teilt die Rohwerte (Logits) vor der Softmax – kleiner macht die Verteilung spitzer, größer flacher. Top-p schneidet den unwahrscheinlichen Rest ab.</Meldung>
        )}
      </div>
    </Rahmen>
  );
}

// ---------- Fehlerbudget ----------

const dauerText = (minuten) => {
  if (minuten < 60) return `${zahl(minuten, 1)} min`;
  const h = Math.floor(minuten / 60);
  return `${h} h ${Math.round(minuten - h * 60)} min`;
};

export function FehlerbudgetRechner() {
  const [slo, setSlo] = useState(99.5);
  const [zeitraum, setZeitraum] = useState(30);
  const [anfragen, setAnfragen] = useState(100000);
  const [fehlerrate, setFehlerrate] = useState(0.5);
  const [verbraucht, setVerbraucht] = useState(40);
  const b = fehlerbudget({slo, zeitraum, anfragenProTag: anfragen, fehlerrate, verbraucht});

  let meldung;
  if (b.burnRate >= 14.4) meldung = <Meldung zustand="gefahr">Burn-Rate {zahl(b.burnRate, 1)}: Das Budget ist in {dauerText(b.tageBisLeer * 24 * 60)} weg – sofort alarmieren und eingreifen.</Meldung>;
  else if (b.burnRate > 1) meldung = <Meldung zustand="warnung">Burn-Rate {zahl(b.burnRate, 1)}: Das Restbudget reicht noch {zahl(b.tageBisLeer, 1)} Tage – weniger als der Rest des Zeitraums. Stabilität vor neuen Features.</Meldung>;
  else if (b.burnRate > 0) meldung = <Meldung>Burn-Rate {zahl(b.burnRate, 2)}: Das Restbudget reicht bei diesem Tempo noch {zahl(b.tageBisLeer, 0)} Tage. Das Team darf mutig ausliefern.</Meldung>;
  else meldung = <Meldung>Keine Fehler – das Budget wird nicht angetastet.</Meldung>;

  return (
    <Rahmen titel="Fehlerbudget-Rechner" symbol="📉">
      <Knoepfe titel="SLO" wert={slo} setze={setSlo} optionen={[99, 99.5, 99.9, 99.95, 99.99].map((s) => [s, `${zahl(s, s % 1 === 0 ? 0 : String(s).split('.')[1].length)} %`])} />
      <Knoepfe titel="Zeitraum" wert={zeitraum} setze={setZeitraum} optionen={[[7, '7 Tage'], [28, '28 Tage'], [30, '30 Tage'], [90, '90 Tage']]} />
      <div className={styles.raster}>
        <Feld label="Anfragen pro Tag">
          <input type="number" min="1" step="1000" value={anfragen} onChange={(e) => setAnfragen(Math.max(1, Number(e.target.value)))} />
        </Feld>
        <Schieber label="Aktuelle Fehlerrate" wert={fehlerrate} setze={setFehlerrate} min={0} max={10} schritt={0.05} anzeige={`${zahl(fehlerrate, 2)} %`} />
        <Schieber label="Bisher verbraucht" wert={verbraucht} setze={setVerbraucht} min={0} max={100} anzeige={`${verbraucht} %`} />
      </div>
      <div className={styles.ergebnis}>
        <p>
          Fehlerbudget: <strong>{zahl(100 - slo, 2)} %</strong> = <strong>{dauerText(b.budgetMinuten)}</strong> Ausfallzeit bzw.{' '}
          <strong>{Math.round(b.budgetAnfragen).toLocaleString('de-DE')}</strong> fehlerhafte Anfragen in {zeitraum} Tagen.
        </p>
        <div style={{background: 'var(--ifm-color-emphasis-200)', height: 16, borderRadius: 8, overflow: 'hidden', margin: '0.4rem 0'}}>
          <div style={{width: `${verbraucht}%`, height: '100%', background: verbraucht > 80 ? FARBEN.rot : verbraucht > 50 ? FARBEN.orange : FARBEN.gruen}} />
        </div>
        <p className={styles.klein}>Noch übrig: {Math.round(b.restAnfragen).toLocaleString('de-DE')} fehlerhafte Anfragen.</p>
        {meldung}
        <p className={styles.klein}>Burn-Rate = aktuelle Fehlerrate ÷ erlaubte Fehlerrate. Bei 1 ist das Budget genau am Ende des Zeitraums aufgebraucht; ab 14,4 sind 2 % eines 30-Tage-Budgets in einer Stunde weg – eine übliche Schwelle für sofortige Alarme.</p>
      </div>
    </Rahmen>
  );
}
