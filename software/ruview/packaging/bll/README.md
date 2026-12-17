# Observatory lokal paketieren

Die Vorlagen bauen den Rust-Server und die UI aus demselben Quellstand.
Sie enthalten keine Messdaten, Modelle, Binärpakete oder Zugangsdaten.
Der Ausgangspunkt für alle Befehle ist `software/ruview`.

## Quellarchiv für Homebrew

```sh
out=$(mktemp -d)
export HOMEBREW_BLL_SOURCE_ARCHIVE="$out/bll-sensing-server.tar"
python3.15 packaging/bll/source.py "$HOMEBREW_BLL_SOURCE_ARCHIVE"
ruby -c packaging/homebrew/bll-sensing-server.rb
```

Der ausgegebene SHA-256-Wert muss dem Eintrag der lokalen Formula entsprechen.
Das Skript prüft jede Datei gegen `INPUTS.sha256`. Es erstellt ein unkomprimiertes
Archiv mit festen Zeiten und Dateirechten und lehnt bestehende Ziele ab.
Für einen neuen Quellstand die Eingabeliste und Docker-Ausnahmen gemeinsam
prüfen, die SHA-256 der Liste in `SOURCE.json` übernehmen und den neuen
Archivhash und Versionszusatz in der Formula setzen.

Die Formula verwendet das Archiv per `file://` und benötigt lokal verfügbares
Rustup mit Rust 1.89.0 und einen vollständigen Cargo-Cache. Sie baut nur
`sensing-server` mit `--release --frozen --offline --no-default-features`.
Sie ist eine Vorlage für einen lokalen Tap. Es gibt keinen veröffentlichten
Tap, keine Bottle und keinen automatisch gestarteten Dienst. Die Installation
auf einem zweiten Mac und ein vollständiger Upgrade-Test stehen aus.

## Docker für Linux

`docker/Dockerfile.bll` benötigt BuildKit und zwei lokal verfügbare,
per Digest gebundene Images. Der Builder verwendet Rust 1.89.0 auf Debian
Bookworm mit C-Compiler, OpenSSL 3 und vorbefülltem Registry-Cache
`bll-sensing-registry`. Die Laufzeit verwendet Bookworm-slim. Der Build
prüft die Quelldateien und mit `ldd` die dynamischen Bibliotheken.
Setze `BLL_BUILDER_IMAGE` und `BLL_RUNTIME_IMAGE` auf diese Image-Referenzen
sowie `BLL_IMAGE` auf einen eindeutigen lokalen Tag.

```sh
docker build --network=none --pull=false -f docker/Dockerfile.bll \
  --build-arg BLL_BUILDER_IMAGE --build-arg BLL_RUNTIME_IMAGE -t "$BLL_IMAGE" .
docker compose -f docker/compose.bll.yml config --no-interpolate --quiet
```

Das Compose-Profil startet ohne Netz, Portfreigaben, zusätzliche Rechte oder
automatischen Neustart. UID 10001 benötigt Schreibrechte für die beiden
externen Datenverzeichnisse. Modelle sind schreibgeschützt. Das Profil dient
der Paketprüfung. Für die Bedienung im Browser siehe die isolierte Simulation
in der Installationsanleitung des Projekts. Ein vollständiger Linux-Build
und Laufzeittest bleiben offen.

## Manueller Start

`bll-sensing-server --help` benötigt keine Laufzeitkonfiguration. Der normale
Start setzt die bestehenden Authentisierungs- und Identitätsprüfungen voraus.
`RUVIEW_API_TOKEN` und `WDP_RUFIELD_SIGNING_SEED` ausschließlich zur Laufzeit
bereitstellen. Bestehende Gerätebindungen beibehalten. Die übrigen Variablen
sind in beiden Vorlagen gleich.

| Variable | Zweck |
| --- | --- |
| `BLL_SOURCE` | `esp32` oder ausdrücklich `simulated`. Die Wahl allein deaktiviert keine Radardienste. |
| `BLL_DATA_DIR` | Absoluter, bestehender Laufordner. Der Launcher wechselt dorthin, damit auch `data/recordings` außerhalb des Programms liegt. |
| `BLL_CAD_PROFILE_DIR` | Separater bestehender Katalog mit `observatory-experiments.sqlite3`. |
| `MODELS_DIR` | Absolutes, bestehendes Modellverzeichnis. |
| `BLL_BIND_ADDR`, `BLL_HTTP_PORT`, `BLL_WS_PORT` | Nativ standardmäßig Loopback auf 8080 und 8765. Der Steuerungshelfer bleibt deaktiviert. |

## Offline prüfen

```sh
python3.15 -B tests/test_bll_packaging.py
bash tests/test_docker_entrypoint.sh
```

Die Tests verwenden synthetische Eingaben. Für die Kontextprüfung sendet
die Docker-CLI an einen lokalen Test-Socket. Das prüft den Dateifilter.
Ob BuildKit die Dockerfile-spezifische Ignore-Datei lädt, prüft erst ein
echter Image-Build.
