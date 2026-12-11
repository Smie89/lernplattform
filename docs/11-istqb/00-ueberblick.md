---
title: Überblick ISTQB-Zertifizierung
sidebar_label: Überblick
---

# Überblick ISTQB-Zertifizierung

Dieser Bereich bereitet auf drei Prüfungen des ISTQB vor – jeweils mit Lektionen zu allen Kapiteln und einer
Prüfungssimulation mit Zeitlimit und Punktwertung wie im Original:

| Zertifikat | Lehrplan | für wen | Prüfung |
|---|---|---|---|
| **CTAL-TAE** – Test Automation Engineering | v2.0 | Testautomatisierer, die Automation entwerfen, einführen, messen und verbessern | 40 Fragen, 90 Min., ab 43 von 66 Punkten |
| **CT-AI** – AI Testing | v2.0 | Tester, die KI-basierte Systeme prüfen | 40 Fragen, 60 Min., ab 29 von 44 Punkten |
| **CT-GenAI** – Testing with Generative AI | v1.1 | Tester, die generative KI als Werkzeug im Test einsetzen | 40 Fragen, 60 Min., ab 30 von 46 Punkten |

Voraussetzung für alle drei ist das **Foundation Level (CTFL)**. Dessen Inhalte findest du im Bereich
🧪 [Softwaretest](../01-softwaretest/00-ueberblick.md).

:::note[Eigene Texte, kein Lehrplan-Ersatz]
Die Lektionen fassen die Themen des Lehrplans in eigenen Worten zusammen und verbinden sie mit den Beispielen dieser
Plattform. Alle Prüfungsfragen sind selbst geschrieben, keine offiziellen Fragen. Für die Prüfung gilt der
[offizielle Lehrplan](https://istqb.org/certifications/certified-tester-advanced-level-test-automation-engineer) des ISTQB
(kostenlos als PDF, auf Englisch; die deutsche Fassung gibt es beim GTB).
:::

## CTAL-TAE \{#tae}

1. [Ziele und Vorbereitung](./01-tae-ziele-vorbereitung.mdx) – Kapitel 1 und 2: Vor- und Nachteile, Vorgehensmodelle, Testbarkeit, Umgebungen, Werkzeugauswahl
2. [Testautomationsarchitektur](./02-tae-architektur.mdx) – Kapitel 3: gTAA, TAS und TAF, Schichten, Automatisierungsansätze, Entwurfsmuster
3. [Einführung und Pipelines](./03-tae-einfuehrung-pipelines.mdx) – Kapitel 4 und 5: Pilotprojekt, Risiken, Wartbarkeit, Teststufen in Pipelines, Konfigurationsmanagement, Contract-Tests
4. [Berichte, Metriken und Verifikation](./04-tae-berichte-verifikation.mdx) – Kapitel 6 und 7: Protokollierung, Fehleranalyse, Testfortschrittsbericht, TAS verifizieren, statische Analyse
5. [Kontinuierliche Verbesserung](./05-tae-verbesserung.mdx) – Kapitel 8: Testhistogramm, Schemavalidierung, Wartemechanismen, Testware umbauen
6. [Prüfungssimulation](./06-pruefungssimulation.mdx) – 40 Fragen, 90 Minuten, Punktwertung wie in der echten Prüfung; dazu ein Übungsmodus je Kapitel

## CT-AI: KI-basierte Systeme testen \{#ct-ai}

1. [KI und Qualität](./07-ct-ai/01-ki-und-qualitaet.mdx) – Kapitel 1 und 2: KI-Arten, GenAI, Hardware, Frameworks, Regulierung, ISO/IEC 25059, Sicherheit, Abnahmekriterien
2. [Machine Learning](./07-ct-ai/02-machine-learning.mdx) – Kapitel 3: Lernformen, Workflow, Feinabstimmung und RAG, Daten, Konfusionsmatrix zum Rechnen, neuronale Netze
3. [KI-basierte Systeme testen](./07-ct-ai/03-ki-systeme-testen.mdx) – Kapitel 4 und 7: Testorakel, GenAI testen, Red Teaming, Teststufen, Entwicklung und Bereitstellung
4. [Eingabedaten und Modelle testen](./07-ct-ai/04-daten-und-modelle.mdx) – Kapitel 5 und 6: Bias, Dataset-Constraints, Labels, metamorphe Tests, Drift, A/B und Back-to-Back
5. [Prüfungssimulation CT-AI](./07-ct-ai/05-pruefungssimulation.mdx) – 40 Fragen, 60 Minuten

## CT-GenAI: Testen mit generativer KI \{#ct-genai}

1. [Grundlagen](./08-ct-genai/01-grundlagen.mdx) – Kapitel 1: KI-Spektrum, Tokens und Embeddings, Modellarten, multimodale Modelle, Chatbots und LLM-Anwendungen
2. [Prompt Engineering](./08-ct-genai/02-prompt-engineering.mdx) – Kapitel 2: sechs Prompt-Bausteine, Chaining, Few-Shot, Meta Prompting, GenAI in allen Testaktivitäten, Metriken
3. [Risiken](./08-ct-genai/03-risiken.mdx) – Kapitel 3: Halluzinationen, Denkfehler, Bias, Datenschutz, Angriffe, Energie, Regulierung
4. [Testinfrastruktur und Einführung](./08-ct-genai/04-infrastruktur-und-einfuehrung.mdx) – Kapitel 4 und 5: Architektur, RAG, Agenten, Feinabstimmung, LLMOps, Schatten-KI, Strategie, Rollen
5. [Prüfungssimulation CT-GenAI](./08-ct-genai/05-pruefungssimulation.mdx) – 40 Fragen, 60 Minuten

Welches zuerst? Wer KI-Produkte **prüft**, beginnt mit CT-AI; wer KI als **Werkzeug** im Testalltag nutzt, mit
CT-GenAI. Die Praxis zu beiden steht im Bereich 🧠 [Künstliche Intelligenz](../06-ki/00-ueberblick.md).

Querverbindungen zu CTAL-TAE: Die Praxis zu fast allen Themen steht im Bereich 🤖 [Testautomation](../02-testautomation/00-ueberblick.md),
Pipelines im Bereich 💻 [Softwareentwicklung](../03-softwareentwicklung/10-pipelines-teststrategie.mdx).
