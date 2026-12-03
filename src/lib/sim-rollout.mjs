/*
 * Rolling-Update-Simulation: Wie ersetzt ein Kubernetes-Deployment seine Pods?
 * Vereinfachtes Modell des Deployment-Controllers mit maxSurge, maxUnavailable,
 * Readiness-Verzögerung, begrenzter Knotenkapazität und Recreate-Strategie.
 */

export const FORTSCHRITTS_FRIST = 8; // Takte ohne Fortschritt bis ProgressDeadlineExceeded

/** Ausgangszustand: replikas bereite Pods der Version v1, gleichmäßig auf die Knoten verteilt. */
export function start({replikas, knoten, plaetze}) {
  const pods = [];
  for (let i = 0; i < replikas; i += 1) {
    pods.push({id: i + 1, version: 'v1', zustand: 'bereit', alter: 99, knoten: null});
  }
  const z = {takt: 0, ziel: 'v1', naechsteId: replikas + 1, pods, verlauf: [[0, replikas]], letzterFortschritt: 0, knoten, plaetze};
  verteile(z);
  return z;
}

export function pruefeEinstellungen({replikas, maxSurge, maxUnavailable, strategie}) {
  if (strategie === 'Recreate') return null;
  if (maxSurge === 0 && maxUnavailable === 0) return 'maxSurge und maxUnavailable dürfen nicht beide 0 sein – Kubernetes lehnt das Deployment ab, weil es nie vorankäme.';
  if (maxUnavailable > replikas) return 'maxUnavailable ist größer als die Zahl der Replikas.';
  return null;
}

function belegung(z) {
  const b = Array.from({length: z.knoten}, () => 0);
  for (const p of z.pods) if (p.knoten !== null) b[p.knoten] += 1;
  return b;
}

/** Scheduler: wartende Pods auf den Knoten mit den meisten freien Plätzen setzen. */
function verteile(z) {
  for (const p of z.pods) {
    if (p.knoten !== null || p.zustand === 'beendet') continue;
    const b = belegung(z);
    let bester = -1;
    for (let k = 0; k < z.knoten; k += 1) if (b[k] < z.plaetze && (bester < 0 || b[k] < b[bester])) bester = k;
    if (bester >= 0) {
      p.knoten = bester;
      if (p.zustand === 'pending') {
        p.zustand = 'startet';
        p.alter = 0;
      }
    } else {
      p.zustand = 'pending';
    }
  }
}

const aktivePods = (z) => z.pods.filter((p) => p.zustand !== 'beendet');
const istBereit = (p) => p.zustand === 'bereit';

export function bereite(z) {
  return z.pods.filter(istBereit).length;
}

/** Neue Version (oder Rollback) anstoßen. */
export function rollout(z, version) {
  return {...z, ziel: version, letzterFortschritt: z.takt, pods: z.pods.map((p) => ({...p}))};
}

/**
 * Ein Takt des Controllers.
 * e: {replikas, maxSurge, maxUnavailable, strategie, readiness (Takte bis bereit), defekt (v2 wird nie bereit)}
 */
export function schritt(alt, e) {
  const z = {...alt, takt: alt.takt + 1, pods: alt.pods.filter((p) => p.zustand !== 'beendet').map((p) => ({...p}))};
  const vorher = signatur(alt);

  // 1. Laufende Pods altern, Readiness-Probe auswerten
  for (const p of z.pods) {
    if (p.zustand !== 'startet' && p.zustand !== 'defekt') continue;
    p.alter += 1;
    if (p.alter >= e.readiness) p.zustand = e.defekt && p.version === 'v2' ? 'defekt' : 'bereit';
  }

  const neu = () => aktivePods(z).filter((p) => p.version === z.ziel);
  const alte = () => aktivePods(z).filter((p) => p.version !== z.ziel);
  const anlegen = (anzahl) => {
    for (let i = 0; i < anzahl; i += 1) {
      z.pods.push({id: z.naechsteId, version: z.ziel, zustand: 'pending', alter: 0, knoten: null});
      z.naechsteId += 1;
    }
    verteile(z);
  };
  const beenden = (liste) => {
    for (const p of liste) {
      p.zustand = 'beendet';
      p.knoten = null;
    }
  };

  if (e.strategie === 'Recreate') {
    if (alte().length > 0) beenden(alte());
    else anlegen(Math.max(0, e.replikas - neu().length));
  } else {
    // 2. Hochskalieren: höchstens replikas + maxSurge Pods insgesamt
    const platz = e.replikas + e.maxSurge - aktivePods(z).length;
    anlegen(Math.max(0, Math.min(platz, e.replikas - neu().length)));

    // 3. Herunterskalieren: zuerst kaputte alte Pods, dann so viele, dass mindestens replikas - maxUnavailable bereit bleiben
    const minVerfuegbar = e.replikas - e.maxUnavailable;
    const neuNichtBereit = neu().filter((p) => !istBereit(p)).length;
    let darfWeg = aktivePods(z).length - minVerfuegbar - neuNichtBereit;
    const reihenfolge = [...alte()].sort((a, b) => Number(istBereit(a)) - Number(istBereit(b)));
    const weg = [];
    for (const p of reihenfolge) {
      if (!istBereit(p)) weg.push(p);
      else if (darfWeg > 0) {
        weg.push(p);
        darfWeg -= 1;
      }
    }
    beenden(weg);
    // Zu viele neue Pods (z. B. nach Verkleinern) abbauen
    const ueber = neu().length - e.replikas;
    if (ueber > 0) beenden(neu().slice(0, ueber));
  }
  verteile(z);

  if (signatur(z) !== vorher) z.letzterFortschritt = z.takt;
  z.verlauf = [...alt.verlauf, [z.takt, bereite(z)]];
  return z;
}

function signatur(z) {
  return z.pods
    .filter((p) => p.zustand !== 'beendet')
    .map((p) => `${p.id}${p.zustand}`)
    .join(',');
}

/** Zusammenfassung des Zustands für die Anzeige. */
export function status(z, e) {
  const aktiv = aktivePods(z);
  const neu = aktiv.filter((p) => p.version === z.ziel);
  const fertig = aktiv.length === e.replikas && neu.length === e.replikas && neu.every(istBereit);
  const minBereit = Math.min(...z.verlauf.map(([, y]) => y));
  const steckt = !fertig && z.takt - z.letzterFortschritt >= FORTSCHRITTS_FRIST;
  return {
    fertig,
    steckt,
    bereit: bereite(z),
    gesamt: aktiv.length,
    pending: aktiv.filter((p) => p.zustand === 'pending').length,
    defekt: aktiv.filter((p) => p.zustand === 'defekt').length,
    neuBereit: neu.filter(istBereit).length,
    minBereit,
    ausfall: minBereit === 0,
  };
}

/** Komplett durchlaufen lassen (für Tests). */
export function simuliere(e, {knoten = 3, plaetze = 4, maxTakte = 60} = {}) {
  let z = rollout(start({replikas: e.replikas, knoten, plaetze}), 'v2');
  for (let i = 0; i < maxTakte; i += 1) {
    z = schritt(z, e);
    const s = status(z, e);
    if (s.fertig || s.steckt) return {z, s};
  }
  return {z, s: status(z, e)};
}
