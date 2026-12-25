# Host

Die Seite **Host** zeigt die Ressourcen der Maschine, auf der Hubarr läuft, direkt aus dem Hubarr-Container gelesen: nichts zu konfigurieren, kein zusätzlicher Dienst, kein Zugriff auf Docker. Sie ist Administratoren vorbehalten und erscheint im Seitenmenü im Bereich **Infrastruktur** (auf dem Handy unter **Mehr**).

## Die Seite

- **Kopfzeile**: Hostname, Kernel-Version und Laufzeit der Maschine;
- **CPU**: Modell, Ring mit der durchschnittlichen Auslastung, Kerne und Threads, höchste Auslastung, heißester Kern, sofern die Maschine Temperaturen pro Kern bereitstellt, **Last** über 1, 5 und 15 Minuten sowie ein Balkendiagramm der Auslastung jedes Threads;
- **Arbeitsspeicher**: Gesamtspeicher, aufgeteilt in Programme, Cache und Puffer (auf Anforderung freigegeben) und freien Speicher, dazu der genutzte Swap;
- **Hubarr**: CPU seines Containers (100 % = ein Kern), Speicher seines Containers im Verhältnis zu seinem Limit, Speicher des Prozesses und seines JavaScript-Heaps, Verzögerung der Event-Loop (Durchschnitt und 99. Perzentil), Größe der SQLite-Datenbank und Laufzeit;
- **Volumes**: jedes im Container eingehängte Dateisystem (zuerst `/data`, dann deine Medienordner), jedes nur einmal gezählt, auch wenn es mehrfach eingehängt ist, mit seinem belegten Speicherplatz, orange 10 Punkte unter dem Alarmschwellenwert und rot darüber;
- **Temperaturen**: die Sensoren, die die Maschine bereitstellt (Prozessor, NVMe-Laufwerke, Chipsatz …), eingefärbt nach ihren eigenen Schwellenwerten oder, ohne diese, nach dem Temperaturalarm;
- **Netzwerk**: eine Karte pro Schnittstelle mit Adresse, Verbindungsstatus, aktuellen eingehenden und ausgehenden Raten und der letzten Stunde. Ein Administrator blendet eine ungenutzte Schnittstelle mit ihrer Schaltfläche **Ausblenden** aus und zeigt sie in den Seiteneinstellungen wieder an;
- **Verlauf**: CPU (Maschine und Hubarr), Speicher (Programme, Swap und Container von Hubarr), CPU-Temperatur oder Netzwerk über 24 Stunden, 7 Tage oder 30 Tage. Bei jeder [Monitoring](./monitoring.md)-Prüfung (standardmäßig jede Minute) wird ein Messwert erfasst, 48 Stunden aufbewahrt, dann pro Stunde gemittelt und 30 Tage aufbewahrt.

## Was der Container sieht

Hubarr liest `/proc`, `/sys` und seine cgroup, die jeder Container lesen kann. Einige Werte hängen davon ab, wie der Container gestartet wird:

- **Netzwerk**: Beim Standard-Bridge-Netzwerk sieht Hubarr nur **seine eigene** Schnittstelle, und die Seite weist darauf hin. Um das Netzwerk der Maschine zu verfolgen, starte den Container mit `network_mode: host` (Compose) oder `--network host`; die virtuellen Schnittstellen von Docker (`veth…`, `br-…`, `docker0`) werden dann ausgelassen.
- **Volumes**: Nur die im Container eingehängten Ordner werden aufgelistet. Hänge deine Medienordner ein (schreibgeschützt genügt), um ihren Speicherplatz zu verfolgen.
- **Temperaturen**: Sie stammen aus `/sys/class/hwmon` (oder `/sys/class/thermal`); eine virtuelle Maschine oder manche NAS liefern keine, und der Bereich wird dann ausgeblendet.
- **CPU, Arbeitsspeicher, Last und Laufzeit** sind immer die der Maschine.

```yaml
services:
  hubarr:
    image: ghcr.io/kilianmahe/hubarr:latest
    network_mode: host # network of the machine on the Host page
    volumes:
      - hubarr_data:/data
      - /mnt/media:/media:ro # space of the media volume on the Host page
```

## Benachrichtigungen

Sind [Benachrichtigungen](./benachrichtigungen.md) eingerichtet, wird eine **Host-Warnung** an Administratoren gesendet:

- wenn CPU, Arbeitsspeicher oder CPU-Temperatur für die gewählte Zeit über ihrem Schwellenwert bleiben;
- wenn ein Volume seinen Füllschwellenwert überschreitet (höchstens einmal alle 6 Stunden pro Volume).

Die Einstellungsschaltfläche der Seite legt die Schwellenwerte für CPU und Arbeitsspeicher (standardmäßig 90 %), die CPU-Temperatur (85 °C), die Zeit (10 Minuten), den Füllschwellenwert eines Volumes (90 %) und die angezeigten Netzwerkschnittstellen fest (ausgeblendete verschwinden auch aus der Netzwerksumme des Verlaufs).

## Startseite

Ohne [TrueNAS](./truenas.md) und [Glances](./glances.md) übernimmt das Widget **Serverlast** der [Startseite](./dashboard.md) Prozessor und Netzwerk der Seite Host.
