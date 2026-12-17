# Quellen zu Wi-Fi-Sensing und Personenerfassung

Quellen zu CSI, Radar, Pose, Ortung und Vitalparametern. Die elf Ergänzungen zum TX/RX-Methodenvergleich wurden am 7. November 2026 anhand ihrer Primärquellen geprüft. Die älteren Einträge behalten ihren dokumentierten Prüfstand.

[Forschungsradar vom 27. November](#forschungsradar--27-november-2026) · [Weitere Quellen vom 11. und 12. Dezember](#weitere-quellen-vom-11-und-12-dezember-2026) · [TX/RX-Arbeitsplan](#quellen-zum-txrx-arbeitsplan) · [Videos](#videos) · [Quellen nach Thema](#quellen-nach-thema) · [Hintergrundquellen](#hintergrundquellen) · [Prüfstand](#prüfstand)

## Quellen zum TX/RX-Arbeitsplan

Die folgenden Arbeiten liefern Vergleichsmethoden für Frame-Zuordnung, Uhren und Radar. Ihre Ergebnisse sind an die jeweilige Hardware und den beschriebenen Versuch gebunden. Eine Übertragung auf Observatory benötigt eigene Nachweise.

| ID | Quelle | Befund für Observatory |
| --- | --- | --- |
| P11 | [VesperCSI (Preprint, 2026), Abschnitt VII](https://arxiv.org/html/2610.22581v1#S7) | Nummerierte TX-Frames erlauben eine Bilanz erwarteter und gespeicherter Sequenzen. Fehlende Sequenzen allein lokalisieren den Verlust nicht im Funk-, Firmware-, Treiber- oder Anwendungspfad. |
| P12 | [Fine-Grained Network Time Synchronization Using Reference Broadcasts (OSDI 2002)](https://www.usenix.org/conference/osdi-02/fine-grained-network-time-synchronization-using-reference-broadcasts) | Empfänger vergleichen ihre Uhren anhand desselben Broadcasts. So wird die unbekannte Verzögerung im Sender aus dem relativen Uhrenvergleich herausgenommen. |
| P13 | [OpenWiFiSync auf ESP32-S3 (Preprint, 2025), Abschnitte IV–V](https://arxiv.org/html/2511.14457v1#S4) | Gemeinsame AP-Beacons dienen zur Schätzung von Offset und Drift; GPIO-Signale prüfen den Uhrenbezug. Die Bindung an Observatorys CSI-Empfangsuhr und die Genauigkeit unter eigener Messlast sind gesondert zu prüfen. |
| P14 | [LoSRef (Preprint, 2026)](https://arxiv.org/html/2602.05344v1) | Der direkte Funkpfad dient als Referenz für Phase und Laufzeit. Der beschriebene Intel-WLAN-Aufbau ist ein Methodenvergleich; phasenkohärente ESP32-S3-Auswertung bleibt ein eigener Nachweis. |
| P15 | [SoundiFi, Autorenfassung (2026)](https://arxiv.org/abs/2602.21573) | Eine per Koaxialkabel abgesetzte Referenzantenne stabilisiert Laufzeit- und Pegelbezug bei 802.11ax. Das Verfahren bietet einen Vergleichsansatz für spätere Referenzmessungen. |
| P16 | [ORACLE: Methodik und Versuchsaufbau](https://arxiv.org/html/2208.14199) | Gemeinsame Bewegungstrajektorien dienen zur Zuordnung von Tracks und zur Kalibrierung relativer Radarpositionen und Ausrichtungen. Der TI-Radaraufbau ersetzt keine unabhängige Genauigkeitsprüfung der LD2450. |
| D04 | ESP-IDF v5.4. [CSI-Datenstruktur](https://github.com/espressif/esp-idf/blob/v5.4/components/esp_wifi/include/local/esp_wifi_types_native.h) · [CSI-API für ESP32-S3](https://docs.espressif.com/projects/esp-idf/en/v5.4/esp32s3/api-reference/network/esp_wifi.html#_CPPv422esp_wifi_set_csi_rx_cb13wifi_csi_cb_tPv) | Die Datenstruktur enthält Header-, Nutzlast- und Sequenzfelder. Verfügbarkeit und Lesbarkeit des konkreten WPA2/UDP-Pakets sind am tatsächlich eingesetzten Datenpfad zu prüfen. |
| G06 | Espressif ESP-CSI bei Commit `8633d67152db`. [CSI-Empfänger](https://github.com/espressif/esp-csi/blob/8633d67152db2808f141cc1595970aa9cf406045/examples/get-started/csi_recv/main/app_main.c) · [ESP-NOW-Sender](https://github.com/espressif/esp-csi/blob/8633d67152db2808f141cc1595970aa9cf406045/examples/get-started/csi_send/main/app_main.c) | Das Beispiel liest eine Sendernummer aus der Callback-Nutzlast eines ESP-NOW-Frames. Die Zuordnung ist für Observatorys WPA2-/UDP-Pakettyp eigenständig zu prüfen. |
| D05 | ESP-IDF v5.4. [UDP-Sendefehler](https://docs.espressif.com/projects/esp-idf/en/v5.4/esp32s3/api-guides/lwip.html#udp-send-failures) · [WLAN-Puffer und Speicherbedarf](https://docs.espressif.com/projects/esp-idf/en/v5.4/esp32s3/api-guides/wifi.html#wi-fi-buffer-configure) | Die Dokumentation beschreibt volle Sendepuffer als Ursache für `ENOMEM` und empfiehlt Fehlerprüfung sowie einen erneuten Versuch nach kurzer Verzögerung. Wirkung und Ressourcenbedarf einer konkreten Pufferkonfiguration benötigen einen eigenen Nachweis. |
| D06 | [ESP-IDF v5.4: Task Watchdog](https://docs.espressif.com/projects/esp-idf/en/v5.4/esp32s3/api-reference/system/wdts.html#task-watchdog-timer-twdt) | Beschreibt die Überwachung von Tasks, die zu lange nicht abgeben. Für die Zuordnung eines konkreten Resets zu einem Task werden die zugehörigen Diagnosebelege benötigt. |
| D07 | [Espressif: ESP32-S3 Series Datasheet](https://documentation.espressif.com/esp32_s3_datasheet_en.pdf) | Das WLAN des ESP32-S3 arbeitet bei 2,4 GHz mit 20 oder 40 MHz Kanalbandbreite. Ergebnisse breitbandiger Intel-WLAN-Aufbauten sind deshalb nicht unmittelbar übertragbar. |

## Forschungsradar · 27. November 2026

Ausgabe 04 · Berichtszeitraum 21.–27. November 2026

Vollständig empfangene CSI kann systematische Messfehler enthalten. Für
Observatory ist P17 der wichtigste Ansatz für eine Offline-Prüfung der
vorhandenen RX1–RX4-Daten. P18 hilft, den Einfluss des Sendesignals und
des Frame-Typs bei der Auswertung einzuordnen.

| ID | Primärquelle | Befund und Übertragbarkeit |
| --- | --- | --- |
| P17 | [Device-Referred Channel Sounding With Commodity Wi-Fi Receivers](https://arxiv.org/abs/2611.34769) | Prüft Subcarrier-Zuordnung, Reihenfolge der Empfangsketten, paketweisen Phasen- und Zeitabgleich, RSSI-Leistungsreferenz und Fensterkorrektur. Bei synthetischer Referenz lag die RMS-Laufzeitstreuung ohne Korrekturen um bis zu 191 % zu hoch. Nach Korrektur lag der Median-Bias zwischen −6 und +14 %. Die ergänzenden Messungen bei 5/6 GHz liefern eine Methodenvorlage für die Offline-Prüfung von RX1–RX4. |
| P18 | [Detecting Transmit Precoding in Commodity Wi-Fi Channel State Information](https://arxiv.org/abs/2611.33881) | Sendeseitiges Beamforming kann die gemessene CSI und daraus abgeleitete Kanalstatistiken verändern. Für TX1 den Frame-Typ dokumentieren und Messreihen nach Frame-Typ auswerten. Das Erkennungsverfahren benötigt mehrere räumliche Datenströme. |
| P19 | [Connected but Late](https://arxiv.org/abs/2611.30774) | Im BLE-Stresstest blieb die Verbindung bei bis zu elf Sekunden zusätzlicher Verzögerung bestehen. Für Observatory sind Verbindungsstatus, Paketverluste und Sample-Alter getrennte Messgrößen. Der Zahlenwert gilt für den BLE-Versuchsaufbau. |
| P20 | [FugaStream](https://arxiv.org/abs/2611.32732) | Das RGB-D-Streaming verarbeitet früh verfügbare Ansichten und ergänzt verspätete Ansichten später. Für Multi-RX-CSI ist das ein Architekturvergleich. Eine Übertragung erfordert eigene Regeln für Zeitfenster, fehlende Daten und Nachlieferungen. |
| P21 | [AutoRSP](https://arxiv.org/abs/2611.34754) | Bewertet Radar-Pipelines durch Simulation, Emulation und Ausführung auf realen Geräten. Für Observatory ist der mehrstufige Prüfablauf als Methodenvergleich relevant. |

Aus diesen Arbeiten ergibt sich weder ein neuer Nachweis für die
Sub-ms-Synchronisation von RX1–RX4 noch eine Lösung für TX1-`ENOMEM`
oder ein Leistungsvergleich für 160/240 MHz CPU-Takt. Diese Taktwerte
sind von den 20/40 MHz WLAN-Kanalbreite des ESP32-S3 zu unterscheiden.
[Espressif-Datenblatt](https://documentation.espressif.com/esp32_s3_datasheet_en.pdf)

## Videos

Kurzbeschreibungen aus den gelesenen YouTube-Transkripten.

| ID | Video | Kanal | Inhalt |
| --- | --- | --- | --- |
| V01 | [Capturing a Human Figure Through a Wall using RF Signals](https://www.youtube.com/watch?v=7LTr02cJkiA) | MIT CSAIL | RF Capture: Silhouetten durch Wände, Personenunterscheidung und Handverfolgung. |
| V02 | [Your WiFi Can See You. Here's How.](https://www.youtube.com/watch?v=0OdR8rRMz3I) | Bilawal Sidhu | Überblick über CSI, DensePose, WhoFi, Funkortung und Privatsphäre. |
| V03 | [Build a Wi-Fi Motion Detector](https://www.youtube.com/watch?v=7XwgxTXPJKM) | Innovate Yourself | ESP32 und LED mit **RSSI-Grenzwert**, obwohl der Titel CSI nennt. |
| V04 | [Measure Your Heart Rate with Wi-Fi!](https://www.youtube.com/watch?v=Cf6_PGuEiZY) | Nick Bild | Eigene Pulse-Fi-Nachimplementierung: ESP32-CSI, LSTM-Training und Vergleich mit Fingersensor. |
| V05 | [How to Stop Cops From Using Wi-Fi to See Through Walls](https://www.youtube.com/watch?v=LngDW3t36nc) | Hampton Law | Kommentar zu Überwachung, Routereinstellungen und US-Recht. |
| V06 | [AI Can See Without Cameras](https://www.youtube.com/watch?v=olaQ3-m271M) | Bilawal Sidhu | Überblick über Radar, kontaktlose Biometrie und umstrittene Ghost-Murmur-Berichte. |
| V07 | [This AI Senses Humans Through Walls](https://www.youtube.com/watch?v=kBFMsY5ZP0o) | Two Minute Papers | RF-Pose: kameragestütztes Training, mehrere Personen und Erfassung durch Wände. |

## Quellen nach Thema

### ESP32 und Wi-Fi

| ID | Quelle | Schwerpunkt |
| --- | --- | --- |
| G01 | [thejanu-dileepa / wifi-human-detector-esp32](https://github.com/thejanu-dileepa/wifi-human-detector-esp32) | Anwesenheit, CSI-Streaming und experimentelle Vitalparameter; PC-Klassifikator laut README mit RSSI-Fenstern. |
| G03 | [ruvnet / RuView](https://github.com/ruvnet/RuView) | Umfangreiches Projekt für Wi-Fi-Sensing, räumliche Erfassung und Vitalparameter. |
| G04 | [ashus3868 / Wi-Fi-Motion-Detector-ESP32](https://github.com/ashus3868/Wi-Fi-Motion-Detector-ESP32) | Begleitprojekt zu V03/T01; die dort gezeigte Umsetzung verwendet RSSI. |
| G05 | [andrisgauracs / wifi-sensing-kit](https://github.com/andrisgauracs/wifi-sensing-kit) | Drei ESP32-S3, RuView v0.8.8, Bewegungslernen mit Webcamlabels, zusätzliche Board-zu-Board-Funkstrecken und grobe Raumklassifikation. Geprüfter Commit: `7fb77fc0c0adb98bcf0a102d68fa8718b2f98625`. Nützlich für Datensammlung, Linkvergleich und einfache Modelle; kein Nachweis kontinuierlicher oder Mehrpersonen-Ortung. [Datierte Auswertung](wifi-sensing-kit-auswertung-20261012.md). |
| G07 | RavenScope · [Repository](https://github.com/tmanish/raven-scope) · [Signalpipeline](https://github.com/tmanish/raven-scope#how-it-works) · [CSI-Erweiterung](https://github.com/tmanish/raven-scope#extending-ravenscope) | RSSI-Vergleich für Anwesenheit und Bewegung laut Projekt-README. |
| T01 | [ESP32-Bewegungsmelder — Tutorial](https://www.innovationyourself.com/wi-fi-motion-detector-with-csi/) | RSSI-Grenzwert und LED; Titel nennt CSI. |
| P10 | [From CSI to Coordinates (2025)](https://www.mdpi.com/1999-5903/17/9/395) | Vier ESP32 und AP; Random Forest für 43 Rasterpositionen. Beste Konfiguration: drei Empfänger, 82,12 % Klassifikationsgenauigkeit. Ein Raum; Daten auf Anfrage. |
| D03 | ESP-NOW v5.4.1: [GitHub-Quelle](https://github.com/espressif/esp-idf/blob/v5.4.1/docs/en/api-reference/network/esp_now.rst) · [API-Dokumentation](https://docs.espressif.com/projects/esp-idf/en/v5.4.1/esp32/api-reference/network/esp_now.html) | Offizielle Transportgrundlage: Frames, Kanäle und Callbacks. Sendebestätigung gilt auf MAC-Ebene; CSI-Erfassung benötigt eigene Dokumentation. |

### Körperpose und Wiedererkennung

| ID | Quelle | Schwerpunkt |
| --- | --- | --- |
| P01 | RF-Pose (2018): [CVPR-Paper](https://openaccess.thecvf.com/content_cvpr_2018/html/Zhao_Through-Wall_Human_Pose_CVPR_2018_paper.html) · [MIT](https://rfpose.csail.mit.edu/) · [Scribd](https://de.scribd.com/document/400896617/Zhao-Through-Wall-Human-Pose-CVPR-2018-Paper) | 2D-Pose aus Funksignalen, kameragestütztes Training, auch durch Wände. Scribd-Spiegel ungeprüft. |
| P02 | [DensePose From WiFi](https://arxiv.org/abs/2301.00250) | Wi-Fi-Signale auf die menschliche Körperoberfläche abbilden. |
| A01 | [RF Capture — MIT-Bericht (2015)](https://news.mit.edu/2015/wireless-x-ray-vision-could-power-virtual-reality-smart-homes-hollywood-1028) | Silhouetten, Personenunterscheidung und Bewegungsverfolgung; Bezug zu V01. |
| P03 | [WhoFi (2025)](https://arxiv.org/abs/2507.12869) | Personenwiedererkennung aus Wi-Fi-CSI mit neuronalen Modellen. |
| P08 | [RDGait (2024)](https://dl.acm.org/doi/10.1145/3678552) | Gangbasierte Personenwiedererkennung mit einem mmWave-Radarchip. |

### Vitalparameter

| ID | Quelle | Schwerpunkt |
| --- | --- | --- |
| G02 | [nickbild / csi_hr](https://github.com/nickbild/csi_hr) | Pulse-Fi-Nachimplementierung mit ESP32, CSI und LSTM; Bezug zu V04/P04. |
| P04 | [Pulse-Fi (2025)](https://ieeexplore.ieee.org/abstract/document/11096342) | Herzfrequenzschätzung aus Wi-Fi-CSI mit kostengünstiger Hardware. |
| P05 | [Through the wall human heart beat detection (2024)](https://pmc.ncbi.nlm.nih.gov/articles/PMC10847523/) | Herzschlagerfassung durch Wände mit einkanaligem 24-GHz-CW-Radar. |
| P09 | [Vital-Radio (CHI 2015)](https://people.csail.mit.edu/hongzi/content/publications/VitalRadio-CHI.pdf) | Kontaktlose Atem- und Herzfrequenzmessung, auch bei mehreren Personen und aus einem anderen Raum. |
| D02 | [Portable Signs of Life Identifier (2019)](https://www.dhs.gov/sites/default/files/publications/portable_signs_of_life_updated-508c_v3.pdf) | DHS-Übersicht zur Lebenszeichenerkennung für Einsatz- und Rettungskräfte. |
| W02 | [Google Nest Hub: Sleep Sensing](https://support.google.com/googlehome/answer/10357288) | Produktdokumentation zu radarbasierter Bewegungs-, Atem- und Schlafanalyse. |

### Radar, Datensätze und weitere Funktechnik

| ID | Quelle | Schwerpunkt |
| --- | --- | --- |
| P06 | [mmWave-Ortung in komplexen Innenräumen (2024)](https://www.mdpi.com/2072-4292/16/14/2572) | 77-GHz-FMCW-Radar; Unterdrückung von Störreflexionen und Mehrwege-Geisterzielen. |
| PA01 | [US20110025546A1 — Radar durch Wände](https://patents.google.com/patent/US20110025546A1/en) | Patentveröffentlichung für ein mobiles Sense-Through-the-Wall-Radarsystem. |
| P07 | [mmWave-Emotionsdatensatz (2026)](https://www.nature.com/articles/s41597-026-07159-6) | Radar, PPG, Hautleitfähigkeit und subjektive Bewertungen von 15 Teilnehmenden. |
| PA02 | [US11698453B2 — Mobilfunk-Umgebungserfassung](https://patents.google.com/patent/US11698453B2/en) | Erteiltes Patent zur Umgebungserfassung mit Mobilfunksignalen. |
| A04 | [Ghost Murmur — Scientific American](https://www.scientificamerican.com/article/what-is-the-quantum-ghost-murmur-purportedly-used-in-iran-scientists/) | Fachliche Kritik an behaupteter Herzschlagerkennung über große Entfernungen mittels Quantenmagnetometrie. |

## Hintergrundquellen

Diese acht Quellen liefern überwiegend Kontext oder Überblicke. Für Implementierung und Leistungsnachweise sind die jeweiligen Originalarbeiten, Code und Messdaten maßgeblich.

| ID | Quelle | Begrenzter technischer Nutzen |
| --- | --- | --- |
| A02 | [Soldiers see through walls](https://www.army.mil/article/32868/soldiers-see-through-walls/) | Radarvorführung ohne reproduzierbare Methode oder Messdaten. |
| A03 | [Jio: Ausbau von 26-GHz-5G](https://www.ril.com/news-media/press-releases/jio-announces-nationwide-rollout-5g-based-connectivity-using-26-ghz-mm) | Kommunikationsnetzausbau; belegt keine Sensing-Funktion. |
| A05 | [AP: Rettungsaktion im Iran](https://apnews.com/article/iran-war-fighter-jet-rescue-trump-7d8cfb6d0fd400abdc71f8c9d67408fe) | Nachrichtenbericht; konkrete Erfassungstechnik bleibt unbekannt. |
| W01 | [ZaiNar](https://zainartech.com/) | Leistungsversprechen; auf der geprüften Homepage keine offenen Algorithmen oder nachvollziehbaren Benchmarkdaten. |
| D01 | [SBIR: Biometrics-at-a-distance](https://www.sbir.gov/awards/142821) | Forschungsziele; ausreichende Methodendetails und Messdaten fehlen auf der Förderseite. |
| V02 | [Bilawal Sidhu: WiFi Can See You](https://www.youtube.com/watch?v=0OdR8rRMz3I) | Überblick und Wegweiser zu Originalquellen. |
| V06 | [Bilawal Sidhu: AI Can See Without Cameras](https://www.youtube.com/watch?v=olaQ3-m271M) | Überblick über Radar und Biometrie; Aussagen anhand der Primärbelege prüfen. |
| V05 | [Hampton Law: Wi-Fi und Polizei](https://www.youtube.com/watch?v=LngDW3t36nc) | US-Rechtskommentar; kaum Details zur Signalverarbeitung oder technischen Validierung. |

## Weitere Quellen vom 11. und 12. Dezember 2026

### Forschungsarbeiten und Werkzeuge vom 11. Dezember

- [VesperCSI · Abstract](https://arxiv.org/abs/2610.22581)
- [Sparse Bayesian Sensing for Antenna Arrays](https://arxiv.org/abs/2611.07823)
- [Reliable Bistatic Ranging With Unreliable Communication Payloads](https://arxiv.org/abs/2611.07803)
- [A Beam-Switched Sparse Circular Array for Passive Wi-Fi Sensing](https://arxiv.org/abs/2611.02378)
- [Ray-Tracing-Based Dynamic Channel Sounding With Autoregressive Wi-Fi](https://arxiv.org/abs/2611.05970)
- [Dual-Parabola Interpolator](https://arxiv.org/abs/2611.14225)
- [Infrastructure Self-Calibration for Radio-Based Indoor Positioning](https://arxiv.org/abs/2611.15503)
- [BeamLens · Human Sensing through Wi-Fi Beamforming Feedback](https://arxiv.org/abs/2611.16185)
- [WiFo-R · Recurrent Channel Representation](https://arxiv.org/abs/2611.11275)
- [Wi-Fi-CSI für Sturzerkennung](https://arxiv.org/abs/2611.15532)
- [Gateway-Free Kafka Streaming from FPGA-Based Detectors](https://arxiv.org/abs/2611.22674)
- [SLED · Sensor SLicing from Edge to Datacenter](https://arxiv.org/abs/2611.21937)
- [Constellation Shaping for OFDM-ISAC Systems](https://arxiv.org/abs/2611.24271)
- [Traffic Characterization in Time-Sensitive and Deterministic Networking](https://arxiv.org/abs/2611.22744)
- [Minimized Data Traffic for Ultra-Precise Distributed Wireless Synchronization](https://arxiv.org/abs/2612.01674)
- [A Remote WiFi Performance Tool](https://arxiv.org/abs/2611.39557)
- [Wi-Fi-Based Positioning · Channel Charting App](https://arxiv.org/abs/2612.03925)
- [Channel Charting App · Quellcode](https://github.com/IIP-Group/wifi-pos-cc-app/)
- [Detection-Driven CSI-AoI Effective Capacity Maximization](https://arxiv.org/abs/2612.03042)
- [Joint Localization, Synchronization, and Mapping with Distributed Noncoherent Reception](https://arxiv.org/abs/2612.16363)
- [Geometric Calibration for Phase-free Sensing](https://arxiv.org/abs/2612.15894)
- [SLIM · Synthesizing Bespoke Streaming Jobs](https://arxiv.org/abs/2612.09179)
- [Reference-based Synchronization in Bistatic ISAC](https://arxiv.org/abs/2612.07030)
- [BeamMamba](https://arxiv.org/abs/2612.14895)
- [LoSRef · Abstract](https://arxiv.org/abs/2602.05344)
- [SoundiFi · DOI](https://doi.org/10.23919/EuCAP63536.2025.10999355)
- [ESP-IDF v6.2-beta1](https://github.com/espressif/esp-idf/releases/tag/v6.2-beta1)
- [ESP32-S3 · Wi-Fi Driver Overview](https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-guides/wifi-driver/overview.html)
- [Cisco · Wi-Fi 7 und Preamble Puncturing](https://www.cisco.com/c/en/us/td/docs/wireless/controller/9800/17-17/config-guide/b_wl_17_17_cg/m_wi-fi-7_operations.html)
- [FeitCSI](https://feitcsi.kuskosoft.com/)

### Technische Quellen zu TX1 vom 12. Dezember

- **ESP-IDF v5.4 · Beacon-Intervall** · [WLAN-API](https://docs.espressif.com/projects/esp-idf/en/v5.4/esp32s3/api-reference/network/esp_wifi.html) · [WLAN-Leitfaden](https://docs.espressif.com/projects/esp-idf/en/v5.4/esp32s3/api-guides/wifi.html) · [Beacon-Feld im Header](https://github.com/espressif/esp-idf/blob/v5.4/components/esp_wifi/include/esp_wifi_types_generic.h#L518)
- **ESP-IDF v5.4 · Timer und FreeRTOS** · [Timer-Task-Affinität](https://docs.espressif.com/projects/esp-idf/en/v5.4/esp32s3/api-reference/kconfig.html#config-esp-timer-task-affinity) · [ESP-Timer-Debugging](https://docs.espressif.com/projects/esp-idf/en/v5.4/esp32s3/api-reference/system/esp_timer.html#debugging-timers) · [FreeRTOS-Tick-Interrupts](https://docs.espressif.com/projects/esp-idf/en/v5.4/esp32s3/api-reference/system/freertos_idf.html#tick-interrupts)
- **Espressif · Ticket 19267** · [Issue](https://github.com/espressif/esp-idf/issues/19267)
- **Espressif · AP-Puffer mehrerer Stationen** · [Issue 13198](https://github.com/espressif/esp-idf/issues/13198)
- **ESP32-S3 · Betriebsart und Paketart** · [AP Sleep](https://docs.espressif.com/projects/esp-idf/en/v5.4/esp32s3/api-guides/wifi.html#ap-sleep) · [lwIP-Leitfaden](https://docs.espressif.com/projects/esp-idf/en/v5.4/esp32s3/api-guides/lwip.html)
- **NIST · IEEE 802.11bf Evaluation under Lossy and Jittery Conditions** · [Publikationsseite](https://www.nist.gov/publications/open-source-framework-ieee-80211bf-evaluation-under-lossy-and-jittery-conditions) · [PDF](https://tsapps.nist.gov/publication/get_pdf.cfm?pub_id=959928)
- **Practical Wi-Fi-based Motion Recognition Under Variable Conditions und Paketverlustmetriken** · [arXiv-Volltext](https://arxiv.org/html/2605.08308v2) · [RFC 3357](https://www.rfc-editor.org/rfc/rfc3357.html)
- **RuView · Sendepausen bei schwachem Uplink** · [Issue 1183](https://github.com/ruvnet/RuView/issues/1183) · [Pull Request 1193](https://github.com/ruvnet/RuView/pull/1193)
- **RuView · Rohdaten und verworfene Vital-Frames** · [Issue 2286](https://github.com/ruvnet/RuView/issues/2286)
- **ESP-IDF v5.4 · Lokale RX-Uhr** · [Zeitstempel im CSI-Header](https://github.com/espressif/esp-idf/blob/v5.4/components/esp_wifi/include/local/esp_wifi_types_native.h#L64)


## Prüfstand

Die fünf arXiv-Originalarbeiten aus dem Forschungsradar vom 27. November 2026 wurden anhand der veröffentlichten Abstracts geprüft.

G05 wurde am 12. Oktober 2026 anhand von README, Methodenbeschreibung, Firmwarepatch, Parser, Merkmalen, Modell-/Auswertecode und geführter Aufnahmeoberfläche bewertet. Es wurden keine Fremdprogramme ausgeführt und keine Geräte angesprochen. Die vom Autor genannten Klassifikationsergebnisse wurden nicht mit eigenen Messdaten reproduziert. Die [datierte Auswertung](wifi-sensing-kit-auswertung-20261012.md) trennt den damaligen Quellbefund, Übertragbarkeit und Messanforderungen. Die später gespeicherten Observatory-Ergebnisse und ihre offenen Grenzen stehen im [Projektstatus](../project/status.md). Die externen Quellen wurden für die öffentliche Fassung vom 4. November 2026 nicht erneut online geprüft.
