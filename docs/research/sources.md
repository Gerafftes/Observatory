# Forschungsquellen

Die [Quellensammlung zu WiFi-Sensing und Personenerfassung](rf-sensing-sources.md) ordnet die Quellen thematisch ein. Die [Quellennachträge vom 11. und 12. Dezember](rf-sensing-sources.md#weitere-quellen-vom-11-und-12-dezember-2026) bündeln zusätzliche Forschungs- und TX1-Links. Die [Quellen zum TX/RX-Arbeitsplan](rf-sensing-sources.md#quellen-zum-txrx-arbeitsplan) bündeln die Primärbelege zu Frame-Zuordnung, RX-Uhren, TX1-Sendefehlern und der Radarprüfung für Tag 15.

| Thema | Einstieg | Nutzen und Grenze |
| --- | --- | --- |
| Ausgangsprojekt | [RuView](https://github.com/ruvnet/RuView) | Herkunft des verwendeten und angepassten Software-Snapshots; dessen Funktionen sind nicht automatisch für Observatory validiert. |
| WLAN und ESP32 | [ESP-NOW-Dokumentation für ESP-IDF 5.4.1](https://docs.espressif.com/projects/esp-idf/en/v5.4.1/esp32/api-reference/network/esp_now.html) | Grundlagen zu Transport und Callbacks; eine Sendebestätigung ist kein CSI- oder Positionsnachweis. |
| Diskrete Ortung | [From CSI to Coordinates](https://www.mdpi.com/1999-5903/17/9/395) | Forschungsbeispiel für rasterbasierte Klassifikation; Ergebnisse sind nicht auf unseren Aufbau übertragbar ohne eigene Prüfung. |
| Pose | [DensePose From WiFi](https://arxiv.org/abs/2301.00250) | Forschung zu menschlicher Körperoberfläche aus WiFi; kein Nachweis einer entsprechenden Observatory-Funktion. |
| Radar | [HLK-LD2450-Herstellerunterlagen](https://www.hlktech.net/index.php?id=1262) | Gerätegrundlage; für den eigenen Aufbau sind Raumtransformation und Genauigkeit gesondert zu prüfen. |

Primärarbeiten, technische Dokumentation und eigene Messberichte haben unterschiedliche Aussagen und Grenzen. Die [eigenen Ergebnisse](results.md) belegen nur die dort beschriebenen Aufbauten und Versuche. Der Stand der Quellenprüfung ist in der Quellensammlung dokumentiert.

Der [Forschungsradar vom 27. November](rf-sensing-sources.md#forschungsradar--27-november-2026) ergänzt fünf Primärquellen zu CSI-Messfehlern, Datenalter und Sensorpipelines.

## Technische Vergleiche

Quellprüfung vom 24. November 2026.

- **RuView.** Der CSI-Knoten lässt bei wiederholtem UDP-`ENOMEM` während
  eines Backoffs von 100 bis 2.000 ms reguläre Sendungen aus. Bereits 100 ms
  überschreiten den 20-ms-Slot von TX1. Für Observatory ist die gezielte
  Drosselung von Zusatzverkehr prüfenswert, wenn der eigene Trace dessen
  Einfluss belegt. [Backoff-Patch](https://github.com/ruvnet/RuView/pull/1159) ·
  [Sendepfad](https://github.com/ruvnet/RuView/blob/main/firmware/esp32-csi-node/main/stream_sender.c) ·
  [Taktung von `feature_state`](https://github.com/ruvnet/RuView/blob/main/firmware/esp32-csi-node/main/adaptive_controller.c)
- **wifi-human-detector-esp32.** Der geprüfte Firmwarepfad gibt CSI-Amplituden
  seriell aus. Der Python-Klassifikator erwartet RSSI-Zeilen. Erfassungs- und
  Live-Skript enthalten ungelöste Merge-Konflikte. Für Observatory vor der
  Auswertung die tatsächliche Signalart und das Parserformat am Erfassungspfad
  abgleichen. [Firmware](https://github.com/thejanu-dileepa/wifi-human-detector-esp32/blob/main/src/main.cpp) ·
  [Erfassungsskript](https://github.com/thejanu-dileepa/wifi-human-detector-esp32/blob/main/data_collector.py) ·
  [Live-Klassifikator](https://github.com/thejanu-dileepa/wifi-human-detector-esp32/blob/main/live_detector.py)
- **csi_hr.** Der Parser prüft Format und Nutzlastlänge. Die Auswertung
  verwendet einen festen 20-Hz-Parameter. Das Training bildet überlappende
  Fenster vor der Validierungsaufteilung. Für Observatory das Zeitraster
  anhand der Messzeitstempel prüfen und Trainings- und Testsitzungen vor
  der Fensterbildung trennen. [Parser und Auswertung](https://github.com/nickbild/csi_hr/blob/main/read_and_process_csi.py) ·
  [Training](https://github.com/nickbild/csi_hr/blob/main/train.py)
- **wifi-sensing-kit.** Der Server erfasst Alter und Empfangsrate je
  Funkstrecke. Die Bewegungsauswertung nutzt eine getrennte Testsitzung.
  Der Live-Auswerter kann bis zu drei Sekunden alte Merkmale aus dem Cache
  verwenden. Für N2 Frische und Datenfortschritt je gebundenem Empfänger
  anhand der aktuellen Empfangsdaten belegen. [Server](https://github.com/andrisgauracs/wifi-sensing-kit/blob/7fb77fc0c0adb98bcf0a102d68fa8718b2f98625/kit/server.py) ·
  [Sitzungs- und Linkauswertung](https://github.com/andrisgauracs/wifi-sensing-kit/blob/7fb77fc0c0adb98bcf0a102d68fa8718b2f98625/kit/evaluate.py) ·
  [Observatory-Detailauswertung](wifi-sensing-kit-auswertung-20261012.md)
