/*
 * Rechenkerne der Elektrotechnik-Simulationen. Getestet in scripts/sim-elektro.test.mjs.
 */

// ---------- Wechselstrom: RLC-Reihenschaltung ----------

/** r in Ω, l in mH, c in µF (0 = kein Kondensator), f in Hz, u in V */
export function rlcReihe({r, l, c, f, u}) {
  const w = 2 * Math.PI * f;
  const xl = w * l * 1e-3;
  const xc = c > 0 ? 1 / (w * c * 1e-6) : 0;
  const x = xl - xc;
  const z = Math.hypot(r, x);
  const i = z > 0 ? u / z : Infinity;
  const phi = (Math.atan2(x, r) * 180) / Math.PI;
  const f0 = c > 0 && l > 0 ? 1 / (2 * Math.PI * Math.sqrt(l * 1e-3 * c * 1e-6)) : null;
  const art = Math.abs(phi) < 1 ? 'ohmsch' : x > 0 ? 'induktiv' : 'kapazitiv';
  return {xl, xc, x, z, i, phi, cosPhi: z > 0 ? r / z : 1, ur: i * r, ul: i * xl, uc: i * xc, f0, art, p: i * i * r, q: i * i * x, s: u * i};
}

// ---------- Drehstrom: Neutralleiterunterbrechung ----------

const komplex = (betrag, grad) => [betrag * Math.cos((grad * Math.PI) / 180), betrag * Math.sin((grad * Math.PI) / 180)];
const betrag = ([a, b]) => Math.hypot(a, b);
export const PHASENWINKEL = [0, -120, 120];

/**
 * Ohmsche Lasten je Außenleiter als Bemessungsleistung bei 230 V (W). nIntakt: Neutralleiter verbunden?
 * Liefert die Spannung an jedem Strang, die Ströme, die tatsächliche Leistung und den N-Strom.
 */
export function drehstromLast({leistungen, nIntakt, u0 = 230}) {
  const g = leistungen.map((p) => p / (u0 * u0));
  const e = PHASENWINKEL.map((w) => komplex(u0, w));
  let stern = [0, 0];
  const summeG = g.reduce((a, b) => a + b, 0);
  if (!nIntakt && summeG > 0) {
    stern = [0, 1].map((k) => e.reduce((s, ek, i) => s + g[i] * ek[k], 0) / summeG);
  }
  const u = e.map((ek) => [ek[0] - stern[0], ek[1] - stern[1]]);
  const i = u.map((uk, k) => [g[k] * uk[0], g[k] * uk[1]]);
  const iN = nIntakt ? betrag(i.reduce((s, ik) => [s[0] + ik[0], s[1] + ik[1]], [0, 0])) : 0;
  return {
    spannungen: u.map(betrag),
    stroeme: i.map(betrag),
    leistungen: u.map((uk, k) => g[k] * betrag(uk) ** 2),
    iN,
    verschiebung: betrag(stern),
    sternpunkt: stern,
  };
}

// ---------- Regelungstechnik: Regelkreis ----------

/**
 * Sprungantwort eines Regelkreises. Sollwert springt bei t = 0 von 0 auf 1, zur Halbzeit greift eine
 * Störgröße (Stellgröße wirkt um `stoerung` schwächer, z. B. Fenster geöffnet).
 * strecke: {ks, t1, t2, tt} – PT2 mit Totzeit. regler: {art: 'P'|'PI'|'PID'|'Zweipunkt', kp, tn, tv, hysterese}
 */
