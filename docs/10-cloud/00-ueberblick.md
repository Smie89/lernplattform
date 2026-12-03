---
title: Überblick Cloud
sidebar_label: Überblick
---

# Überblick Cloud

Testumgebungen, CI-Runner, verwaltete Datenbanken, Lastgeneratoren – vieles davon läuft heute in der
**Cloud**. Wer testet oder in die Security wechseln möchte, braucht deshalb ein Grundverständnis davon, wie Cloud-Dienste
aufgebaut sind, wer wofür verantwortlich ist und wo typische Fehler entstehen. Fehlkonfigurierte Cloud-Dienste gehören zu
den häufigsten Ursachen großer Datenlecks.

Das Beispielprojekt [beispiele/cloud](https://github.com/Smie89/lernplattform/tree/main/beispiele/cloud) braucht weder
Cloud-Konto noch Kosten: Zwei Terraform-Konfigurationen werden nur mit einem Scanner geprüft – inklusive einer echten Lücke
des Scanners.

Empfohlene Reihenfolge:

1. [Cloud-Grundlagen](./01-cloud-grundlagen.mdx) – Servicemodelle, Regionen, geteilte Verantwortung, Kosten, Azure/AWS/GCP im Vergleich
2. [Identitäten und Cloud-Sicherheit](./02-cloud-sicherheit.mdx) – IAM, Least Privilege, verwaltete Identitäten, Netzwerk, Secrets, Logging
3. [Infrastructure as Code](./03-infrastructure-as-code.mdx) – Terraform, Testumgebungen auf Abruf, IaC-Scans mit Checkov in der Pipeline
4. [Netzwerke in der Cloud](./04-cloud-netzwerke.mdx) – VPC/VNet, Subnetze, Routing, NAT, Sicherheitsgruppen, Private Endpoints, Flow Logs
5. [Serverless](./05-serverless.mdx) – Funktionen und Auslöser, Kaltstart, Idempotenz, Dead-Letter-Queue, Serverless testen
6. [Cloud-Kosten und FinOps](./06-kosten-finops.mdx) – Preismodelle, Kostenrechner VM gegen Serverless, Tags, Budgets, Kosten als Testkriterium
7. [AWS, Azure und Google Cloud konkret](./07-anbieter-aws-azure-gcp.mdx) – Kontenstruktur, Kommandozeilen, Dienste zuordnen, Souveränität, Zertifizierungen
8. [CI/CD in die Cloud](./08-ci-cd-cloud.mdx) – Build once deploy many, OIDC, Freigaben, Slots und Revisionen, Canary, Smoke-Tests, DORA
9. [Platform Engineering und GitOps](./09-platform-engineering-gitops.mdx) – Golden Paths, Argo CD und Flux, GitOps-Simulator, Kustomize, Richtlinien prüfen
10. [KI-Dienste in der Cloud](./10-ki-dienste.mdx) – Bedrock, Foundry, Vertex AI, Token-Kostenrechner, Quoten, Datenschutz, RAG, Agenten, Tests

Querverbindungen: Container im Bereich 🐳 [Docker](../05-docker/00-ueberblick.md), Netzwerke im Bereich
🌐 [Netzwerke](../09-netzwerke/00-ueberblick.md), Härtung und DevSecOps im Bereich 🔐 [Cybersecurity](../07-cybersecurity/00-ueberblick.md).
