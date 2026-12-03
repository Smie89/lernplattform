import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ablauf, rto, SZENARIEN} from '../src/lib/sim-netz.mjs';

test('Drei-Wege-Handshake mit korrekten Sequenz- und Bestätigungsnummern', () => {
  const {schritte} = ablauf();
  const [syn, synack, ack] = schritte;
  assert.equal(syn.seq, 1000);
  assert.equal(synack.seq, 5000);
  assert.equal(synack.ack, 1001);
  assert.equal(ack.seq, 1001);
  assert.equal(ack.ack, 5001);
});

test('jedes ack bestätigt alle bisher empfangenen Bytes der Gegenseite', () => {
  for (const tls of ['1.3', '1.2']) {
    const {schritte} = ablauf({tls});
    const erwartet = {C: 0, S: 0}; // nächstes erwartetes Byte der Gegenseite
    for (const s of schritte) {
      const gegen = s.von === 'C' ? 'S' : 'C';
      if (s.ack !== undefined && erwartet[gegen]) assert.equal(s.ack, erwartet[gegen], `${tls} ${s.name}`);
      erwartet[s.von] = s.seq + s.laenge + (s.flags.includes('SYN') || s.flags.includes('FIN') ? 1 : 0);
    }
  }
});

test('TLS 1.3: Antwort nach 3 RTT, TLS 1.2: nach 4 RTT', () => {
  assert.equal(ablauf({tls: '1.3', rtt: 100}).ergebnis.zeit, 300);
  assert.equal(ablauf({tls: '1.2', rtt: 100}).ergebnis.zeit, 400);
  assert.equal(ablauf({tls: '1.3', rtt: 40}).ergebnis.zeit, 120);
});

test('Paketverlust: Neuübertragung mit gleicher Sequenznummer nach RTO', () => {
  const {schritte, ergebnis} = ablauf({szenario: 'verlust', rtt: 100});
  const weg = schritte.find((s) => s.verloren);
  const neu = schritte.find((s) => s.name.includes('wiederholt'));
  assert.equal(weg.seq, neu.seq);
  assert.equal(neu.t - weg.t, rto(100));
  assert.equal(ergebnis.zeit, 300 + rto(100));
  const antwort = schritte.find((s) => s.name.includes('200'));
  assert.equal(antwort.ack, weg.seq + weg.laenge);
});

test('Port geschlossen: RST nach 1 RTT; Firewall: Timeout mit Backoff', () => {
  const zu = ablauf({szenario: 'geschlossen', rtt: 80});
  assert.equal(zu.schritte.length, 2);
  assert.ok(zu.schritte[1].flags.includes('RST'));
  assert.equal(zu.ergebnis.zeit, 80);
  const fw = ablauf({szenario: 'firewall'});
  assert.deepEqual(fw.schritte.map((s) => s.t), [0, 1000, 3000, 7000]);
  assert.equal(fw.ergebnis.ok, false);
});

test('Zertifikatsfehler: Abbruch ohne HTTP', () => {
  for (const szenario of ['abgelaufen', 'hostname']) {
    for (const tls of ['1.3', '1.2']) {
      const {schritte, ergebnis} = ablauf({szenario, tls});
      assert.equal(ergebnis.ok, false);
      assert.ok(!schritte.some((s) => s.schicht === 'HTTP'));
      assert.ok(schritte.some((s) => s.name.startsWith('Alert')));
    }
  }
});

test('alle Szenarien liefern Schritte mit Text', () => {
  for (const szenario of Object.keys(SZENARIEN)) {
    const {schritte} = ablauf({szenario});
    assert.ok(schritte.length >= 2);
    for (const s of schritte) assert.ok(s.text && s.text.length > 10, `${szenario} ${s.name}`);
  }
});
