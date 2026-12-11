# Fehlerbehebung und FAQ

## Die Protokolle lesen

### Seite Protokolle {#logs-page}

Administratoren finden die letzten 1.000 Protokolleinträge im Abschnitt **Protokolle** der [Einstellungen](./einstellungen.md#protokolle) (`/admin/settings/system/logs`; die frühere Adresse `/admin/logs` führt dorthin), ohne ein Terminal zu öffnen:

- nach Mindestlevel, nach Dienst und nach Text (Meldung und Details) filtern;
- auf einen Eintrag klicken, um seine Details zu sehen, und ihn als JSON **Kopieren**, um ihn einem Fehlerbericht beizufügen;
- **Herunterladen** speichert die gefilterten Einträge als `.jsonl`-Datei (ein JSON-Eintrag pro Zeile);
- die Liste wird alle 5 Sekunden aktualisiert, solange **Automatisch aktualisieren** aktiviert ist.

Schlägt ein Aufruf eines Dienstes fehl, nennt der Eintrag den Dienst und die Instanz, die aufgerufene Methode und den Pfad, den HTTP-Status oder Netzwerkfehlercode (`ECONNREFUSED`, `ENOTFOUND`, Timeout…), die Dauer und ob Hubarr den Dienst nun als nicht erreichbar betrachtet (`circuit: open`: Aufrufe werden 10 Sekunden lang übersprungen).

Geheimnisse werden maskiert, bevor irgendetwas protokolliert wird, auf der Seite wie in der Ausgabe des Containers: API-Schlüssel, Tokens, Passwörter, `Authorization`-Header, Cookies, Zugangsdaten in URLs und sensible URL-Parameter (`apikey=`, `token=`…) werden durch `[redacted]` ersetzt.

Die Einträge werden im Arbeitsspeicher gehalten: Sie beginnen bei jedem Neustart von vorn. Standardmäßig behält die Seite dasselbe Level wie die Konsole (`HUBARR_LOG_LEVEL`, `warn`). Um mehr Details auf der Seite zu behalten, ohne die Konsole gesprächiger zu machen, setze `HUBARR_LOG_BUFFER_LEVEL=info`.

### Ausgabe des Containers

```sh
docker logs -f hubarr
```

Für mehr Details setze `HUBARR_LOG_LEVEL` auf `info` oder `debug` und starte den Container neu. Auf dem Level `debug` protokolliert Hubarr auch die Zähler von Cache und Echtzeit.

## Ich habe mein Passwort vergessen

Es gibt kein Zurücksetzen per E-Mail. Auf dem Rechner, der Hubarr hostet:

```sh
docker exec -it hubarr hubarr user:reset-password admin@example.com
```

Der Befehl fragt zweimal nach dem neuen Passwort und schließt dann alle Sitzungen des Kontos.

## „Zu viele Versuche“ bei der Anmeldung

Nach 5 Fehlversuchen in 15 Minuten wird die Anmeldung für dieses Konto und diese IP-Adresse bis zum Ende des Zeitfensters gesperrt; nach 10 Versuchen auf demselben Konto, von beliebiger Adresse, wartet jeder neue Versuch eine sich verdoppelnde Verzögerung (1 s, 2 s, 4 s… bis zu 1 Minute), außer von den Adressen, von denen sich das Konto in den letzten 30 Tagen angemeldet hat; die Verzögerung wird durch eine erfolgreiche Anmeldung oder nach 15 Minuten ohne Versuche aufgehoben. Eine aktive Sitzung oder `hubarr user:reset-password` bleiben verfügbar. Prüfe hinter einem Reverse Proxy, dass `HUBARR_TRUST_PROXY` den Proxy abdeckt: Sonst scheint jeder Besucher von derselben Adresse zu kommen, der des Proxys.

## Ein Dienst wird als nicht erreichbar angezeigt

1. Öffne **Einstellungen → Dienste** und klicke auf **Testen**: Die Meldung nennt die Ursache (Dienst nicht erreichbar, Zugangsdaten abgelehnt, 403, 404, Dienstfehler, Host von SABnzbd abgelehnt…).
2. Die URL muss **vom Hubarr-Container aus** erreichbar sein, nicht von deinem Browser aus. Laufen die Dienste im selben Docker-Netzwerk, verwende den Containernamen (`http://radarr:7878`); andernfalls die IP-Adresse des Rechners. `localhost` ist der Hubarr-Container selbst.
3. Nach einem Ausfall wartet Hubarr 10 Sekunden, bevor es einen Dienst erneut abfragt: Verwende **Erneut versuchen** im Banner, um es sofort zu versuchen.
4. Link-lokale Adressen (`169.254.x.x`) und andere Schemata als `http`/`https` werden aus Sicherheitsgründen abgelehnt.

## Der Container startet nicht

| Meldung                                                              | Ursache und Lösung                                                                                                                                   |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `variables d'environnement invalides` (ungültige Umgebungsvariablen) | Eine Variable hat einen falschen Wert: Die Meldung nennt sie                                                                                         |
| `EACCES` auf `/data`                                                 | Der Container läuft mit `user:` und kann nicht in den Ordner schreiben: Entferne `user:` und setze `PUID`/`PGID`, oder `chown -R <uid>:<gid> ./data` |
| Datenbank neuer als die Anwendung                                    | Du bist zu einer älteren Version zurückgekehrt: Installiere die neuere erneut oder stelle `hubarr.db.bak` wieder her                                 |

## Sicherung und Wiederherstellung

Der gesamte Zustand von Hubarr liegt in `/data` (standardmäßig das Volume `hubarr_data`): `hubarr.db` (Datenbank), `hubarr.db.bak` (vor jeder Schemaaktualisierung erstellte Kopie) und `avatars/`.

```sh
docker compose stop
# Back up the volume to hubarr-data.tar.gz (current folder)
docker run --rm -v hubarr_hubarr_data:/data -v "$PWD":/backup alpine \
  tar czf /backup/hubarr-data.tar.gz -C /data .
# Restore
docker run --rm -v hubarr_hubarr_data:/data -v "$PWD":/backup alpine \
  sh -c 'rm -rf /data/* && tar xzf /backup/hubarr-data.tar.gz -C /data'
docker compose start
```

Compose stellt dem Volume den Projektnamen voran (`docker volume ls` bestätigt ihn); bei einem Host-Ordner (`./data:/data`) kopierst du einfach diesen Ordner, während der Container gestoppt ist.

Der **Export** unter **Einstellungen → Sicherung** erzeugt eine JSON-Datei mit der Dienstkonfiguration und den Einstellungen, die du in eine andere Installation importieren kannst.

## Die App lässt sich auf meinem Handy nicht installieren

Die Installation einer PWA erfordert HTTPS. Siehe [Mobile App](./mobile-app.md).

## Der iCal-Feed synchronisiert nicht in meiner Kalender-App

Der Feed `/calendrier.ics` erfordert eine Hubarr-Sitzung: Er funktioniert in einem angemeldeten Browser, aber noch nicht in Kalender-Apps, die das Sitzungs-Cookie nicht senden.
