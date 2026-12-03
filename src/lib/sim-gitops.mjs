/*
 * GitOps-Simulation: Ein Controller (wie Argo CD oder Flux) gleicht den Cluster mit dem Git-Repository ab.
 * Vereinfachtes Modell: Git enthält den Sollzustand (Version, Replikas, Ressourcen), der Cluster den Istzustand.
 * Optionen wie bei Argo CD: automatischer Sync, Self-Heal (Drift zurückdrehen) und Prune (Überzähliges löschen).
 */

export const RESSOURCEN = ['Deployment', 'Service', 'ConfigMap'];
export const DEFEKTE_VERSIONEN = ['v3'];

const kopie = (x) => JSON.parse(JSON.stringify(x));

/** Ausgangszustand: ein Commit mit v1, der Cluster ist synchron. */
export function start() {
  const spec = {version: 'v1', replikas: 3, ressourcen: [...RESSOURCEN], gueltig: true};
  return {
    takt: 0,
    commits: [{nr: 1, nachricht: 'Erste Version', spec}],
    cluster: {version: 'v1', replikas: 3, ressourcen: [...RESSOURCEN]},
    synchronisiert: 1, // Nummer des zuletzt angewendeten Commits
    ereignisse: [[0, 'Cluster aus Commit 1 aufgebaut']],
  };
}

export const kopf = (z) => z.commits[z.commits.length - 1];

function notiere(z, text) {
  z.ereignisse = [...z.ereignisse, [z.takt, text]].slice(-12);
}

/** Neuer Commit im Git-Repository. aenderung: {version}, {replikas}, {entferne}, {hinzu}, {gueltig: false}. */
export function commit(z0, aenderung, nachricht) {
  const z = kopie(z0);
  const alt = kopf(z).spec;
  const spec = {...kopie(alt), gueltig: true};
  if (aenderung.version) spec.version = aenderung.version;
  if (aenderung.replikas) spec.replikas = aenderung.replikas;
  if (aenderung.entferne) spec.ressourcen = spec.ressourcen.filter((r) => r !== aenderung.entferne);
  if (aenderung.hinzu && !spec.ressourcen.includes(aenderung.hinzu)) spec.ressourcen = [...spec.ressourcen, aenderung.hinzu];
  if (aenderung.gueltig === false) spec.gueltig = false;
  const nr = kopf(z).nr + 1;
  z.commits.push({nr, nachricht, spec});
  notiere(z, `Commit ${nr}: ${nachricht}`);
  return z;
}

/** git revert des letzten Commits: neuer Commit mit dem Sollzustand davor. Geschichte bleibt erhalten. */
export function revert(z0) {
  if (z0.commits.length < 2) return z0;
  const z = kopie(z0);
  const vorher = z.commits[z.commits.length - 2].spec;
  const nr = kopf(z).nr + 1;
  z.commits.push({nr, nachricht: `Revert von Commit ${nr - 1}`, spec: kopie(vorher)});
  notiere(z, `Commit ${nr}: Revert von Commit ${nr - 1}`);
  return z;
}

/** Änderung direkt im Cluster (kubectl) – erzeugt Drift gegenüber Git. */
export function kubectl(z0, aenderung, befehl) {
  const z = kopie(z0);
  if (aenderung.replikas) z.cluster.replikas = aenderung.replikas;
  if (aenderung.version) z.cluster.version = aenderung.version;
  if (aenderung.hinzu && !z.cluster.ressourcen.includes(aenderung.hinzu)) z.cluster.ressourcen.push(aenderung.hinzu);
  notiere(z, `Von Hand im Cluster: ${befehl}`);
  return z;
}

/** Unterschiede zwischen Soll (Git) und Ist (Cluster). */
export function unterschiede(z) {
  const soll = kopf(z).spec;
  const ist = z.cluster;
  const d = [];
  if (!soll.gueltig) return [{feld: 'Manifest', soll: 'gültiges YAML', ist: 'Fehler beim Rendern'}];
  if (soll.version !== ist.version) d.push({feld: 'Image-Version', soll: soll.version, ist: ist.version});
  if (soll.replikas !== ist.replikas) d.push({feld: 'Replikas', soll: soll.replikas, ist: ist.replikas});
  for (const r of soll.ressourcen) if (!ist.ressourcen.includes(r)) d.push({feld: r, soll: 'vorhanden', ist: 'fehlt'});
  for (const r of ist.ressourcen) if (!soll.ressourcen.includes(r)) d.push({feld: r, soll: 'nicht in Git', ist: 'vorhanden', ueberzaehlig: true});
  return d;
}

export function status(z) {
  const d = unterschiede(z);
  const sync = d.length === 0 ? 'Synced' : 'OutOfSync';
  const health = DEFEKTE_VERSIONEN.includes(z.cluster.version) || !z.cluster.ressourcen.includes('Deployment') ? 'Degraded' : 'Healthy';
  return {sync, health, unterschiede: d};
}

/** Sync: Sollzustand anwenden. Ohne Prune bleiben überzählige Ressourcen stehen. */
export function sync(z0, {prune = false} = {}, grund = 'Sync') {
  const z = kopie(z0);
  const k = kopf(z);
  if (!k.spec.gueltig) {
    notiere(z, `${grund} fehlgeschlagen: Manifest in Commit ${k.nr} ungültig – Cluster bleibt unverändert`);
    z.fehlgeschlagen = k.nr;
    return z;
  }
  const soll = k.spec;
  z.cluster.version = soll.version;
  z.cluster.replikas = soll.replikas;
  const bleiben = prune ? [] : z.cluster.ressourcen.filter((r) => !soll.ressourcen.includes(r));
  z.cluster.ressourcen = [...soll.ressourcen, ...bleiben];
  z.synchronisiert = k.nr;
  z.fehlgeschlagen = null;
  const rest = bleiben.length ? ` (ohne Prune bleibt stehen: ${bleiben.join(', ')})` : '';
  notiere(z, `${grund}: Commit ${k.nr} angewendet${rest}`);
  return z;
}

/**
 * Ein Zeitschritt. Git wird alle `intervall` Takte abgefragt (Polling); mit Self-Heal wird Drift
 * sofort zurückgedreht. Ohne autoSync passiert nichts automatisch.
 */
export function takt(z0, {autoSync = true, selfHeal = false, prune = false, intervall = 3} = {}) {
  let z = kopie(z0);
  z.takt += 1;
  if (!autoSync) return z;
  const k = kopf(z);
  const neuerCommit = k.nr !== z.synchronisiert && k.nr !== z.fehlgeschlagen;
  if (neuerCommit && z.takt % intervall === 0) return sync(z, {prune}, 'Auto-Sync nach neuem Commit');
  const drift = k.nr === z.synchronisiert && unterschiede(z).some((d) => !d.ueberzaehlig || prune);
  if (selfHeal && drift) return sync(z, {prune}, 'Self-Heal');
  return z;
}
