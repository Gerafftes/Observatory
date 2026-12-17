# Breadboard-Aufbau

[English](README.en.md)

Diese Seite dokumentiert die vorläufige mmWave-Breadboard-Variante mit
HLK-LD2450 und ESP32-C3, ihre Befestigungsteile und zusätzlichen Kondensatoren.
Der Gesamtaufbau sieht zwei getrennte ESP32-C3/LD2450-Referenzknoten vor;
ihre gemeinsame Abnahme ist offen. [Zur Hardwareübersicht](../README.md).

## Aufbau und CAD-Umfang

Das [STL-Modell des Breadboard-Körpers](Breadboard-Body.stl) ist im Repository enthalten. Es beschreibt den Halter für diesen Aufbau. Das separat beschriebene [ESP32-S3-Gehäuse](../esp32-s3-case/README.md) stammt aus einer anderen Quelle.

<img src="../../project-media/mmwave-breadboard-setup.jpeg" alt="Vorläufiger Breadboard-Aufbau mit HLK-LD2450 und ESP32-C3" width="700">

Das Foto dokumentiert den provisorischen Aufbau mit HLK-LD2450 und ESP32-C3.
Die Druckorientierung, das Material und die Passprobe sind noch nicht
validiert.

## Verdrahtung und Datenpfad

Das HLK-LD2450 sendet über UART an den ESP32-C3. Dieser leitet die
Radardaten über WLAN per UDP an Port `55010` des Sensing-Servers weiter.
Der Browser verbindet sich per HTTP und WebSocket mit dem Server.

<a href="../../project-media/mmwave-breadboard-wiring.png"><img src="../../project-media/mmwave-breadboard-wiring.png" alt="Verdrahtung von HLK-LD2450 und ESP32-C3 mit Stromversorgung, UART und Radar-Datenpfad"></a>

## Verwendete Befestigungsteile

| Teil | Spezifikation | Bezugslink |
|---|---|---|
| Heat-Set-Insert | M1.6 × 2.5 | [CNCKitchen: Heat Set Insert M1.6 × 2.5](https://cnckitchen.store/products/heat-set-insert-m1-6-100-pieces-kopie) |
| Installation Tip | M1.6 × 1 | [CNCKitchen: Installation Tips (Sammlung; der konkrete M1.6-×-1-Einsatz ist nicht separat archiviert)](https://cnckitchen.store/collections/soldering-tips-and-sets) |
| QUARKZMAN-Holzschrauben | M1.6 × 8 mm, Schlitz-Rundkopf, Messing, selbstschneidend, 40 Stück | — |

Die `40 Stück` entsprechen der für diesen Aufbau dokumentierten Beschaffung.
Händlerangebote und Packungsgrößen können sich ändern. Die Links sind daher
Bezugs- bzw. Vergleichslinks und keine Verfügbarkeitszusage. Einpress-
Temperatur und Passprobe sind noch nicht validiert.

## Breadboard-mmWave-Bauteile

| Bauteil | Spezifikation | Menge | Preis (Dokumentation) | Bezugslink |
|---|---|---:|---:|---|
| X7R-2,5 100N MUR | Vielschicht-Kerko, 100 nF, 50 V, X7R, 10 %, RM 2,5, Ammo | 1 | 0,10 € | [Reichelt: X7R-2,5 100N MUR](https://www.reichelt.de/de/de/shop/produkt/vielschicht-kerko_100_nf_50_v_x7r_10_rm_2_5_ammo-22853) |
| FC-A 10U 50 | Elko, radial, 10 µF, 50 V, RM 2,5, 105 °C, 1000 h, 20 % | 1 | 0,15 € | [Reichelt: FC-A 10U 50](https://www.reichelt.com/fr/fr/shop/produit/condensateur_electrolytique_radial_10_f_50_v_rm_2_5_105_c_-228384) |

Die Preise sind die im Projektstand dokumentierten Richtwerte zum Zeitpunkt der
Beschaffung und keine aktuelle Preiszusage.
