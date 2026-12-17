# Softwarearchitektur

Observatory baut auf einem angepassten RuView-Quellsnapshot auf. Der Sender erzeugt WLAN-Verkehr; RX1–RX4 erfassen CSI und übertragen Messdaten an den Host. Der Rust-Sensing-Server verarbeitet Daten, verwaltet Experimente und stellt Schnittstellen für die Browseroberfläche bereit. Radar läuft als separater Referenzpfad.

![Vier RX übertragen CSI-Daten an den Sensing-Server, der die Daten für eine Anzeige bereitstellt.](../../assets/observatory-software-illustrations/01-gesamtfluss-csi-server-live.png)

*Vereinfachter Datenweg: Der TX sendet WLAN-Pakete; die RX erfassen und übertragen CSI. Die Zeichnung ist kein Nachweis einer geprüften Live-Position.*

```text
TX → WLAN → RX1–RX4 → CSI-Transport → Sensing-Server → Browseroberfläche
                                      ↑
LD2450 → ESP32-C3 → Radartransport ───┘  getrennte Referenz
```

| Bereich | Aufgabe | Einstieg |
| --- | --- | --- |
| Firmware | Sender, CSI-Empfang und mmWave-Anbindung | [Firmwareübersicht](../setup/firmware.md) |
| Sensing-Server | Empfang, Verarbeitung, Experiment- und Positionspfade | [Server-README](../../software/ruview/v2/crates/wifi-densepose-sensing-server/README.md) |
| Browser | Status, Sensing und Experiment-Cockpit | [Benutzeranleitung](../user-guide/interface.md) |
| Referenz | Radardaten und Transformation ins Raumkoordinatensystem | [mmWave](mmwave.md) |

## Vom Empfang bis zur Anzeige

1. [`runtime_tasks.rs`](../../software/ruview/v2/crates/wifi-densepose-sensing-server/src/runtime_tasks.rs) nimmt die Pakete entgegen. [`protocol.rs`](../../software/ruview/v2/crates/wifi-densepose-sensing-server/src/protocol.rs) dekodiert die Frames. Der aktive [Empfängerzustand](../../software/ruview/v2/crates/wifi-densepose-sensing-server/src/state.rs) prüft Raster, Gerätebindung und Zeitbezug. Die gesonderten Testmodule `csi.rs` und `types.rs` bewahren den alten HT/HE-Vergleich.
2. [`raw_csi_recording.rs`](../../software/ruview/v2/crates/wifi-densepose-sensing-server/src/raw_csi_recording.rs) erhält I/Q-Werte, Metadaten und Aufnahmekontext. Der [Dateireplay](../../software/ruview/v2/crates/wifi-densepose-sensing-server/src/raw_csi_replay.rs) und der [Tag-14-Audit](../../software/ruview/v2/crates/wifi-densepose-sensing-server/src/tag14_audit.rs) nutzen gespeicherte Daten. Die Live-Auswertung wählt für das jeweilige Modell passende Frames aus.
3. [`routes.rs`](../../software/ruview/v2/crates/wifi-densepose-sensing-server/src/routes.rs) verbindet die aktiven HTTP-Routen. Die [Aufnahme](../../software/ruview/v2/crates/wifi-densepose-sensing-server/src/recording_routes.rs), die [Modellverwaltung](../../software/ruview/v2/crates/wifi-densepose-sensing-server/src/model_routes.rs) und der [Experimentkatalog](../../software/ruview/v2/crates/wifi-densepose-sensing-server/src/experiment.rs) haben unterschiedliche Speicherorte. [Verzeichnisse](../setup/installation.md#wo-der-server-daten-ablegt)
4. [`app.js`](../../software/ruview/ui/app.js) startet die Oberfläche. Die [Observatory-Ansicht](../../software/ruview/ui/observatory/LIVE_DATA_CONTRACT.md) prüft Quelle, Aktualität, Geometrie und Positionsstatus vor der Anzeige.

**Training hat mehrere Bedeutungen.** Der [Browser-Endpunkt](../../software/ruview/v2/crates/wifi-densepose-sensing-server/src/training_routes.rs) meldet `unavailable`. Die Aktionen und der Fortschrittskanal liefern HTTP 501. Die Bibliothek [`trainer.rs`](../../software/ruview/v2/crates/wifi-densepose-sensing-server/src/trainer.rs), die [D6-Auswertung](../../software/ruview/v2/crates/wifi-densepose-sensing-server/src/position_offline.rs) und die [radargestützte Kalibrierung](../../software/ruview/v2/crates/wifi-densepose-sensing-server/src/mmwave_calibration.rs) sind separate Softwarepfade. Ihre Existenz belegt keine freie WiFi-Ortung.

Simulation und Live-Eingang sind unterschiedliche Datenquellen. Ein erfolgreich verbundener Server beweist weder frische Hardwaredaten noch die Genauigkeit eines Positionsmodells. Für einen Experimentlauf müssen Aufbau, Profile und Datenkontext zusammenpassen.

Der vorhandene D6-Ansatz arbeitet mit diskreten Punkten beziehungsweise Zonen. Die angestrebte kontinuierliche WiFi-Ortung und ihr unabhängiger Test sind ein nachgelagertes Ziel, kein bereits nachgewiesener Funktionsumfang. Die Rolle von Radar und die Trennung zwischen Training und Blindtest beschreibt [Positionierung](positioning.md).

Quellen: [Software-Einstieg und Herkunft](../../software/README.md), [historische Architektur mit D6](../../experiment-reports/architecture/architecture.md) und [Projekt-README](../../README.md#wie-es-funktioniert). Die historische Architektur beschreibt den damaligen P01–P09-Ablauf; dieser ist kein verpflichtender Ablauf für die angestrebte Laufkalibrierung.
