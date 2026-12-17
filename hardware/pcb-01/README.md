# PCB-01

PCB-01 verbindet den ESP32-C3 mit dem HLK-LD2450 für den separaten
mmWave-Referenzpfad.

## KiCad-Quellen

- [Projekt](PCB-01.kicad_pro)
- [Schaltplan](PCB-01.kicad_sch)
- [Platine](PCB-01.kicad_pcb)
- [Projektspezifische Footprints](Project_Footprints.pretty/)

Die Footprint-Tabelle verwendet `${KIPRJMOD}` und benötigt keinen festen lokalen Pfad.

## Fertigungsdaten

- [Gerber- und Bohrdaten vom 6. August 2026](PCB-01-gerber-2026-08-06.zip)
- Größe des verlinkten Archivs in Git: 10.629 Bytes
- SHA-256:
  `d2d09b8e89b2ed7d69d39bfae3b4d7dad41534da3d0c9fce98afb598b599ed0d`

Das unveränderte Exportarchiv enthält Kupfer-, Lötstopp-, Pasten-,
Bestückungsdruck- und Platinenkonturlagen sowie PTH-/NPTH-Bohrdaten und die
Gerber-Jobdatei.

Die Ablage dokumentiert den verwendeten Fertigungsstand. Sie ist kein Ersatz
für eine erneute DRC-, Lagen- und Fertigungsprüfung vor einer Nachbestellung.

Der Hash gilt für den verlinkten ZIP-Container ohne macOS-Ressourcendateien. Alle zwölf Nutzdateien stimmen bytegenau mit den [einzelnen Exporten](gerber/Plot/) überein. Eine ZIP-Datei kann bei identischen Nutzdateien durch andere Metadaten eine andere Größe und Prüfsumme haben.

Die identische frühere [Software-Snapshot-Kopie des Exportarchivs](../../software/ruview/hardware/pcb-01/PCB-01-gerber-2026-08-06.zip) bleibt unverändert erhalten; die gepflegten KiCad-Quellen liegen in diesem Verzeichnis.
