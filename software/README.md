# Observatory · Software

Dieses Repository enthält die angepassten Quellen. Der normale Einstieg ist der [Rust-Server](ruview/v2/crates/wifi-densepose-sensing-server/README.md) mit der [Browseroberfläche](ruview/ui/index.html). Die [Anleitung zur Simulation](../docs/setup/installation.md) beschreibt den isolierten Start. Den Einsatz auf Geräten und die Aussagekraft der Versuche ordnet der [Projektstatus](../docs/project/status.md) ein.

| Aufgabe | Zuständiger Pfad | Abgrenzung |
| --- | --- | --- |
| Host bauen | [Cargo-Workspace](ruview/v2/Cargo.toml) und [Serverpaket](ruview/v2/crates/wifi-densepose-sensing-server/Cargo.toml) | Die Bibliothek und das Binary `sensing-server` haben eigene Tests. Die lokalen RuField-Pfadabhängigkeiten müssen verfügbar sein. |
| Oberfläche bedienen | [UI-Einstieg](ruview/ui/app.js) und [Cockpit](experiment-cockpit.md) | Die [separate Observatory-Ansicht](ruview/ui/observatory/LIVE_DATA_CONTRACT.md) unterscheidet Demo- und Messdaten. |
| Firmware zuordnen | [TX1](ruview/firmware/esp32-csi-tx/README.md), [RX](ruview/firmware/esp32-csi-node/README.md), [Radar](ruview/firmware/esp32-mmwave-node/README.md) | Versionsdatei, Build, Installation und akzeptierter Lauf haben eigene Nachweise. [Firmwareübersicht](../docs/setup/firmware.md) |
| Lokal paketieren | [Docker und Homebrew](ruview/packaging/bll/README.md) | Gemeinsames Quellmanifest, getrennte Buildziele für Linux und macOS. |
| Messung prüfen | [RX-Messablauf](ruview/scripts/rx_measurement.py), [PCAP-Abgleich](ruview/scripts/rx_pcap.py), [Host-Audit](ruview/v2/crates/wifi-densepose-sensing-server/src/tag14_audit.rs) | Einige Werkzeuge greifen auf Geräte oder Netzwerk zu. Für lokale Prüfungen die [getestete Auswahl](../docs/project/pruefstand.md) verwenden. |
| Historische Ergebnisse nachvollziehen | [Auswerteskripte](ruview/scripts/) und [Projekteinstiege](../project_tools/) | Beide Einstiege bleiben aufrufbar. Die gemeinsamen Rechenwege liegen in `ruview/scripts/`. Die Daten- und Ausgabeorte unterscheiden sich. |

Für D5-Replay, Aufzeichnungswerkzeug und Berichtsgenerator verwenden beide Einstiege die expliziten Lazy Imports von Python 3.15. Der [D5-Test](ruview/scripts/tests/test_evaluate_d5_replay.py) läuft aus `software/ruview` mit `python3.15 -B -m unittest scripts/tests/test_evaluate_d5_replay.py`. Der Berichtsgenerator benötigt zusätzlich Pillow und die verwendeten Schriftarten. Die archivierte Python-Pipeline unter [archive/v1](ruview/archive/v1/) bleibt unter anderem für die synthetische Referenzprüfung relevant.

## Welcher Buildweg gilt

Für Observatory ist der Cargo-Workspace `ruview/v2` maßgeblich. Die älteren Ziele `build-rust`, `build-wasm`, `build-wasm-mat`, `test-rust` und `bench` im [Makefile](ruview/Makefile) verweisen noch auf `rust-port/wifi-densepose-rs`. Dieser Pfad fehlt hier. Die [Installationsanleitung](../docs/setup/installation.md) verwendet das vorhandene Manifest. Das Ziel `rx-release` hat einen eigenen, vorhandenen Einstieg.

Die Submodul-Anleitung im importierten `vendor/README.md` gehört zum früheren Upstream-Aufbau. In dieser Git-Historie liegen die Abhängigkeiten als Dateien vor. Die folgenden Kennungen dokumentieren die Herkunft beim Import. Lokale Weiterentwicklungen können davon abweichen.

## Provenance

The parent source snapshot is based on RuView commit
`bbf99e2dc94458e80121d2bacd9a8f229acb5a7c` (`feat: publish RuView calibration
workflow and Observatory docs`). The following commits identify the original imports.

