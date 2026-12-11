# Blockierte Downloads

Hubarr erkennt Downloads, die nicht mehr vorankommen, und legt sie in den Block **Zu erledigen** des [Dashboards](./dashboard.md#zu-erledigen), mit dem, was du brauchst, um sie zu behandeln.

## Was als blockiert gilt

Hubarr prüft die Download-Clients und die Warteschlangen von Radarr, Sonarr, Lidarr und Chaptarr alle 2 Minuten im Hintergrund:

- **qBittorrent**: ein Torrent, den qBittorrent selbst als blockiert meldet (`stalledDL`);
- **Transmission und Deluge**: ein Torrent, der heruntergeladen wird, unvollständig ist, ohne Quelle und ohne Geschwindigkeit;
- **Radarr, Sonarr, Lidarr und Chaptarr**: ein Eintrag der Warteschlange mit einer Warnung während des Downloads (bei Lidarr zeigt die Zeile den Künstler und das Album; bei Chaptarr den Autor und das Buch). Nach dem Download blockierte Importe bleiben in ihrer eigenen Zeile unter **Zu erledigen** (**Warteschlange öffnen**).

Ein Torrent und der Eintrag der Warteschlange, der ihm folgt (derselbe Download), erscheinen als eine Zeile. Usenet-Fehler werden von Radarr, Sonarr, Lidarr und Chaptarr selbst behandelt (Behandlung fehlgeschlagener Downloads).

Ein Download gilt nach **30 Minuten** ohne Fortschritt als **blockiert** (einstellbar). Der Zeitpunkt, zu dem Hubarr ihn zum ersten Mal gesehen hat, wird in der Datenbank behalten: Die Verzögerung übersteht einen Neustart. Eine Zeile verschwindet von selbst, sobald der Download wieder vorankommt. Solange ein Client oder eine Instanz nicht antwortet, bleiben ihre Zeilen unverändert.

## Unter Zu erledigen

Jede Zeile zeigt den Download, seinen Fortschritt, den Client oder die Instanz, wie lange er schon blockiert ist und, falls vorhanden, die Warnung von Radarr, Sonarr, Lidarr oder Chaptarr. Ihr Menü bietet je nach deinen Rechten:

| Aktion                                          | Wirkung                                                                                                                                                                                                                                      | Erforderliches Recht                                             |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| **Erneut versuchen**                            | Weist den Client an, die Tracker erneut zu kontaktieren (Reannounce). Die Verzögerung beginnt von vorn.                                                                                                                                      | Schreiben auf dem Torrent-Client                                 |
| **Entfernen, auf Sperrliste setzen und suchen** | Bei einem Download, dem Radarr, Sonarr, Lidarr oder Chaptarr folgt: entfernt ihn aus dem Client, setzt das Release auf die Sperrliste und startet eine neue Suche. Zuvor wird eine Bestätigung verlangt (der Fokus liegt auf **Abbrechen**). | Schreiben auf der Radarr-, Sonarr- oder Lidarr-Instanz, Chaptarr |
| **Ignorieren**                                  | Blendet die Zeile aus, bis der Download nicht mehr blockiert ist.                                                                                                                                                                            | Eines der beiden obigen Rechte                                   |

Ein Konto sieht nur die Zeilen der Clients oder Instanzen, die es lesen darf.

## Einstellungen

**Einstellungen → Automatisierung → Blockierte Downloads** (Administratoren):

| Einstellung              | Standard | Verwendung                                                                                                                                                                                        |
| ------------------------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Blockiert nach**       | 30 Min.  | Zeit ohne Fortschritt, bevor der Download gemeldet wird (1 bis 1.440 Minuten).                                                                                                                    |
| **Automatisch ersetzen** | aus      | Bei einem Download, dem Radarr, Sonarr, Lidarr oder Chaptarr folgt: nach der zusätzlichen Frist von selbst entfernen, sperren und erneut suchen. Jeder Austausch wird protokolliert und gemeldet. |
| **Zusätzliche Frist**    | 60 Min.  | Zeit, die nach der Meldung bis zum automatischen Austausch bleibt (15 bis 1.440 Minuten).                                                                                                         |

**Jetzt prüfen** führt sofort eine Prüfung aus.

## Benachrichtigungen

Sind [Benachrichtigungen](./benachrichtigungen.md) eingerichtet, wird ein Download einmal gemeldet, wenn er blockiert wird (**Blockierter Download**), und jeder automatische Austausch wird als **Automatische Aktion** gesendet.
