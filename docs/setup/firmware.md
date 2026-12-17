# Firmware vorbereiten und flashen

TX, RX und mmWave verwenden unterschiedliche Firmware und Geräteprofile. Diese Seite ordnet die vorhandenen Wege ein; sie ist noch keine vollständig validierte Erstinstallationsanleitung für einen neuen Gesamtaufbau.

## Vor einem Geräteeingriff

1. Gerät, Board, Firmwarequelle, tatsächliches Flashlayout und Zielgerät eindeutig zuordnen. Ein serielles Öffnen kann bereits einen Reset auslösen.
2. Erforderliche Betriebsunterbrechung und Schreibzugriff getrennt für den konkreten Eingriff freigeben lassen. Ein Inventur- oder Leseauftrag ist keine Flashfreigabe.
3. Bei bestehenden Geräten die benötigten privaten Konfigurationen und Sicherungen erhalten und den gerätegebundenen Rückweg vorab prüfen. Keine Zugangsdaten oder Speicherabbilder in das Repository übernehmen.
4. Nur das zum Gerät und Vorgang passende Image und die dafür geprüfte Schreibmethode verwenden; Schutz- und Authentisierungseinstellungen nicht lockern.
5. Nach einem zulässigen Eingriff Identität, Start, Konfiguration, Datenfluss und Rückkehr gemäß dem jeweiligen Prüfauftrag kontrollieren.

## TX1 – Sender

Die gepflegte ESP-IDF-Implementierung und der reproduzierbare Offline-Build stehen in der [TX-Firmwareanleitung](../../software/ruview/firmware/esp32-csi-tx/README.md#reproducible-rebuild-from-a-clean-checkout). Der Build öffnet und beschreibt kein Gerät.

Die [TX-Versionsdatei](../../software/ruview/firmware/esp32-csi-tx/version.txt) nennt `1.0.0`. Der [Builder](../../software/ruview/firmware/esp32-csi-tx/tools/build_release.py) nimmt auch ausgewählte Tests, Werkzeuge, die Arduino-Referenz und die TX-README in seinen Quellnachweis auf. Der tatsächlich geprüfte R04-Stand und der spätere Diagnosekandidat haben eigene Buildbelege. [Versionsvergleich](../project/pruefstand.md)

**Bestehender TX1:** Die Migration hat einen gerätegebundenen Plan, ein vorhandenes Layout und einen gesonderten Rückweg. Die TX-Anleitung warnt ausdrücklich vor generischem `idf.py flash`, einem zusammengeführten Vollimage und `erase-flash` für diese Migration. Der interne Plan bleibt die lokale Arbeitsgrundlage.

**Neues TX-Board:** Ein neuer Satz Identitäten und Netzwerkdaten ist erforderlich. Die TX-Anleitung bezeichnet die initiale NVS-Erstellung und die Hardwareabnahme eines neuen Boards ausdrücklich als offen. Deshalb lässt sich aus dem vorhandenen Migrationswerkzeug noch kein vollständiger Erstinstallationsbefehl ableiten.

## RX1–RX4 – CSI-Empfänger

Die [RX-Firmwareanleitung](../../software/ruview/firmware/esp32-csi-node/README.md) unterscheidet archivierte Images, den normalen Projektbuild und die gemeinsame Mess-App.

| Quelle | Bedeutung |
| --- | --- |
| [`release_bins/version.txt`](../../software/ruview/firmware/esp32-csi-node/release_bins/version.txt) | Archivstand 0.6.7. Für kontrollierte Lokalisierung und D5/D6 fehlt die spätere TX-Quellenbindung. |
| [`version.txt`](../../software/ruview/firmware/esp32-csi-node/version.txt) | Der reguläre Projektstand trägt 0.8.0. |
| [`build_rx_release.py`](../../software/ruview/firmware/esp32-csi-node/build_rx_release.py) | Der versionierte Builder aktiviert `OBSERVATORY_RX_RELEASE`. [CMake](../../software/ruview/firmware/esp32-csi-node/CMakeLists.txt) setzt dafür `rx-unified-1`. Der Builder bindet Quellen und SDK, vergleicht zwei Builds und erzeugt einen Beleg für vier Profile mit Wire-Version 4. |
| Recovery v2 | Die gespeicherte gemeinsame S3-App ist über ihren Releasebeleg und ihren Hash zugeordnet. Die heutigen Quellen weichen vom damaligen Quellmanifest ab. Ein Neubau benötigt eine eigene Zuordnung. |
| V5 | Eine separate Entwicklungskopie nutzt ebenfalls den Namen `rx-unified-1`. Sie wurde offline geprüft. Der Name allein identifiziert das Protokoll und das installierte Image nicht. |

[`make rx-release`](../../software/ruview/Makefile) führt über [`install.sh --profile observatory-rx`](../../software/ruview/install.sh) zum Builder. Die Mess-App verwendet [`rx_sources.cmake`](../../software/ruview/firmware/esp32-csi-node/main/rx_sources.cmake). Die Liste der für den Quellnachweis erfassten Dateien ist umfangreicher als diese Übersetzungsliste. Ein Gerätewechsel braucht einen eigenen Plan für bisherigen Zustand und Rückweg. [Releasegrenzen](../project/pruefstand.md)

## MMWAVE1 und MMWAVE2

In der [versionierten CMake-Datei](../../software/ruview/firmware/esp32-mmwave-node/CMakeLists.txt) steht 0.1.11. Der separate lokale Entwicklungsstand 0.1.12 enthält Änderungen für den Wiederanlauf. Die Zuordnung zu den tatsächlich installierten Images beider Träger ist separat zu belegen. Für MMWAVE2 blieb die vollständige Installationsabnahme der Revision R03 offen, obwohl App und HTTP geprüft wurden. [Mess- und Abnahmegrenzen](../software/mmwave.md)

Die [mmWave-Firmwareanleitung](../../software/ruview/firmware/esp32-mmwave-node/README.md#mmwave1-and-mmwave2-upload) beschreibt ESP-IDF 5.4, getrennte Konfiguration und Builds für beide stabilen Node-IDs sowie die erste USB-Installation. WLAN-Zugang, Serverziel und OTA-Token sind gerätespezifisch und privat zu behandeln.

Der dort beschriebene vollständige USB-Flash schreibt mehr als nur die App. Er ist für eine ausdrücklich beauftragte Erstinstallation beziehungsweise einen bewusst geplanten vollständigen Reflash gedacht. Bei einem bestehenden Gerät zuerst Layout, Daten und Rückweg prüfen. Node-ID und Funktion nach dem Start überprüfen; eine erfolgreiche Installation ersetzt keine Radar-Kalibrierung.

Quellen: jeweilige Firmwareanleitungen und [Hardwareübersicht](../hardware/overview.md). In dieser Dokumentationsarbeit wurden keine Geräte geöffnet, geflasht oder provisioniert.
