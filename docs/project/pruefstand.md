# Entwicklungs- und Prüfstand vom 17. Dezember 2026

[Projektstatus](status.md) · [Firmware](../setup/firmware.md) · [Software](../../software/README.md) · [Paketvorlagen](../../software/ruview/packaging/bll/README.md)

## Was der Quellstand enthält

Die Integration baut auf dem öffentlichen Commit `9e7ed854` auf. Die aktiven
Rust-Routen für Modelle, Aufnahmen und Training bleiben maßgeblich. Die
Regressionstests prüfen diese Routen und den reproduzierbaren synthetischen
Referenzpfad. Die beiden Python-Einstiege verwenden eine gemeinsame
Implementierung und behalten ihre jeweiligen Daten- und Ausgabeorte.

Der Server und der Raumeditor akzeptieren eindeutige A- und J-Abnahmepunkte.
Eine neue Profilrevision ändert keinen versiegelten Lauf. Die Browseranzeige
unterscheidet Erreichbarkeit des Hosts, Radar-HTTP-Diagnose und frische
UDP-Daten. [Bedienung](../user-guide/interface.md#cad-und-radar-prüfen)

## Firmware und Versuchsgrenzen

| Stand | Tatsächlicher Nachweis | Grenze |
| --- | --- | --- |
| TX1 R04 | N2-05 am 25. November bestanden. Alle sechs Empfänger kehrten zurück. | Historischer Erfolg für den damaligen Boot und Aufbau. N2-06 bleibt **HOLD**. [Laufabgrenzung](status.md#warum-der-n2-erfolg-zeitlich-begrenzt-ist) |
| TX1 mit Sendewiederholung | Separater experimenteller Quellstand mit zeitlich begrenztem zweitem Sendeversuch und getrennten Fehlerzählern. | Keine Übertragung der R04-Abnahme auf diesen Code. Der reguläre Sender bleibt unverändert. |
| TX1 und virtuelle Zeit | Die Prüfungen der Energiesparwarteschlange und der Zeitbeschleunigung fanden offline statt. | Abweichungen beim Empfang und bei DHCP. Gestoppte Dauerläufe bringen keine Zeitgutschrift. Kein belastbarer Ersatz für die volle Prüfung mit identischem Image. |
| RX Recovery v2 und V4 | Frühere Betriebs- und Aufnahmebelege. Der versionierte RX-Builder erfasst mehr Quellen als der Compiler. | Kein Identitätsnachweis für einen heutigen Neubau. V4 liefert keinen lückenlosen TX-Paketschlüssel. |
| RX4-Timervarianten und V5 | Separate Offline-Kandidaten. Das V5-Replay bestätigte 65.814 von 68.991 Testzeilen ohne falsche Zuordnung. | Offene S3-/WPA2-Prüfung, RX4-Rückkehr und Abdeckung aller vier RX. [CSI-Datenvertrag](../software/csi.md) |
| Radar | Die Basis enthält 0.1.11. Der separate Wiederanlaufkandidat 0.1.12 ist experimentell. | Transport und funktionierende App belegen keine vollständige Installation. Die beiden Einzelabnahmen und die gemeinsame Referenzprüfung stehen aus. [Radargates](../software/mmwave.md) |

Die experimentellen Änderungen an TX1 und Radar sind vom regulären
Firmwarebaum getrennt. Die Angaben zu den Versuchen fassen datierte lokale
Nachweise zusammen. Messarchive, Geräteabbilder und private Varianten bleiben
außerhalb des Repositories. Eine Versionsnummer oder ein Hosttest ersetzt
keine Prüfung des installierten Images. Für diesen Abgleich wurde kein Gerät
angesprochen.

## Lokale Regressionen wiederholen

Die Befehle beginnen im Repository-Stamm. Die Rust-Tests benötigen den
lokalen Cargo-Cache, die Pakettests eine Docker-CLI. Die Hostprüfungen für
Firmware verwenden zusätzliche Werkzeuge aus den jeweiligen Komponenten.

```sh
sh project_tools/verify_observatory_source.sh
python3.15 -B -m unittest discover -s project_tools/tests
cd software/ruview
python3.15 -B scripts/check_fix_markers.py
python3.15 -B -m unittest scripts/tests/test_evaluate_d5_replay.py
python3.15 -B -m unittest discover -s firmware/esp32-csi-node/tests -p 'test_rx*.py'
python3.15 -B tests/test_bll_packaging.py
bash tests/test_docker_entrypoint.sh
node --test --test-concurrency=1 ui/tests/*.test.mjs
node ui/observatory/tests/live-sensing-contract.test.mjs
node ui/observatory/tests/hud-live-state.test.mjs
cd v2
cargo test --locked --offline -p wifi-densepose-sensing-server --no-default-features
cargo test --locked --offline -p wifi-densepose-sensing-server --no-default-features --features mqtt --lib
```

Der lokale Serverlauf mit Rust 1.89.0 bestand 1.084 Tests. Acht im Projekt
ignorierte Tests blieben aus. Alle vier UDP-Tests verwenden eigene lokale
Sockets. Die UI bestand 218 Tests und die beiden separaten Observatory-Tests.
Die Projektwerkzeuge bestanden 124 Tests einschließlich des zweiminütigen
Loopback-Laufs. Die synthetische v1-Referenz stimmte zweimal bitgenau überein.

Die zusätzliche Prüfung `project_tools/verify_python315_lazy_imports.py`
meldet 89 sofortige Imports in zwölf bestehenden Dateien. Die RX-Werkzeuge
und ihre Tests behalten die bisherige Python-Kompatibilität. Der historische
Simulationsstart aus der [Installation](../setup/installation.md) gehört zu
einem früheren Commit. Für die aktuellen Paketvorlagen sind die Linux-Laufzeit
und ein vollständiges Homebrew-Upgrade offen.

### Firmware- und Paketprüfungen

Die RX-Hosttests liefen mit dem mitgelieferten cJSON und zusätzlich mit
dem Parser aus ESP-IDF 5.4. Der TX-Testlauf umfasste die nativen Prüfungen
und 63 Python-Tests. Der separate Radar-Kandidat bestand 57 synthetische
Wiederanlauffälle je Leistungsprofil. Diese Tests verwenden Testdoubles
und belegen keine Funk- oder Hardwareeigenschaften.

Das Homebrew-Quellarchiv ließ sich bytegleich erzeugen. Der Offline-Build
aus diesem Archiv, die Installation in einen neuen Testordner und der
Aufruf von `--help` auf macOS gelangen. Die Homebrew-Bibliothek lud die
Formula mit der erwarteten Archivadresse und Prüfsumme. Beide Compose-Dateien
bestanden die Konfigurationsprüfung. Acht Pakettests und 20 Prüfungen des
bestehenden Docker-Einstiegsskripts bestanden. Ein laufender Docker-Daemon
war dafür nicht erforderlich.
