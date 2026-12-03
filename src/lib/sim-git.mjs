/*
 * Git-Simulation: ein kleines, unveränderliches Modell eines Repositorys.
 * Commits, Branches, HEAD; Operationen commit, branch, switch, merge, rebase.
 * Jede Operation liefert {zustand, befehl, ausgabe} – oder wirft einen Fehler mit Git-ähnlicher Meldung.
 */

function hash(text) {
  let h = 2166136261;
  for (const c of text) {
    h ^= c.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0').slice(0, 7);
}

export function startZustand() {
  let z = {commits: {}, reihenfolge: [], branches: {main: null}, head: 'main', zaehler: 0, spuren: {main: 0}};
  z = commit(z, 'Projekt anlegen').zustand;
  z = commit(z, 'Startseite').zustand;
  return z;
}

function neuerCommit(z, nachricht, eltern, spur) {
  const zaehler = z.zaehler + 1;
  const id = hash(`${zaehler}:${nachricht}:${eltern.join(',')}`);
  const c = {id, nachricht, eltern, spur, nr: zaehler};
  return {z: {...z, zaehler, commits: {...z.commits, [id]: c}, reihenfolge: [...z.reihenfolge, id]}, id};
}

export function commit(z, nachricht) {
  const eltern = z.branches[z.head] ? [z.branches[z.head]] : [];
  const {z: z2, id} = neuerCommit(z, nachricht, eltern, z.spuren[z.head]);
  return {
    zustand: {...z2, branches: {...z2.branches, [z.head]: id}},
    befehl: `git commit -m "${nachricht}"`,
    ausgabe: `[${z.head} ${id}] ${nachricht}`,
  };
}

export function branch(z, name) {
  if (!/^[a-z0-9][a-z0-9/_-]*$/i.test(name)) throw new Error(`fatal: '${name}' ist kein gültiger Branch-Name`);
  if (name in z.branches) throw new Error(`fatal: a branch named '${name}' already exists`);
  const spur = Math.max(...Object.values(z.spuren)) + 1;
  return {
    zustand: {...z, branches: {...z.branches, [name]: z.branches[z.head]}, spuren: {...z.spuren, [name]: spur}, head: name},
    befehl: `git switch -c ${name}`,
    ausgabe: `Switched to a new branch '${name}'`,
  };
}

export function wechsle(z, name) {
  if (!(name in z.branches)) throw new Error(`fatal: invalid reference: ${name}`);
  if (name === z.head) return {zustand: z, befehl: `git switch ${name}`, ausgabe: `Already on '${name}'`};
  return {zustand: {...z, head: name}, befehl: `git switch ${name}`, ausgabe: `Switched to branch '${name}'`};
}

/** Alle Vorfahren eines Commits einschließlich ihm selbst. */
export function vorfahren(z, id) {
  const gesehen = new Set();
  const stapel = id ? [id] : [];
  while (stapel.length) {
    const c = stapel.pop();
    if (gesehen.has(c)) continue;
    gesehen.add(c);
    stapel.push(...z.commits[c].eltern);
  }
  return gesehen;
}

/** Jüngster gemeinsamer Vorfahre (merge-base). */
export function mergeBasis(z, a, b) {
  const va = vorfahren(z, a);
  const gemeinsam = [...vorfahren(z, b)].filter((c) => va.has(c));
  return gemeinsam.sort((x, y) => z.commits[y].nr - z.commits[x].nr)[0] ?? null;
}

export function merge(z, name) {
  if (!(name in z.branches)) throw new Error(`merge: ${name} - not something we can merge`);
  if (name === z.head) throw new Error('Ein Branch kann nicht mit sich selbst zusammengeführt werden');
  const ziel = z.branches[name];
  const aktuell = z.branches[z.head];
  const befehl = `git merge ${name}`;
  if (vorfahren(z, aktuell).has(ziel)) return {zustand: z, befehl, ausgabe: 'Already up to date.', art: 'nichts'};
  if (vorfahren(z, ziel).has(aktuell)) {
    return {
      zustand: {...z, branches: {...z.branches, [z.head]: ziel}},
      befehl,
      ausgabe: `Updating ${aktuell}..${ziel}\nFast-forward`,
      art: 'fast-forward',
    };
  }
  const {z: z2, id} = neuerCommit(z, `Merge branch '${name}' into ${z.head}`, [aktuell, ziel], z.spuren[z.head]);
  return {
    zustand: {...z2, branches: {...z2.branches, [z.head]: id}},
    befehl,
    ausgabe: `Merge made by the 'ort' strategy.\n[${z.head} ${id}] Merge branch '${name}' into ${z.head}`,
    art: 'merge-commit',
  };
}

/** Commits des aktuellen Branches, die nicht in `basis` enthalten sind – älteste zuerst. */
export function eigeneCommits(z, von, basis) {
  const ausgeschlossen = vorfahren(z, basis);
  return [...vorfahren(z, von)].filter((c) => !ausgeschlossen.has(c)).sort((x, y) => z.commits[x].nr - z.commits[y].nr);
}

export function rebase(z, name) {
  if (!(name in z.branches)) throw new Error(`fatal: invalid upstream '${name}'`);
  if (name === z.head) throw new Error('Ein Branch kann nicht auf sich selbst rebased werden');
  const ziel = z.branches[name];
  const aktuell = z.branches[z.head];
  const befehl = `git rebase ${name}`;
  if (vorfahren(z, aktuell).has(ziel)) return {zustand: z, befehl, ausgabe: `Current branch ${z.head} is up to date.`, alt: []};
  const eigene = eigeneCommits(z, aktuell, ziel).filter((c) => z.commits[c].eltern.length === 1);
  let zustand = z;
  let spitze = ziel;
  for (const c of eigene) {
    const {z: z2, id} = neuerCommit(zustand, z.commits[c].nachricht, [spitze], z.spuren[z.head]);
    zustand = {...z2, commits: {...z2.commits, [id]: {...z2.commits[id], kopieVon: c}}};
    spitze = id;
  }
  return {
    zustand: {...zustand, branches: {...zustand.branches, [z.head]: spitze}},
    befehl,
    ausgabe: `Successfully rebased and updated refs/heads/${z.head}.`,
    alt: eigene,
  };
}

/** Commits, die von keinem Branch mehr erreichbar sind (z. B. die Originale nach einem Rebase). */
export function unerreichbar(z) {
  const erreichbar = new Set();
  for (const spitze of Object.values(z.branches)) for (const c of vorfahren(z, spitze)) erreichbar.add(c);
  return new Set(z.reihenfolge.filter((c) => !erreichbar.has(c)));
}

/** git log --oneline des aktuellen Branches. */
export function log(z) {
  return [...vorfahren(z, z.branches[z.head])]
    .sort((a, b) => z.commits[b].nr - z.commits[a].nr)
    .map((c) => `${c} ${z.commits[c].nachricht}`);
}
