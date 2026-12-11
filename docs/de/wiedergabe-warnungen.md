# Wiedergabe-Warnungen

Hubarr überwacht die laufenden Streams auf deinen Medienservern und sendet eine Benachrichtigung, wenn sie den Server oder die Verbindung zu stark belasten: zu viele gleichzeitige Transkodierungen, zu hohe Gesamtbandbreite oder eine 4K-Datei, die transkodiert wird.

Die Einstellungen findest du unter **Einstellungen → Automatisierung → Wiedergabe-Warnungen** (`/admin/settings/automation/playback-alerts`, Administratoren). Sie gelten für alle Konten.

## Quellen

Jede Minute, solange mindestens eine Regel aktiv ist, liest Hubarr die Streams jedes konfigurierten Dienstes unter [Plex](./plex.md), [Emby](./emby.md), [Jellyfin](./jellyfin.md), [Tautulli](./tautulli.md) und [Tracearr](./tracearr.md). Ein Dienst, der nicht antwortet, wird bei diesem Lesevorgang ausgelassen.

Ein von mehreren Quellen gesehener Stream wird **einmal gezählt**. Hubarr liest zuerst die Medienserver (Plex, Emby, Jellyfin), dann Tautulli und Tracearr, und verwirft einen Stream, der einem bereits gezählten entspricht:

- dieselbe Plex-Sitzung (Plex und Tautulli);
- oder derselbe Titel (Groß-/Kleinschreibung, Akzente, Satzzeichen und Episodencode werden ignoriert), vom selben Benutzer oder auf demselben Player gesehen.

## Regeln

| Regel                                       | Warnung, wenn                                                                                                      | Standard        |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------- |
| **Zu viele gleichzeitige Transkodierungen** | die Anzahl der transkodierten Streams über dem Limit liegt (1 bis 50)                                              | aus, Limit 3    |
| **Gesamtbandbreite überschritten**          | die kombinierte Bitrate der Streams über dem Limit liegt (1 bis 10.000 Mbit/s)                                     | aus, 100 Mbit/s |
| **4K-Datei transkodiert**                   | das Video einer 4K-Datei transkodiert wird (wenn nur Audio oder Untertitel konvertiert werden, wird das ignoriert) | aus             |

Die 4K-Regel benötigt die Auflösung der Quelldatei: Plex, Emby und Jellyfin liefern sie immer; Tautulli und Tracearr liefern sie in neueren Versionen.

## Benachrichtigungen

Warnungen werden als Ereignis **Wiedergabe-Warnung** (standardmäßig aktiv) an die [Benachrichtigungskanäle](./benachrichtigungen.md) gesendet, bei denen es angehakt ist, sowie an die Browser der Administratoren, die es abonniert haben.

- Ein Limit wird **beim Überschreiten** gemeldet: nichts weiter, solange es überschritten bleibt, und erneut, sobald es wieder unter das Limit gefallen ist und erneut überschritten wird, höchstens einmal pro Stunde.
- Eine transkodierte 4K-Datei wird **einmal pro Stream** gemeldet, mit Benutzer, Titel und Player.

## Letzte Messung

Die Karte **Letzte Messung** zeigt die Streams, Transkodierungen, die Gesamtbandbreite und die transkodierten 4K-Dateien der letzten Messung, die Uhrzeit, die gelesenen Quellen und die überschrittenen Regeln. **Jetzt prüfen** führt sofort eine Messung durch, auch wenn alle Regeln aus sind: praktisch, um die Limits anhand dessen festzulegen, was dein Server tatsächlich leistet.