export function regelkreis({strecke, regler, dauer = 120, dt = 0.02, ymax = 2, stoerung = 0.3}) {
  const {ks, t1, t2, tt} = strecke;
  const schritte = Math.round(dauer / dt);
  const puffer = new Array(Math.max(1, Math.round(tt / dt))).fill(0);
  let z1 = 0;
  let x = 0;
  let integral = 0;
  let xAlt = 0;
  let ein = false;
  const t = [];
  const xs = [];
  const ys = [];
  const w = 1;
  for (let n = 0; n <= schritte; n++) {
    const zeit = n * dt;
    const e = w - x;
    let y;
    if (regler.art === 'Zweipunkt') {
      const h = regler.hysterese / 2;
      if (x < w - h) ein = true;
      else if (x > w + h) ein = false;
      y = ein ? ymax : 0;
    } else {
      const p = regler.kp * e;
      const d = regler.art === 'PID' ? -regler.kp * regler.tv * ((x - xAlt) / dt) : 0;
      const ungebremst = p + integral + d;
      y = Math.min(ymax, Math.max(0, ungebremst));
      // I-Anteil nur weiterlaufen lassen, wenn die Stellgröße nicht in der Begrenzung hängt (Anti-Windup)
      if (regler.art !== 'P' && (y === ungebremst || (ungebremst > ymax && e < 0) || (ungebremst < 0 && e > 0))) {
        integral += (regler.kp / regler.tn) * e * dt;
      }
    }
    xAlt = x;
    // Strecke: Totzeit, dann zwei PT1-Glieder
    puffer.push(y - (zeit >= dauer / 2 ? stoerung : 0));
    const yVerzoegert = puffer.shift();
    z1 += ((ks * yVerzoegert - z1) / Math.max(t1, dt)) * dt;
    x += ((z1 - x) / Math.max(t2, dt)) * dt;
    if (n % 5 === 0) {
      t.push(zeit);
      xs.push(x);
      ys.push(y);
    }
  }
  return {t, x: xs, y: ys, kennwerte: kennwerte(t, xs, dauer / 2)};
}

function kennwerte(t, x, stoerZeit) {
  const ersteHaelfte = t.map((z, i) => [z, x[i]]).filter(([z]) => z < stoerZeit);
  const max = Math.max(...ersteHaelfte.map(([, v]) => v));
  const amEnde = ersteHaelfte[ersteHaelfte.length - 1][1];
  // Ausregelzeit: letzter Zeitpunkt außerhalb ±5 % um den Endwert der ersten Hälfte
  let ausregel = 0;
  for (const [z, v] of ersteHaelfte) if (Math.abs(v - amEnde) > 0.05) ausregel = z;
  const ruhig = ersteHaelfte.slice(-Math.floor(ersteHaelfte.length / 5));
  const schwankung = Math.max(...ruhig.map(([, v]) => v)) - Math.min(...ruhig.map(([, v]) => v));
  return {
    ueberschwingen: Math.max(0, (max - 1) * 100),
    bleibend: 1 - amEnde,
    ausregelzeit: ausregel,
    schwingt: schwankung > 0.05,
    endwertNachStoerung: x[x.length - 1],
  };
}

// ---------- Schutzmaßnahmen: Fehlerfälle im TN-S-System ----------

export const FEHLERFAELLE = {
  keiner: 'kein Fehler',
  koerperschluss: 'Körperschluss, PE in Ordnung',
  peOffen: 'Körperschluss, PE unterbrochen – Mensch fasst an',
  beruehrungL: 'Mensch berührt den Außenleiter',
  beruehrungLN: 'Mensch zwischen L und N',
  isolation: 'hochohmiger Isolationsfehler L–PE',
};

export const STANDORTE = {
  nass: {name: 'nasser Fliesenboden (Bad)', r: 200},
  beton: {name: 'Betonboden, Arbeitsschuhe', r: 3000},
  trocken: {name: 'trockener Holzboden', r: 50000},
};

const R_MENSCH = 1000; // Hand–Fuß bzw. Hand–Hand, grober Richtwert
const LS_FAKTOR = {B: 5, C: 10};

/** Wirkung eines Körperstroms bei Wechselstrom 50 Hz, stark vereinfacht (nach IEC 60479-1). */
export function koerperstromWirkung(i, abgeschaltetInMs) {
  const ma = i * 1000;
  if (ma < 0.5) return {stufe: 0, text: 'nicht spürbar'};
  if (ma < 10) return {stufe: 1, text: 'spürbar, Loslassen noch möglich'};
  if (abgeschaltetInMs !== null && abgeschaltetInMs <= 40) return {stufe: 2, text: 'Schlag, aber der RCD schaltet ab, bevor das Herz gefährdet ist'};
  if (ma < 30) return {stufe: 2, text: 'Muskelverkrampfung – Loslassen kann unmöglich werden'};
  return {stufe: 3, text: 'Herzkammerflimmern möglich – lebensgefährlich'};
}

