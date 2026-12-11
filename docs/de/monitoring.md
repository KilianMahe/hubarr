# Monitoring

Die Seite **Monitoring** verfolgt die Verfügbarkeit jedes konfigurierten Dienstes (außer TMDB, einer externen API, und Gluetun) und jeder aktiven Radarr-/Sonarr-Instanz, speichert ihren Verlauf und sagt dir, wenn ein Update erschienen ist. Sie ist Administratoren vorbehalten: Öffne sie über den Eintrag **Dienste** im Seitenmenü (Gruppe **Infrastruktur**, auf dem Smartphone die Seite **Mehr**), der auch anzeigt, wie viele dieser Dienste antworten (dieselbe Summe wie die Kachel **Online**), oder rufe `/monitoring` auf.

## So funktioniert es

Hubarr prüft jeden Dienst im Hintergrund, standardmäßig alle 60 Sekunden, unabhängig davon, ob jemand eine Seite geöffnet hat. Eine Prüfung ist dieselbe Anfrage wie die Karte **Dienste** und der Button **Testen** der Einstellungen (`system/status` für die \*arr, `app/version` für qBittorrent …): Sie hält fest, ob der Dienst geantwortet hat und wie lange es dauerte.

- **Status**: **Online** (antwortet in 750 ms oder weniger), **Langsam** (bis zu 2 Sekunden), **Sehr langsam** (darüber), **Nicht erreichbar** oder **Nicht erreichbar (pausiert)**, wenn Hubarr kurz wartet, bevor es einen Dienst erneut versucht, der nicht mehr antwortet.
- **Verfügbarkeit**: der Anteil erfolgreicher Prüfungen über die letzten 24 Stunden, 7 Tage und 30 Tage.
- **Verlauf**: Prüfungen werden 48 Stunden lang im Detail gespeichert, dann pro Stunde zusammengefasst und 90 Tage aufbewahrt. Der Verlauf übersteht Neustarts.

## Die Seite

Oben stehen vier Zahlen: Dienste online, durchschnittliche Verfügbarkeit über 24 Stunden, durchschnittliche Latenz und Anzahl verfügbarer Updates. **Aktualisieren** führt eine Prüfung aller Dienste auf einmal aus (Updates eingeschlossen).

Darunter eine Karte pro Dienst oder Instanz:

| Element       | Inhalt                                                                                                                                                                                                                                                                                                                                                  |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status        | Farbiger Punkt und Beschriftung; bei einem Ausfall, wie lange er schon besteht.                                                                                                                                                                                                                                                                         |
| Latenz        | Antwortzeit der letzten Prüfung.                                                                                                                                                                                                                                                                                                                        |
| Version       | Installierte Version, vom Dienst gelesen.                                                                                                                                                                                                                                                                                                               |
| Update        | **Version x.y.z verfügbar**, mit einem Link zu den Release Notes, wenn die Information von GitHub stammt.                                                                                                                                                                                                                                               |
| Verfügbarkeit | 24 Stunden, 7 Tage und 30 Tage, jeweils mit einer kleinen Anzeige.                                                                                                                                                                                                                                                                                      |
| Zeitleiste    | Ein Block pro Abschnitt des gewählten Zeitraums (30 Minuten bei 24 Stunden, 3 Stunden bei 7 Tagen, ein Tag bei 30 Tagen): grün, wenn jede Prüfung erfolgreich war, orange bei einem teilweisen Ausfall, rot, wenn der Dienst nie geantwortet hat, auf der leeren Schiene ohne Prüfungen. Zeiger über einen Block bewegen oder ihn antippen für Details. |
| **Latenz**    | Öffnet die durchschnittliche Latenz des Zeitraums als Flächendiagramm (eine Lücke, wo keine Prüfung erfolgreich war).                                                                                                                                                                                                                                   |

Der Umschalter **24 Std. / 7 Tage / 30 Tage** ändert den Zeitraum aller Zeitleisten.

## Speicherprognose

Unter den Diensten verfolgt der Abschnitt **Speicher**, wie voll deine Volumes werden, und schätzt, wann sie voll sein werden:

- die Festplatten, die einen **Stammordner** von Radarr oder Sonarr enthalten (jede aktive Instanz, eine von mehreren Instanzen gesehene Festplatte wird einmal gezählt, wie im Widget **Speicherplatz**);
- die [TrueNAS](./truenas.md)-**Pools** (nutzbare Kapazität, wie TrueNAS sie anzeigt).