| Path | Commit |
|---|---|
| `vendor/midstream` | `8f70d2bb9d64a8ddee7745bc18bc4ff9e151845e` |
| `vendor/ruvector` | `a083bd77fa2f4879595daa68686ed5b2132d981a` |
| `vendor/sublinear-time-solver` | `c25dddf163d8c413628ecdc6e979583d39270f22` |
| `vendor/rvcsi` | `72891d740f92903c78a8208a9069f6c82a4d1cc2` |
| `vendor/rufield` | `509d8ae29e654a322910bd504d325b0dd1fdd895` |
| `v2/crates/ruv-neural` | `c9638faaf8ae1d910039171be487a465a5762313` |
| `v2/crates/ruview-swarm` | `267aba5be2288aa6cbe574492062b04fa8c8a6ce` |
| `v2/crates/worldgraph` | `fdade422069d3162634292710d78cb9963c0f48d` |

## Veröffentlichte Quellreferenzen

Die sieben Links dokumentieren den Abgleich vom 4. November 2026 mit Git-Objekten von `028f9d3f`. Die damalige lokale Basis `840a2e6e` enthielt die beiden Demo-Optionen `--rx-session-only` und `--data-dir` noch nicht. In der lokalen Basis `7e9a5a07` sind beide enthalten. Sechs der sieben Dateien sind dort bytegleich mit `028f9d3f`. `server_control.rs` weicht ab. Für das Verhalten dieses Branches gelten die [lokale Serverquelle](ruview/v2/crates/wifi-densepose-sensing-server/src/main.rs) und der [Steuerungshelfer](ruview/v2/crates/wifi-densepose-sensing-server/src/server_control.rs).

- [csi_collector.c](https://github.com/Gerafftes/Observatory/blob/028f9d3f2703e1f3610e856f48fa0a709647818b/software/ruview/firmware/esp32-csi-node/main/csi_collector.c)
- [index.html](https://github.com/Gerafftes/Observatory/blob/028f9d3f2703e1f3610e856f48fa0a709647818b/software/ruview/ui/index.html)
- [server-control.service.js](https://github.com/Gerafftes/Observatory/blob/028f9d3f2703e1f3610e856f48fa0a709647818b/software/ruview/ui/services/server-control.service.js)
- [d6_fingerprint.rs](https://github.com/Gerafftes/Observatory/blob/028f9d3f2703e1f3610e856f48fa0a709647818b/software/ruview/v2/crates/wifi-densepose-sensing-server/src/d6_fingerprint.rs)
- [main.rs](https://github.com/Gerafftes/Observatory/blob/028f9d3f2703e1f3610e856f48fa0a709647818b/software/ruview/v2/crates/wifi-densepose-sensing-server/src/main.rs)
- [position_capture.rs](https://github.com/Gerafftes/Observatory/blob/028f9d3f2703e1f3610e856f48fa0a709647818b/software/ruview/v2/crates/wifi-densepose-sensing-server/src/position_capture.rs)
- [server_control.rs](https://github.com/Gerafftes/Observatory/blob/028f9d3f2703e1f3610e856f48fa0a709647818b/software/ruview/v2/crates/wifi-densepose-sensing-server/src/server_control.rs)

Die Dateiprüfung vom 4. November betraf diese sieben Dateien. Der separate
Schnellstarttest umfasste Build und Start in einem frischen Checkout des
GitHub-Commits `11ccc9b`. Die [Installationsanleitung](../docs/setup/installation.md)
beschreibt den Demo-Aufruf mit eigenem Datenverzeichnis, Loopback und
abgeschalteten mmWave-Netzwerkdiensten und Steuerungshelfer.

## Umfang und Lizenzen

Die eingebundenen Komponenten behalten ihre eigenen Lizenz- und Notice-Dateien. Die [Projektlizenz](../LICENSE.md) ersetzt sie nicht. Die Paketverwaltung kann weitere Abhängigkeiten benötigen. Gerätedaten, private Konfigurationen und Originalmessungen gehören nicht in einen öffentlichen Checkout.

Weiter: [Architektur](../docs/software/architecture.md), [Benutzeranleitung](../docs/user-guide/interface.md) und [öffentliche historische Anpassungen](../docs/project/06-ruview-anpassungen.md).