/**
 * fehler: Schlüssel aus FEHLERFAELLE, zs in Ω, ls z. B. {char: 'B', in: 16}, rcd in mA (0 = keiner),
 * standort: Schlüssel aus STANDORTE, rIso in Ω.
 */
export function fehlerschutz({fehler, zs, ls, rcd, standort, rIso = 10000, u0 = 230}) {
  const netz = Math.min(0.3, zs / 3);
  const rPe = Math.max(0, (zs - netz) / 2);
  const rStand = STANDORTE[standort].r;
  const ia = LS_FAKTOR[ls.char] * ls.in;
  const rcdA = rcd / 1000;

  let fehlerstrom = 0; // Strom über die Fehlerstelle
  let differenz = 0; // was der RCD sieht
  let koerperstrom = 0;
  let ub = 0; // Spannung am Gehäuse gegen Erde
  let leiterSchluss = false; // Strom fließt über L/N bzw. PE niederohmig zurück
  switch (fehler) {
    case 'koerperschluss':
      fehlerstrom = u0 / zs;
      differenz = fehlerstrom;
      ub = fehlerstrom * rPe;
      koerperstrom = ub / (R_MENSCH + rStand);
      leiterSchluss = true;
      break;
    case 'peOffen':
    case 'beruehrungL':
      ub = fehler === 'peOffen' ? u0 : 0;
      koerperstrom = u0 / (R_MENSCH + rStand);
      fehlerstrom = koerperstrom;
      differenz = koerperstrom;
      break;
    case 'beruehrungLN':
      koerperstrom = u0 / R_MENSCH;
      fehlerstrom = koerperstrom;
      differenz = 0;
      break;
    case 'isolation':
      fehlerstrom = u0 / (rIso + zs);
      differenz = fehlerstrom;
      ub = fehlerstrom * rPe;
      break;
    default:
      break;
  }

  // LS: unverzögert ab Ia, thermisch ab 1,45 · In (dann zu langsam für 0,4 s)
  let lsAus = 'nein';
  if (leiterSchluss && fehlerstrom >= ia) lsAus = 'sofort';
  else if (leiterSchluss && fehlerstrom >= 1.45 * ls.in) lsAus = 'traege';

  let rcdAus = 'nein';
  if (rcd > 0 && differenz >= rcdA) rcdAus = 'ja';
  else if (rcd > 0 && differenz >= rcdA / 2) rcdAus = 'moeglich';

  const abschaltMs = lsAus === 'sofort' ? 10 : rcdAus === 'ja' ? 30 : null;
  const wirkung = koerperstromWirkung(koerperstrom, abschaltMs);

  let zustand = 'ok';
  let text = '';
  if (fehler === 'keiner') text = 'Kein Fehler: Hin- und Rückstrom sind gleich, kein Schutzorgan hat einen Grund auszulösen.';
  else if (fehler === 'koerperschluss') {
    if (lsAus === 'sofort') text = `Der Fehlerstrom von ${fmt(fehlerstrom)} A erreicht den Auslösestrom ${ia} A – der LS schaltet in Millisekunden ab. Bis dahin liegt das Gehäuse auf ${fmt(ub)} V.`;
    else if (rcdAus === 'ja') { zustand = 'warnung'; text = `Der LS ist zu langsam (${fmt(fehlerstrom)} A < ${ia} A), aber der RCD sieht den Fehlerstrom über PE und schaltet ab. Abschaltbedingung über den LS trotzdem nicht erfüllt – Zs zu hoch.`; }
    else { zustand = 'gefahr'; text = `Der Fehlerstrom von ${fmt(fehlerstrom)} A reicht nicht für die Schnellauslösung (${ia} A). Das Gehäuse liegt dauerhaft auf ${fmt(ub)} V – ohne RCD ist die Abschaltbedingung verletzt.`; }
  } else if (fehler === 'peOffen' || fehler === 'beruehrungL') {
    const wer = fehler === 'peOffen' ? 'Ohne Schutzleiter liegt das Gehäuse auf voller Spannung. Erst' : 'Bei direkter Berührung';
    if (rcdAus === 'ja') { zustand = 'warnung'; text = `${wer} fließen ${fmt(koerperstrom * 1000)} mA durch den Körper zur Erde. Der RCD erkennt den Differenzstrom und schaltet in etwa 30 ms ab – genau dafür ist der Zusatzschutz da.`; }
    else { zustand = koerperstrom > 0.01 ? 'gefahr' : 'warnung'; text = `${wer} fließen ${fmt(koerperstrom * 1000)} mA durch den Körper. Der LS merkt davon nichts${rcd ? `, und für den RCD mit ${rcd} mA ist das zu wenig` : ', und es gibt keinen RCD'}.`; }
  } else if (fehler === 'beruehrungLN') {
    zustand = 'gefahr';
    text = `Der Strom fließt über L in den Körper und über N zurück – für den RCD ist das ein ganz normaler Verbraucher, kein Differenzstrom. ${fmt(koerperstrom * 1000)} mA – kein Schutzorgan schaltet ab.`;
  } else if (fehler === 'isolation') {
    if (rcdAus === 'ja') { zustand = 'warnung'; text = `${fmt(fehlerstrom * 1000)} mA fließen über die schadhafte Isolierung zu PE. Der RCD löst aus – ein typischer Grund für „der RCD fliegt immer wieder raus“.`; }
    else if (rcdAus === 'moeglich') { zustand = 'warnung'; text = `${fmt(fehlerstrom * 1000)} mA Ableitstrom liegen zwischen 50 % und 100 % des Bemessungsdifferenzstroms – der RCD kann auslösen, muss aber nicht: sporadische Auslösungen.`; }
    else { text = `${fmt(fehlerstrom * 1000)} mA Ableitstrom: zu klein für jedes Schutzorgan. Finden lässt sich der Fehler nur mit der Isolationsmessung oder der Leckstromzange.`; zustand = 'warnung'; }
  }

  return {fehlerstrom, differenz, koerperstrom, ub, ia, lsAus, rcdAus, wirkung, zustand, text};
}

