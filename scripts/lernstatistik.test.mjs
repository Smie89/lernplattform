import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  statistik, rueckseite, vorderseite, aktivitaetErfassen, aktivitaetVerlauf, serie, aktivitaetZusammenfuehren, tagesSchluessel, quote,
} from '../src/lib/lernstatistik.mjs';

const hilfen = {
  istFaellig: (e, jetzt) => new Date(e.faellig) <= jetzt,
  stufe: (e) => e.stufe ?? 0,
};
const JETZT = new Date('2026-12-03T10:00:00');
const f = (id, bereich, lektion, tags = []) => ({id, bereich, lektion, seite: `/lernen/${lektion}`, tags, typ: 'single', frage: id, optionen: ['a', 'b'], richtig: [1]});
const FRAGEN = [
  f('a1', 'SQL', 'joins', ['sql', 'join']), f('a2', 'SQL', 'joins', ['sql', 'join']), f('a3', 'SQL', 'joins', ['sql']), f('a4', 'SQL', 'joins', ['sql']),
  f('b1', 'Linux', 'rechte', ['rechte']), f('b2', 'Linux', 'rechte', ['rechte']), f('b3', 'Linux', 'rechte', ['rechte']),
  f('c1', 'Linux', 'bash', ['bash']),
];
const FORTSCHRITT = {
  a1: {richtig: 3, falsch: 0, zuletztRichtig: true, stufe: 3, faellig: '2026-12-10T00:00:00'},
  a2: {richtig: 2, falsch: 1, zuletztRichtig: true, stufe: 2, faellig: '2026-12-01T00:00:00'},
  a3: {richtig: 1, falsch: 0, zuletztRichtig: true, stufe: 1, faellig: '2026-12-04T00:00:00'},
  b1: {richtig: 0, falsch: 3, zuletztRichtig: false, stufe: 0, faellig: '2026-12-02T00:00:00'},
  b2: {richtig: 1, falsch: 2, zuletztRichtig: false, stufe: 0, faellig: '2026-12-02T00:00:00'},
  b3: {richtig: 1, falsch: 1, zuletztRichtig: true, stufe: 1, faellig: '2026-12-04T00:00:00'},
};

test('Kennzahlen gesamt, je Bereich und je Lektion', () => {
  const s = statistik(FRAGEN, FORTSCHRITT, hilfen, JETZT);
  assert.equal(s.gesamt.gesamt, 8);
  assert.equal(s.gesamt.beantwortet, 6);
  assert.equal(s.gesamt.sicher, 1);
  assert.equal(s.gesamt.faellig, 3);
  const sql = s.bereiche.find((b) => b.name === 'SQL');
  assert.equal(sql.beantwortet, 3);
  assert.equal(sql.quote, 6 / 7);
  assert.equal(s.lektionen.length, 3);
});

test('Schwachstellen: nur bewertbare Lektionen unter 80 %, schwächste zuerst', () => {
  const s = statistik(FRAGEN, FORTSCHRITT, hilfen, JETZT);
  assert.deepEqual(s.schwacheLektionen.map((l) => l.seite), ['/lernen/rechte']);
  assert.equal(s.schwacheThemen[0].name, 'rechte');
  assert.ok(!s.schwacheThemen.some((t) => t.name === 'bash')); // nie beantwortet
});

test('schwierigste Fragen nach Zahl der Fehler', () => {
  const s = statistik(FRAGEN, FORTSCHRITT, hilfen, JETZT);
  assert.deepEqual(s.schwierigste.map((x) => x.frage.id), ['b1', 'b2', 'b3', 'a2']);
  assert.equal(quote({richtig: 0, falsch: 0}), null);
});

test('Rückseiten aller Fragetypen', () => {
  assert.deepEqual(rueckseite({typ: 'wahr-falsch', richtig: [1]}), {art: 'text', text: 'Falsch'});
  assert.deepEqual(rueckseite({typ: 'multiple', optionen: ['x', 'y', 'z'], richtig: [0, 2]}).eintraege, ['x', 'z']);
  assert.deepEqual(rueckseite({typ: 'reihenfolge', elemente: ['1', '2', '3']}).eintraege, ['1', '2', '3']);
  assert.deepEqual(rueckseite({typ: 'zuordnen', paare: [['a', 'b']]}).paare, [['a', 'b']]);
  const l = rueckseite({typ: 'lueckentext', text: 'Wert ___ und ___\n', luecken: [['99,99', '99.99'], '100']});
  assert.deepEqual(l.teile, ['Wert ', ' und ', '']);
  assert.deepEqual(l.luecken, ['99,99', '100']);
  const c = rueckseite({typ: 'fehler-finden', code: 'a\nb\nc\n', richtig: [1], sprache: 'sql'});
  assert.deepEqual(c.zeilen, ['a', 'b', 'c']);
  assert.deepEqual(c.markiert, [1]);
});

test('Vorderseite zeigt Kontext, verrät aber nicht die Reihenfolge', () => {
  const v = vorderseite({typ: 'reihenfolge', frage: 'Ordne', elemente: ['Zebra', 'Affe', 'Maus']});
  assert.deepEqual(v.zusatz.eintraege, ['Affe', 'Maus', 'Zebra']);
  assert.equal(vorderseite({typ: 'wahr-falsch', frage: 'X'}).zusatz, null);
  assert.equal(vorderseite({typ: 'single', frage: 'X', optionen: ['a', 'b']}).zusatz.art, 'optionen');
});

test('Aktivität: erfassen, Verlauf, Serie', () => {
  let a = {};
  a = aktivitaetErfassen(a, true, new Date('2026-12-01T09:00:00'));
  a = aktivitaetErfassen(a, false, new Date('2026-12-02T23:30:00'));
  a = aktivitaetErfassen(a, true, new Date('2026-12-03T00:15:00'));
  assert.deepEqual(a['2026-12-02'], {richtig: 0, falsch: 1});
  assert.equal(tagesSchluessel(new Date('2026-12-03T00:15:00')), '2026-12-03');
  assert.equal(serie(a, JETZT), 3);
  assert.equal(serie(a, new Date('2026-12-04T10:00:00')), 3); // gestern noch gelernt: Serie hält
  assert.equal(serie(a, new Date('2026-12-05T10:00:00')), 0);
  const v = aktivitaetVerlauf(a, JETZT, 7);
  assert.equal(v.length, 7);
  assert.equal(v[6].tag, '2026-12-03');
  assert.equal(v[6].gesamt, 1);
});

test('Aktivität zusammenführen nimmt je Tag den höheren Wert', () => {
  const lokal = {'2026-12-01': {richtig: 5, falsch: 1}};
  const fremd = {'2026-12-01': {richtig: 3, falsch: 4}, '2026-12-02': {richtig: 2, falsch: 0}, kaputt: {richtig: 9}};
  assert.deepEqual(aktivitaetZusammenfuehren(lokal, fremd), {
    '2026-12-01': {richtig: 5, falsch: 4},
    '2026-12-02': {richtig: 2, falsch: 0},
  });
});
