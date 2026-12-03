/*
 * TCP- und TLS-Ablauf Schritt für Schritt: Drei-Wege-Handshake, TLS 1.3 bzw. 1.2, HTTP, Verbindungsabbau
 * und typische Fehlerfälle. Sequenz- und Bestätigungsnummern werden mitgerechnet.
 */

export const SZENARIEN = {
  normal: 'Alles in Ordnung',
  verlust: 'Paket geht verloren',
  geschlossen: 'Port geschlossen',
  firewall: 'Firewall verwirft',
  abgelaufen: 'Zertifikat abgelaufen',
  hostname: 'Falscher Hostname',
};

const ISN_C = 1000;
const ISN_S = 5000;

export function rto(rtt) {
  return Math.max(200, 2 * rtt);
}

/**
 * Liefert die Schritte. Jeder Schritt: {von: 'C'|'S', name, schicht, laenge, seq, ack, flags, verschluesselt,
 * verloren, t (Sendezeit in ms), text}. Dazu {ergebnis: {ok, meldung, zeit}}.
 */
export function ablauf({szenario = 'normal', tls = '1.3', rtt = 100} = {}) {
  const schritte = [];
  let seqC = ISN_C;
  let seqS = ISN_S;
  let ackC = 0; // was der Client zuletzt bestätigt
  let ackS = 0;
  let t = 0;
  let letzter = null;
  const halb = rtt / 2;

  const sende = (von, name, {schicht = 'TCP', laenge = 0, flags = [], verschluesselt = false, verloren = false, text, warte}) => {
    if (warte !== undefined) t += warte;
    else if (letzter && letzter !== von) t += halb;
    const seq = von === 'C' ? seqC : seqS;
    const ack = flags.includes('ACK') ? (von === 'C' ? ackC : ackS) : undefined;
    const schritt = {von, name, schicht, laenge, seq, ack, flags, verschluesselt, verloren, t: Math.round(t), text};
    schritte.push(schritt);
    if (!verloren) {
      const verbraucht = laenge + (flags.includes('SYN') || flags.includes('FIN') ? 1 : 0);
      if (von === 'C') {
        seqC += verbraucht;
        ackS = seqC;
      } else {
        seqS += verbraucht;
        ackC = seqS;
      }
      letzter = von;
    } else if (von === 'C') {
      seqC += laenge + (flags.includes('SYN') ? 1 : 0);
    }
    return schritt;
  };
  const wiederhole = (schritt, warte, text) => {
    // Neuübertragung mit derselben Sequenznummer
    t += warte;
    const kopie = {...schritt, verloren: false, t: Math.round(t), name: `${schritt.name} (wiederholt)`, text};
    schritte.push(kopie);
    const verbraucht = schritt.laenge + (schritt.flags.includes('SYN') ? 1 : 0);
    if (schritt.von === 'C') ackS = schritt.seq + verbraucht;
    letzter = schritt.von;
    return kopie;
  };

  // --- Drei-Wege-Handshake ---
  if (szenario === 'firewall') {
    const syn = sende('C', 'SYN', {flags: ['SYN'], verloren: true, text: 'Der Client möchte verbinden. Eine Firewall verwirft das Paket stillschweigend – keine Antwort.'});
    let warte = 1000;
    let s = syn;
    for (let i = 0; i < 3; i++) {
      t += warte;
      s = {...syn, t: Math.round(t), name: 'SYN (wiederholt)', text: `Keine Antwort – der Client wiederholt das SYN nach ${warte / 1000} s. Die Wartezeit verdoppelt sich jedes Mal (exponentielles Backoff).`};
      schritte.push(s);
      warte *= 2;
    }
    const zeit = 10000;
    return {schritte, ergebnis: {ok: false, zeit, meldung: 'Connection timed out – nach dem Connect-Timeout (hier 10 s) gibt der Client auf. Typisch für Firewall oder falsche IP-Adresse.'}};
  }

  sende('C', 'SYN', {flags: ['SYN'], text: `Der Client wählt eine zufällige Startnummer (hier ${ISN_C}) und fragt: „Darf ich verbinden?“ Das SYN zählt wie ein Byte.`});

  if (szenario === 'geschlossen') {
    sende('S', 'RST, ACK', {flags: ['RST', 'ACK'], text: 'Auf dem Port lauscht kein Programm. Das Betriebssystem des Servers antwortet sofort mit RST.'});
    return {schritte, ergebnis: {ok: false, zeit: rtt, meldung: `Connection refused – nach ${rtt} ms, also sofort. Der Rechner ist erreichbar, aber der Dienst läuft nicht (oder falscher Port).`}};
  }

  sende('S', 'SYN, ACK', {flags: ['SYN', 'ACK'], text: `Der Server wählt seine eigene Startnummer (${ISN_S}) und bestätigt mit ack = ${ISN_C + 1}: „Ich erwarte als Nächstes Byte ${ISN_C + 1}.“`});
  sende('C', 'ACK', {flags: ['ACK'], text: `Der Client bestätigt mit ack = ${ISN_S + 1}. Die Verbindung steht – nach einer vollen Hin-und-Rück-Zeit (1 RTT).`});

  // --- TLS ---
  sende('C', 'ClientHello', {schicht: 'TLS', laenge: 517, flags: ['ACK', 'PSH'], text: `Unterstützte Verfahren, ${tls === '1.3' ? 'gleich ein Schlüsselanteil (Key Share)' : 'Zufallszahl'} und der gewünschte Servername (SNI). Noch unverschlüsselt.`});
  const zertifikatFehler = szenario === 'abgelaufen' || szenario === 'hostname';
  if (tls === '1.3') {
    sende('S', 'ServerHello + {Zertifikat, Nachweis, Finished}', {schicht: 'TLS', laenge: 2900, flags: ['ACK', 'PSH'], text: 'Der Server wählt die Verfahren und schickt seinen Schlüsselanteil. Ab hier ist bei TLS 1.3 alles verschlüsselt – auch das Zertifikat und der Nachweis, dass der Server den privaten Schlüssel besitzt.'});
  } else {
    sende('S', 'ServerHello, Zertifikat, ServerKeyExchange, ServerHelloDone', {schicht: 'TLS', laenge: 3000, flags: ['ACK', 'PSH'], text: 'TLS 1.2: Der Server schickt Verfahren, Zertifikat und Schlüsselanteil – noch unverschlüsselt.'});
  }
  if (zertifikatFehler) {
    const abgelaufen = szenario === 'abgelaufen';
    sende('C', `Alert: ${abgelaufen ? 'certificate_expired' : 'bad_certificate'}`, {schicht: 'TLS', laenge: 7, flags: ['ACK', 'PSH'], text: abgelaufen ? 'Der Client prüft das Zertifikat: Kette in Ordnung, Name passt – aber das Gültigkeitsdatum ist überschritten. Er bricht ab.' : 'Der Client prüft das Zertifikat: Es gilt für einen anderen Namen (z. B. Aufruf per IP-Adresse oder falsche Subdomain). Er bricht ab.'});
    sende('C', 'FIN', {flags: ['FIN', 'ACK'], warte: 0, text: 'Danach baut der Client die TCP-Verbindung ab. Es wurde kein einziges HTTP-Byte gesendet.'});
    return {
      schritte,
      ergebnis: {
        ok: false,
        zeit: schritte[schritte.length - 1].t,
        meldung: abgelaufen ? 'certificate has expired – das Zertifikat ist abgelaufen. Lösung: Zertifikat erneuern, nicht die Prüfung abschalten.' : 'hostname mismatch – das Zertifikat passt nicht zum aufgerufenen Namen. Lösung: richtigen Hostnamen verwenden oder Zertifikat mit passendem Namen (SAN) ausstellen.',
      },
    };
  }
  if (tls === '1.3') {
    sende('C', '{Finished}', {schicht: 'TLS', laenge: 74, flags: ['ACK', 'PSH'], verschluesselt: true, text: 'Der Client hat Kette, Namen und Gültigkeit geprüft und bestätigt den Handshake. TLS 1.3 braucht nur 1 RTT.'});
  } else {
    sende('C', 'ClientKeyExchange, ChangeCipherSpec, {Finished}', {schicht: 'TLS', laenge: 126, flags: ['ACK', 'PSH'], text: 'TLS 1.2: Der Client prüft das Zertifikat, schickt seinen Schlüsselanteil und schaltet auf Verschlüsselung um.'});
    sende('S', 'ChangeCipherSpec, {Finished}', {schicht: 'TLS', laenge: 51, flags: ['ACK', 'PSH'], verschluesselt: true, text: 'Der Server schaltet ebenfalls um. TLS 1.2 braucht 2 RTT – eine Runde mehr als 1.3.'});
  }

  // --- HTTP ---
  const anfrage = {schicht: 'HTTP', laenge: 120, flags: ['ACK', 'PSH'], verschluesselt: true};
  if (szenario === 'verlust') {
    const weg = sende('C', '{GET /}', {...anfrage, warte: tls === '1.3' ? 0 : undefined, verloren: true, text: 'Die verschlüsselte Anfrage geht unterwegs verloren (z. B. überlasteter Router, WLAN-Störung).'});
    wiederhole(weg, rto(rtt), `Keine Bestätigung innerhalb der Retransmission-Timeout-Zeit (hier ${rto(rtt)} ms) – TCP sendet dasselbe Segment mit derselben Sequenznummer noch einmal. Die Anwendung merkt davon nichts, nur die Zeit.`);
  } else {
    sende('C', '{GET /}', {...anfrage, warte: tls === '1.3' ? 0 : undefined, text: tls === '1.3' ? 'Gleich hinter dem Finished geht die HTTP-Anfrage los – verschlüsselt. Wer mitliest, sieht nur IP-Adressen, Ports und (per SNI) den Servernamen.' : 'Jetzt erst geht die HTTP-Anfrage los – verschlüsselt.'});
  }
  const antwort = sende('S', '{HTTP/1.1 200 OK}', {schicht: 'HTTP', laenge: 1400, flags: ['ACK', 'PSH'], verschluesselt: true, text: 'Die Antwort des Servers, verschlüsselt. Ihr ack bestätigt, dass die Anfrage vollständig angekommen ist.'});
  const zeit = antwort.t + halb;

  // --- Abbau ---
  sende('C', 'FIN, ACK', {flags: ['FIN', 'ACK'], text: 'Der Client ist fertig und beginnt den Abbau. FIN zählt wie ein Byte. (In der Praxis bleiben Verbindungen oft offen und werden wiederverwendet – Keep-Alive.)'});
  sende('S', 'FIN, ACK', {flags: ['FIN', 'ACK'], text: 'Der Server bestätigt und schließt seine Richtung ebenfalls.'});
  sende('C', 'ACK', {flags: ['ACK'], text: 'Letzte Bestätigung. Der Client wartet noch eine Weile im Zustand TIME_WAIT, falls Nachzügler kommen.'});

  const runden = Math.round(zeit / rtt * 10) / 10;
  return {schritte, ergebnis: {ok: true, zeit, meldung: `Antwort nach ${zeit} ms = ${String(runden).replace('.', ',')} RTT (TCP 1 + TLS ${tls === '1.3' ? 1 : 2} + HTTP 1${szenario === 'verlust' ? ' + Wartezeit für die Neuübertragung' : ''}).`}};
}