const fmt = (x) => {
  const a = Math.abs(x);
  const s = a >= 100 ? 0 : a >= 10 ? 1 : 2;
  return x.toFixed(s).replace('.', ',');
};

// ---------- Moderne Anlagen: Energiefluss über einen Tag ----------

export const JAHRESZEITEN = {
  sommer: {name: 'Sommer', auf: 5.5, unter: 21, spitze: 0.78},
  uebergang: {name: 'Frühjahr/Herbst', auf: 7, unter: 19, spitze: 0.6},
  winter: {name: 'Winter', auf: 8.25, unter: 16.5, spitze: 0.32},
};

/** PV-Leistung in kW zur Tageszeit t (h): Sinusbogen zwischen Sonnenauf- und -untergang. */
export function pvLeistung(t, kwp, jahreszeit, wetter = 1) {
  const j = JAHRESZEITEN[jahreszeit];
  if (t <= j.auf || t >= j.unter) return 0;
  return kwp * j.spitze * wetter * Math.sin((Math.PI * (t - j.auf)) / (j.unter - j.auf));
}

/** Haushaltslast in kW (ohne Auto): Grundlast plus Morgen-, Mittags- und Abendspitze; etwa 10 kWh am Tag. */
export function hausLast(t) {
  let p = 0.2;
  if (t >= 6.5 && t < 8) p += 1.0;
  if (t >= 11.5 && t < 13) p += 1.2;
  if (t >= 17.5 && t < 22) p += 0.5;
  return p;
}

/**
 * Energiefluss in Viertelstunden über 24 h.
 * speicher: Kapazität in kWh (0 = keiner), Lade-/Entladeleistung höchstens 4 kW, Wirkungsgrad je Richtung 95 %, Start 20 %.
 * auto: Energiebedarf in kWh; laden 'sofort' (ab 18 Uhr mit 11 kW) oder 'pv' (tagsüber nur mit Überschuss, mindestens 1,4 kW;
 * was bis 18 Uhr fehlt, wird danach mit 11 kW aus dem Netz nachgeladen).
 */
