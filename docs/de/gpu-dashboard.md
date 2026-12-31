# gpu-dashboard verbinden

[gpu-dashboard](https://github.com/KilianMahe/gpu-dashboard) liest die Grafikkarten eines Linux-Servers (NVIDIA, AMD und Intel) und stellt ihre Messwerte über eine REST-API bereit. Hubarr zeigt sie auf der Seite **Grafikkarte** und in einem Widget der Startseite, zum Beispiel um zu sehen, ob eine Transkodierung wirklich über die Karte läuft. Die Seite ist Administratoren vorbehalten und erscheint im Seitenmenü im Abschnitt **Infrastruktur** (auf dem Handy unter **Mehr**), sobald gpu-dashboard konfiguriert ist.

## Voraussetzungen

gpu-dashboard läuft auf dem Server mit der Karte, und Hubarr muss es erreichen können. Mit einer NVIDIA-Karte:

```yaml
services:
  gpu-dashboard:
    image: ghcr.io/kilianmahe/gpu-dashboard:latest
    restart: unless-stopped
    init: true
    ports:
      - '7090:7090' # im Netzwerk geöffnet, damit Hubarr ihn erreicht
    environment:
      NVIDIA_DRIVER_CAPABILITIES: utility
      GPU_DASHBOARD_PASSWORD: ${GPU_DASHBOARD_PASSWORD} # mindestens 12 Zeichen
      GPU_DASHBOARD_API_KEY: ${GPU_DASHBOARD_API_KEY} # mindestens 24 Zeichen
    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: all
              capabilities: [gpu]
```

Das Beispiel des Projekts öffnet den Port nur auf dem Server selbst (`127.0.0.1:7090`): Öffne ihn wie oben, wenn Hubarr anderswo oder in einem anderen Container läuft. Für AMD- und Intel-Karten (experimentell) und alle Optionen siehe die [Dokumentation von gpu-dashboard](https://github.com/KilianMahe/gpu-dashboard#readme).

## Einrichtung

Unter **Einstellungen → Externe Dienste → gpu-dashboard**:

| Feld          | Wert                                                        |
| ------------- | ----------------------------------------------------------- |
| URL           | Adresse von gpu-dashboard, z. B. `http://192.168.1.10:7090` |
| API-Schlüssel | Der Wert von `GPU_DASHBOARD_API_KEY`                        |

**Testen** ruft `/api/v1/version` mit dem Schlüssel auf. gpu-dashboard erscheint dann auf der Seite [Monitoring](./monitoring.md) mit seiner Version, und seine Updates werden auf GitHub geprüft.

## Die Seite

Für jede Karte, mit Name und Treiber:

- **Auslastung**: Last der Karte, Videokodierung und -dekodierung (bei Intel eine einzige Video-Engine);
- **Videospeicher**: belegt, frei und gesamt;
- **Zustand**: Temperatur (orange ab 10 °C unter der Warnschwelle, rot darüber), Lüfter, Leistungsaufnahme und Takte.

Ein Messwert, den die Karte nicht liefert, wird nicht angezeigt statt als null: Viele Consumer-Karten geben zum Beispiel ihre Leistungsaufnahme nicht an.

**Verlauf** zeichnet Auslastung, Video, Speicher, Temperatur oder Leistung über 24 Stunden, 7 Tage oder 30 Tage, bei mehreren Karten für die in der Liste gewählte. Hubarr nimmt bei jeder Monitoring-Prüfung einen Messwert auf (standardmäßig jede Minute), bewahrt ihn 48 Stunden auf, bildet dann das Stundenmittel und bewahrt es 30 Tage auf.

Die Seite liest gpu-dashboard alle 10 Sekunden, solange sie geöffnet ist (mit der Aktualisierungsrate **System** der Anzeigeeinstellungen). Sind die Messwerte nicht lesbar, nennt sie den Grund: nicht erreichbar, Schlüssel abgelehnt oder Messwerte seit mehr als 3 Minuten eingefroren.

## Benachrichtigungen

Sind [Benachrichtigungen](./benachrichtigungen.md) eingerichtet, wird eine **Grafikkarten-Warnung** an Administratoren gesendet, wenn eine Karte für die gewählte Zeit über ihrer Temperaturschwelle bleibt. Die Einstellungsschaltfläche der Seite legt die Schwelle (standardmäßig 85 °C) und die Zeit (10 Minuten) fest.

## Startseite

Das Widget **Grafikkarte** der [Startseite](./dashboard.md) zeigt dieselben Messwerte, nur für Administratoren.