Hubarr erfasst ihre Belegung **einmal pro Stunde**, zusammen mit den Dienstprüfungen, und bewahrt 90 Tage an Messwerten auf. Der Trend ist eine Gerade durch die Messwerte der letzten 30 Tage; er braucht mindestens 24 Stunden an Messwerten.

| Element              | Inhalt                                                                                                                                                                                                                   |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Belegung             | Belegter und gesamter Speicher, Prozentwert und Balken (orange ab 90 %, rot, wenn das Volume fast voll ist).                                                                                                             |
| Wachstum             | Durchschnittlich pro Tag hinzugekommener Speicher über den Zeitraum.                                                                                                                                                     |
| Voraussichtlich voll | Datum und verbleibende Tage, mit **Füllt sich bald** unter der Alarmschwelle; **Füllt sich nicht**, wenn der Trend flach ist, sinkt oder mehr als 5 Jahre entfernt liegt; **Noch nicht genug Messwerte** vor 24 Stunden. |
| Diagramm             | Tägliche Belegung der letzten 30 Tage, mit der Trendlinie.                                                                                                                                                               |

Die Volumes, die am ehesten voll werden, stehen zuerst. Das Dashboard-Widget **Speicherprognose** (Administratoren) zeigt dieselbe Liste in Kurzform.

## Versionen und Updates

Die installierte Version wird einmal pro Stunde gelesen und erneut, wenn ein Dienst zurückkehrt.

- **Radarr, Sonarr, Prowlarr, [Plex](./plex.md) und [TrueNAS](./truenas.md)** melden ihre eigenen Updates: Hubarr zeigt die neueste Version, die sie anbieten.
- Bei den anderen Diensten (Bazarr, qBittorrent, Transmission, Deluge, SABnzbd, NZBGet, Tautulli, Emby, Jellyfin, Seerr, Tracearr) vergleicht Hubarr die installierte Version mit dem **neuesten auf GitHub veröffentlichten Release** des Projekts (Vorabversionen ausgenommen), alle 6 Stunden geprüft.

Gluetun hat keine Version zum Vergleichen.

Die neuen Versionen von Hubarr selbst werden gleichzeitig aus seinem öffentlichen Repository geprüft: siehe [Hinweis auf eine neue Version](./erster-start.md#hinweis-auf-eine-neue-version).

GitHub wird anonym und nur für die Dienste kontaktiert, die du nutzt (und Hubarr selbst). Entferne in den Einstellungen das Häkchen bei **Auf GitHub nach Updates suchen**, und Hubarr kontaktiert GitHub nie.

## Einstellungen

Der Regler-Button der Seite führt zu **Einstellungen → Automatisierung → Monitoring** (`/admin/settings/automation/monitoring`), gemeinsam für alle Administratoren:

| Einstellung                        | Standard | Verwendung                                                                                                                                       |
| ---------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Prüfintervall**                  | 60 s     | Zeit zwischen zwei Prüfungen jedes Dienstes (30 bis 3.600 Sekunden).                                                                             |
| **Warnverzögerung**                | 5 Min.   | Ununterbrochene Ausfallzeit vor der Benachrichtigung **Dienst nicht erreichbar** (1 bis 240 Minuten).                                            |
| **Auf GitHub nach Updates suchen** | an       | Siehe oben.                                                                                                                                      |
| **Speicherwarnung**                | 30 Tage  | **Speicher fast voll** wird gesendet, wenn das voraussichtliche Datum, an dem ein Volume voll ist, näher als dieser Wert liegt (1 bis 365 Tage). |

## Benachrichtigungen

Wenn [Benachrichtigungen](./benachrichtigungen.md) eingerichtet sind, sendet das Monitoring:

- **Dienst nicht erreichbar**, einmal pro Ausfall, nach der Warnverzögerung: Eine kurze Unterbrechung bleibt still;
- **Dienst wieder erreichbar**, wenn ein Dienst, der als nicht erreichbar gemeldet war, wieder antwortet;
- **Update verfügbar**, einmal pro neuer Version;
- **Neue Hubarr-Version**, einmal pro neuer Version von Hubarr;
- **Speicher fast voll**, wenn das voraussichtliche Datum, an dem ein Volume voll ist, näher als der Speicherwarnung liegt, höchstens einmal pro Woche und Volume.

Ein Ausfall, der beim Neustart von Hubarr andauert, wird dort aufgegriffen, wo er war: Er wird weder doppelt gemeldet noch vergessen.
