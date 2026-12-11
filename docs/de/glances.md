# Glances verbinden

[Glances](https://github.com/nicolargo/glances) ist ein Systemmonitor, der seine Messwerte über eine REST-API bereitstellt. Hubarr liest sie, um die Ressourcen eines Rechners **und seiner Container** auf der Seite **Glances** anzuzeigen, ohne je Docker selbst anzufassen: Glances behält den Docker-Socket auf seiner Seite. Die Seite ist Administratoren vorbehalten und erscheint im Seitenmenü im Abschnitt **Infrastruktur** (auf dem Handy unter **Mehr**), sobald Glances konfiguriert ist.

## Voraussetzungen

- **Glances 5.0 oder neuer**, im Webserver-Modus gestartet (`glances -w`). Hubarr verwendet die API v5 (`/api/5`); ein älteres Glances stellt nur `/api/4` bereit, und die Seite weist dann darauf hin, dass Glances 5 erforderlich ist.
- Ein Glances, also vorerst ein Rechner.

Ein Compose-Beispiel, das Netzwerk, Festplatten und Container des Rechners sieht:

```yaml
services:
  glances:
    image: nicolargo/glances:latest-full
    restart: unless-stopped
    pid: host
    network_mode: host # network interfaces of the machine
    environment:
      - GLANCES_OPT=-w # web server mode (API on port 61208)
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock:ro # containers (Glances only)
      - /:/rootfs:ro # file systems of the machine
```

- Ohne `network_mode: host` sieht Glances nur das Netzwerk seines eigenen Containers.
- Ohne eingebundenes Root (`/:/rootfs:ro`) sieht es nur die Dateien seines eigenen Containers; die Dateien, die Docker darin einbindet (`/etc/hosts`, `/etc/hostname`, `/etc/resolv.conf`), werden stets ausgelassen.
- Glances in einem Container nennt die Container-ID als Hostnamen: Lege in den Einstellungen der Seite einen **Rechnernamen** fest.

Um die API zu schützen, starte Glances mit `--password` (und optional `--username`, standardmäßig `glances`).

## Einrichtung

Unter **Einstellungen → Externe Dienste → Glances**:

| Feld         | Wert                                                                                     |
| ------------ | ---------------------------------------------------------------------------------------- |
| URL          | Adresse von Glances, z. B. `http://192.168.1.10:61208`                                   |
| Benutzername | Nur, wenn du ihn mit `--username` geändert hast (standardmäßig wird `glances` verwendet) |
| Passwort     | Nur, wenn Glances mit `--password` gestartet wurde                                       |

**Testen** ruft `/api/5/version` auf. Glances erscheint dann auf der Seite [Monitoring](./monitoring.md) mit seiner Version, und seine Updates werden auf GitHub geprüft.

## Die Seite

Die **Kopfzeile** zeigt den Rechnernamen, das System, den Kernel, die Laufzeit und die Glances-Version. Die Seite hat vier Tabs (der geöffnete Tab bleibt in der Adresse erhalten, sodass ein Link ihn direkt öffnet).

### Ressourcen

- **CPU**: Modell, durchschnittliche Auslastung, Kerne und Threads, Balken pro Thread, heißester Kern und **Last** über 1, 5 und 15 Minuten;
- **Arbeitsspeicher**: Programme, Cache (auf Anforderung zurückgegeben), freier Speicher und Swap;
- **Volumes**: belegter Speicherplatz jedes Dateisystems;
- **Datenträger**: Lese- und Schreibraten jeder ganzen Festplatte (Partitionen werden ausgelassen);
- **Temperaturen**: die Temperatursensoren, mit ihren Schwellenwerten, wenn diese plausibel sind;
- **Grafikkarten**: Auslastung, Speicher und Temperatur, wenn Glances welche meldet;
- **Netzwerk**: eine Karte pro echter Schnittstelle (virtuelle Docker-Schnittstellen werden ausgelassen), aktuelle Raten und die letzte Stunde; **Ausblenden** entfernt eine ungenutzte Schnittstelle, die in den Einstellungen wieder angezeigt wird;
- **Verlauf**: CPU, Arbeitsspeicher (Programme, Swap und alle Container), CPU-Temperatur oder Netzwerk über 24 Stunden, 7 Tage oder 30 Tage. Glances behält nur einige Stunden: Hubarr erfasst bei jeder Monitoring-Prüfung (standardmäßig jede Minute) einen Messwert, behält ihn 48 Stunden, mittelt ihn dann pro Stunde und behält ihn 30 Tage.

### Container

Name und Image, Status, CPU (100 % = ein Kern), Speicher, Netzwerk- und Festplattenraten, Laufzeit. Die Liste wird nach Name oder Image gefiltert und nach jeder Spalte sortiert (ein Sortiermenü auf dem Handy), die anspruchsvollsten zuerst.

### Prozesse

Zähler von Glances (Prozesse, laufend, schlafend, Threads), dann die Prozesse mit PID, Name und Befehlszeile, Benutzer, Status, CPU, Speicher (resident, mit seinem Anteil am Gesamten beim Darüberfahren), Threads und Festplattenraten. Die Suche (Name, Befehl, Benutzer oder PID) und die Sortierung gelten für die gesamte Liste; die ersten 100 werden angezeigt.

### Warnungen

Die Schwellenwerte, die Glances überwacht (CPU, Last, Arbeitsspeicher, Swap, Volumes, Sensoren…), mit seinen eigenen Schwellenwerten:

- **Laufend**: die Messwerte, die noch über ihrem Schwellenwert liegen, mit ihrem Level, Wert und seit wann;
- **Verlauf**: die letzten Levelwechsel, die Glances behält (bis zu 200, verloren beim Neustart von Glances), die neuesten zuerst, mit den anspruchsvollsten Prozessen zum Zeitpunkt einer CPU-Warnung.

Die Seite liest Glances alle 10 Sekunden, solange sie geöffnet ist (mit der Aktualisierungsrate **System** der Anzeigeeinstellungen), jeweils ein Plugin; die Anzahl der Systeme und Kerne wird nur alle 10 Minuten neu gelesen, und die Prozesse und Warnungen nur, solange ihr Tab geöffnet ist.

## Startseite

Ohne [TrueNAS](./truenas.md) übernimmt das Widget **Serverlast** der [Startseite](./dashboard.md) CPU und Netzwerk der Seite Glances; ohne Glances ebenfalls die der Seite [Host](./host.md).
