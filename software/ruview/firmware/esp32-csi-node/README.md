# ESP32 CSI Node Firmware – Observatory-Einordnung

Öffentliche Auswahl aus der umfangreicheren Komponentenbeschreibung. Der Observatory-Aufbau verwendet RX1–RX4 als CSI-Empfänger; Datenqualität und Quellenbindung sind versuchsbezogen nachzuweisen. Die ursprüngliche Upstream-Funktionsliste ist keine Abnahme für diesen Aufbau.

## Daten und Grenzen

Die Firmware kann CSI erfassen und per UDP zum Host übertragen. On-device-Signalverarbeitung, heuristische Anwesenheits-/Vitalindikatoren und optionale WASM-Pfade sind getrennte Softwaremöglichkeiten. Die sogenannte Personenzahl in der beschriebenen Tier-2-Variante ist eine Subcarrier-/Slot-Heuristik, kein trainierter Beleg tatsächlicher Belegung. Diese Firmware führt keine Pose-Schätzung aus; angezeigte Skeletons oder Vitalwerte sind kein Observatory-Positions- oder physiologischer Nachweis.

## Legacy binaries and installation

Die archivierten v0.6.7-Binärdateien entstanden vor dem TX-Source-Binding-Trailer von v0.7.0. Sie dürfen nicht für kontrollierte Lokalisierung oder D5/D6-Messungen verwendet werden. Frühere 4-/8-MB-Layouts, Partitionen und Offsets sind keine allgemeine Schreibanweisung für bestehende RX.

Der Quellbaum enthält die archivierten Images unter [release_bins](release_bins/version.txt). In [partitions_4mb.csv](partitions_4mb.csv) und [partitions_display.csv](partitions_display.csv) stimmen die Startadressen der beiden folgenden **historischen Build-Artefakte** überein. Slotgrößen und Lage des zweiten App-Slots unterscheiden sich. Die Zuordnung dokumentiert die Korrektur aus RuView #561 und ist kein Flashbefehl.

| Partition | Offset und relativer Artefaktpfad ab `software/ruview` |
| --- | --- |
| `ota_0` | `0x20000 firmware/esp32-csi-node/build/esp32-csi-node.bin` |
| `otadata` | `0xf000  firmware/esp32-csi-node/build/ota_data_initial.bin` |

Die gepflegte Provisionierung liegt in [firmware/esp32-csi-node/provision.py](provision.py). Ein serielles Öffnen kann einen Reset auslösen. Betriebsunterbrechung und Schreiben erfordern jeweils eine passende Freigabe und einen geprüften Rückweg.

## Gemeinsame RX-App

Der versionierte [Release-Builder](build_rx_release.py) baut den Stand aus [version.txt](version.txt) zweimal mit dem gemeinsamen Profil. Die [Release-Komponente](rx_release/CMakeLists.txt) verwendet [rx_sources.cmake](main/rx_sources.cmake). Die Quellbindung umfasst auch weitere C-Dateien und Header aus `main/`. Ein identischer Build belegt weder die installierte Version noch eine Erstinstallation.

## Quellen und nächste Einordnung

Der [gebundene öffentliche CSI-Kollektor](https://github.com/Gerafftes/Observatory/blob/028f9d3f2703e1f3610e856f48fa0a709647818b/software/ruview/firmware/esp32-csi-node/main/csi_collector.c) ist eine Quellreferenz, kein Nachweis des laufenden Gerätestands. [Firmware vorbereiten](../../../../docs/setup/firmware.md), [CSI-Qualität](../../../../docs/software/csi.md) und der [Tag14-Abschluss](../../../../docs/project/rx-unified-tag14-result-20261029.md) unterscheiden Software, technischen Transport und offenen Positionsnutzen.
