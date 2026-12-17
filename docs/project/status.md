# Projektstatus

## Was am 17. Dezember 2026 belegt ist

**Der gemeinsame Wiederanlauf gelang am 25. November. Für die spätere Gerätebindung fehlt die Abnahme.** Der heutige Betriebszustand ist unbekannt. Die folgende Übersicht beruht auf lokalen Quellen und abgeschlossenen Nachweisen. Die [Prüfakte](pruefstand.md) beschreibt die Softwaretests und den Stand der experimentellen Firmware.

| Bereich | Belegt | Noch offen |
| --- | --- | --- |
| Belegter Gerätebetrieb am 25. November | TX1, vier CSI-Empfänger und zwei Radarträger lieferten im gebundenen N2-Lauf Daten. Alle sechs Empfänger kehrten nach dem Neustart zurück. | Gemeinsamer Betrieb mit den späteren Geräte- und Hoststarts. |
| Sender und Empfänger | Sendefehler traten sowohl bei belegtem Deskriptorpool als auch bei der WLAN-Energiesparwarteschlange auf. Die RX4-Rückkehr scheiterte in einem anderen Versuch beim TCP-Verbindungsaufbau. | Wirkung der TX1- und RX4-Kandidaten auf den Geräten. Der TCP-Befund klärt die Ursache nicht. |
| CSI-Zuordnung | Der eingesetzte V4-Pfad liefert RX-Daten und Zeitbezüge. Ein separater V5-Entwicklungsstand ordnet Pakete in Testdaten zu. | Durchgängige Zuordnung einzelner TX-Pakete zu RX1–RX4 in einer realen Aufnahme. [Datenvertrag](../software/csi.md) |
| Radar | Transport beider Träger ist in einzelnen Messfenstern belegt. Bei MMWAVE2 blieb die Installationsprüfung trotz funktionierender App offen. | Orientierung, Einzelprüfungen und gemeinsame Referenz. Bisher sind 0 von 3 Radar-Abnahmen belegt. [Prüffolge](../software/mmwave.md) |
| WiFi-Position | Diskrete Fingerprints, Dateiauswertung und synthetische Blindtests existieren. Ein separater Prototyp für kontinuierliche Positionen wurde offline geprüft. | Freies Ablaufen, unabhängige Referenz und reale Blindbewertung der WiFi-Schätzung. [Positionierung](../software/positioning.md) |
| Software | Der lokale Quellbaum enthält Server, UI, Firmware und die Optionen für die [isolierte Simulation](../setup/installation.md). | Erstinstallation des Gesamtsystems, Linux-Image und Homebrew-Installation. [Paketstand](../setup/installation.md#docker-und-homebrew) |

### Warum der N2-Erfolg zeitlich begrenzt ist

- **25. November** · N2 prüfte den Wiederanlauf für einen bestimmten Host, ein festgeschriebenes Setup und konkrete Gerätestarts. Die sechs Empfänger kehrten nach 69,431 s zurück. Die Abschlussphase Q umfasste 121 Proben in 600,011 s mit null endgültigen TX-Sendefehlern. Die unabhängige Dateiprüfung bestätigte den formalen Abschluss von Tag 14 mit 2/2.
- **Noch am 25. November** · RX1 meldete beim Kontextabgleich für die Orientierung des ersten Radars einen anderen Start. Die Beobachtung R06 begann deshalb nicht.
- **26. November** · Nach erfolgreicher Vorprüfung stoppte ein neuer N2-Lauf in Q bereits beim TCP-Verbindungsaufbau zu RX4. Es lag keine HTTP-Antwort vor. In einem weiteren Versuch bestand der TX1-Start C. Die erste Statusabfrage der Stabilitätsprüfung D meldete bereits 444 endgültige Sendefehler. Die nächste Vorprüfung RD war damit blockiert.
- **27. November bis 12. Dezember** · Für die gemeinsame TX1-Diagnose, die RX4-Fehleranalyse und die CSI-Zuordnung liegen Offline-Ergebnisse vor. Die Geräteabnahme bleibt offen.
- **13. bis 15. Dezember** · Für die 27 neu gestarteten Zwölfstundentests liegt kein vollständiger Abschluss vor. Auch sieben weitere Langläufe wurden gestoppt. Die virtuelle Uhr wich bei der DHCP-Erneuerung ab. Die verkürzten Tests ersetzen keinen Dauerlauf und zählen nicht als bestandene Messzeit. **N2-05 bleibt historisch PASS, N2-06 bleibt HOLD.**

Für R06 fehlt damit ein vollständiger neuer N2-Nachweis mit passender Bindung. Der ältere [Erfassungstest vom 29. Oktober](rx-unified-tag14-result-20261029.md) beantwortet eine andere Frage. Er prüfte die Qualität aufgezeichneter Daten. Eine Gerätefreigabe folgt aus keinem dieser Berichte.

## Historische Übersicht vom November 2026

**Gespeicherter Dokumentationsstand: 3. November 2026. Öffentliche Fassung: 4. November 2026.** Diese Seite fasst gespeicherte Aussagen zusammen. Sie ist keine aktuelle Abfrage laufender Geräte oder Prozesse.

| Bereich | Gespeicherter Stand | Offen |
| --- | --- | --- |
| CSI-Empfang | Vier-RX-Basis und technischer RX1↔RX4-Paarlauf am 29. Oktober bestanden. | Positionsnutzen des Paars und Erweiterung auf weitere Peerlinks. |
| TX-only-Dauerlauf | 60-minütige Aufnahme nach Offline-Neubewertung bestanden. | Ursprünglicher Online-Abschluss fehlgeschlagen; kein globaler Firmware-Freeze daraus. |
| mmWave | Einzelne historische Transportfenster liegen vor. | Zwei Sensoren gemeinsam hinsichtlich Raum, Zeit und Referenzgenauigkeit abnehmen. |
| Position | Diskreter D6-Ansatz und Softwarepfade vorhanden. | Langsames Ablaufen als WiFi-Kalibrierung, unabhängige Blindprüfung und kontinuierliche Ortung als Gesamtsystem. |

Für Ergebnisse und ihre Grenzen siehe [Ergebnisübersicht](../research/results.md). Frühere Pläne und Übergaben beschreiben den jeweils damaligen Stand und sind nicht automatisch eine aktuelle Gerätefreigabe. Die detaillierten neueren Entwicklungs- und Laufbelege liegen teilweise lokal beziehungsweise privat und sind nicht Bestandteil eines frischen öffentlichen Checkouts.

Quellen: [Tag14-Abschluss vom 29. Oktober](rx-unified-tag14-result-20261029.md), [Projekt-README: Validierungsstand](../../README.md#aktueller-validierungsstand), [Ergebniskatalog](../../experiment-reports/README.md) und [Firmwareübersicht](../setup/firmware.md).

## Dokumentierter Softwareprüfstand

Der [lokale Semgrep-Bericht vom 2. November](00-status-und-annahmen.md#2026-11-02-lokale-abnahme-der-semgrep-parserabdeckung) nennt eine abgeschlossene Parserprüfung. Seine Test- und Trefferzahlen gehören zu diesem datierten Bericht; daraus folgt keine neue Sicherheits-, CI- oder GitHub-Abnahme.