export function energiefluss({kwp, jahreszeit, wetter = 1, speicher = 0, auto = 0, laden = 'sofort', preis = 0.35, verguetung = 0.08}) {
  const dt = 0.25;
  const leistung = 4;
  const eta = 0.95;
  let soc = speicher * 0.2;
  let autoRest = auto;
  const verlauf = [];
  const summe = {pv: 0, verbrauch: 0, direkt: 0, ladung: 0, entladung: 0, einspeisung: 0, bezug: 0, auto: 0};
  for (let n = 0; n < 96; n++) {
    const t = n * dt + dt / 2;
    const pv = pvLeistung(t, kwp, jahreszeit, wetter);
    const haus = hausLast(t);
    let pAuto = 0;
    if (autoRest > 0) {
      if (laden === 'sofort' && t >= 18) pAuto = Math.min(11, autoRest / dt);
      if (laden === 'pv') {
        if (t < 18) {
          const ueberschuss = pv - haus;
          if (ueberschuss >= 1.4) pAuto = Math.min(11, ueberschuss, autoRest / dt);
        } else pAuto = Math.min(11, autoRest / dt);
      }
    }
    autoRest -= pAuto * dt;
    const last = haus + pAuto;
    const direkt = Math.min(pv, last);
    let rest = pv - direkt; // Überschuss
    let fehlt = last - direkt; // Defizit
    let laden_ = 0;
    let entladen = 0;
    if (speicher > 0 && rest > 0) {
      laden_ = Math.min(rest, leistung, (speicher - soc) / (eta * dt));
      soc += laden_ * eta * dt;
      rest -= laden_;
    }
    if (speicher > 0 && fehlt > 0) {
      entladen = Math.min(fehlt, leistung, (soc * eta) / dt);
      soc -= (entladen / eta) * dt;
      fehlt -= entladen;
    }
    verlauf.push({t, pv, haus, auto: pAuto, einspeisung: rest, bezug: fehlt, soc: speicher ? soc / speicher : 0});
    summe.pv += pv * dt;
    summe.verbrauch += last * dt;
    summe.auto += pAuto * dt;
    summe.direkt += direkt * dt;
    summe.ladung += laden_ * dt;
    summe.entladung += entladen * dt;
    summe.einspeisung += rest * dt;
    summe.bezug += fehlt * dt;
  }
  const eigenverbrauch = summe.direkt + summe.ladung;
  return {
    verlauf,
    summe,
    eigenverbrauchsquote: summe.pv > 0 ? eigenverbrauch / summe.pv : 0,
    autarkie: summe.verbrauch > 0 ? (summe.direkt + summe.entladung) / summe.verbrauch : 0,
    kosten: summe.bezug * preis - summe.einspeisung * verguetung,
    kostenOhnePv: summe.verbrauch * preis,
  };
}

// ---------- SPS: Selbsthaltung ----------

/**
 * Ein SPS-Zyklus der Selbsthaltung K1 := (S1 ODER K1) UND S0 UND NICHT F1.
 * Eingänge sind die Signale an der SPS (true = 24 V am Eingang).
 * Hardware: S0 Stop-Taster, S1 Start-Taster, F1 Motorschutz-Hilfskontakt.
 * stopAlsOeffner: S0 als Öffner verdrahtet (Signal 1 im Ruhezustand) – drahtbruchsicher.
 */
export function stopSignal({gedrueckt, drahtbruch, stopAlsOeffner}) {
  if (drahtbruch) return false;
  return stopAlsOeffner ? !gedrueckt : gedrueckt;
}

export function selbsthaltungZyklus({k1, s1, s0Signal, f1Ausgeloest, stopAlsOeffner}) {
  // Bei Öffner-Verdrahtung bedeutet Signal 1 "nicht gedrückt"; bei Schließer bedeutet Signal 1 "Stop gedrückt".
  const stopFrei = stopAlsOeffner ? s0Signal : !s0Signal;
  return (s1 || k1) && stopFrei && !f1Ausgeloest;
}
