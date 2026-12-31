# Benachrichtigungen

Hubarr kann seine Ereignisse an einen oder mehrere **Kanäle** senden:

- [ntfy](https://ntfy.sh): Die ntfy-App (Android, iOS, Web, Desktop) zeigt sie auf deinem Handy oder Computer an, über den öffentlichen Dienst `ntfy.sh` oder deinen eigenen Server;
- **Discord**: eine Nachricht in einem Kanal deines Servers, über einen Webhook;
- [Pushover](https://pushover.net): die Pushover-App (Android, iOS, Desktop);
- **Webhook**: eine signierte JSON-Anfrage an deine eigene Adresse (Hausautomation, Skripte …).

Die Einstellung ist global und Administratoren vorbehalten: **Einstellungen → Benachrichtigungen**. Jeder Kanal hat seine eigenen Ereignisse und Prioritäten und ist von den anderen unabhängig: Ein Ausfall von Discord verzögert oder verhindert die ntfy-Benachrichtigungen nicht. Jedes Konto kann außerdem [Benachrichtigungen im Browser](#browser-benachrichtigungen-web-push) erhalten, über sein Profil.

## Kanäle

**Kanal hinzufügen** bietet die vier Typen an. Jeder Kanal hat einen **Namen** (in der Liste und im Verlauf angezeigt) und einen Schalter **Aktiv**, der das Senden stoppt, ohne die Einrichtung zu verlieren. Die Liste zeigt pro Kanal den Typ, die Anzahl der angehakten Ereignisse und den Status: **Aktiv**, **Deaktiviert** oder **Unvollständig**, wenn ein Pflichtfeld fehlt.

Wie bei den Diensten kehren Geheimnisse nie zum Browser zurück: Nach dem Speichern bleibt das Feld leer mit dem Hinweis **Gespeichert, leer lassen zum Beibehalten**. Sie sind nicht Teil des Konfigurationsexports.

### ntfy

| Feld                  | Verwendung                                                                                                                                                                                                                                |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Serveradresse**     | Standardmäßig `https://ntfy.sh` oder die Adresse deines eigenen ntfy-Servers.                                                                                                                                                             |
| **Topic**             | Das Topic, das deine ntfy-App abonniert: Buchstaben, Ziffern, `-` und `_`, höchstens 64 Zeichen. Auf `ntfy.sh` kann jeder, der das Topic kennt, es lesen: Wähle einen schwer zu erratenden Namen oder schütze es mit einem Zugriffstoken. |
| **Authentifizierung** | **Keine**, **Zugriffstoken** (ein ntfy-Token, `tk_…`) oder **Benutzername und Passwort**. **Gespeicherte Zugangsdaten löschen** entfernt ein gespeichertes Token oder Passwort.                                                           |

### Discord

Öffne in Discord die Einstellungen des Kanals, dann **Integrationen → Webhooks → Neuer Webhook** und **Webhook-URL kopieren**. Füge sie in **Webhook-Adresse** ein: Sie enthält das Token des Webhooks, daher zeigt Hubarr sie nach dem Speichern nicht mehr an.

Jede Benachrichtigung ist ein Embed mit Titel, Nachricht, einem Link zur betroffenen Hubarr-Seite und einer Farbe, die dem Schweregrad des Ereignisses folgt (rot für einen nicht erreichbaren Dienst oder eine TrueNAS-Warnung, orange für einen blockierten Download oder eine Wiedergabe-Warnung, grün für einen wieder erreichbaren Dienst oder einen abgeschlossenen Download, sonst blau). Discord kennt keine Priorität. Erwähnungen wie `@everyone` in einem Namen werden nie ausgelöst.

### Pushover

Erstelle eine Anwendung auf [pushover.net](https://pushover.net/apps/build) und trage ihr **Anwendungs-Token** (API Token) sowie deinen **Benutzer- oder Gruppenschlüssel** ein (beide 30 Buchstaben und Ziffern). **Geräte** ist optional: durch Kommas getrennte Gerätenamen oder leer für alle. Die Prioritäten folgen der Skala von ntfy: **Min** ist stumm (Pushover -2), **Niedrig** ist leise (-1), **Standard** ist normal (0), **Hoch** und **Dringend** sind hoch (1). Hubarr verwendet nie die Notfallpriorität von Pushover, die eine Bestätigung erfordert.

### Webhook

Hubarr sendet für jede Benachrichtigung eine `POST`-Anfrage mit JSON-Body an die **Empfangsadresse**. Hubarr erzeugt das **Signaturgeheimnis**, wenn der Kanal gespeichert wird, und zeigt es **einmalig** an: Kopiere es dann und bewahre es beim Empfänger auf. **Secret neu erzeugen** liefert ein neues; das alte funktioniert sofort nicht mehr.

```json
{
  "version": 1,
  "id": "9b2f6c1e-5d1a-4c55-a0e4-0c8f3a7d2b61",
  "event": "service_down",
  "severity": "error",
  "priority": 4,
  "title": "Radarr unreachable",
  "message": "Radarr has not answered for 5 minutes.",
  "url": "https://example.com/hubarr/",
  "image": null,
  "timestamp": "2026-12-01T12:00:00.000Z"
}
```

| Feld        | Inhalt                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `version`   | Version des Bodys, `1`. Sie ändert sich nur, wenn ein Feld entfernt wird oder seine Bedeutung ändert.                                                                                                                                                                                                                                                                                           |
| `id`        | Eindeutige Kennung des Sendevorgangs, um ein Duplikat zu ignorieren.                                                                                                                                                                                                                                                                                                                            |
| `event`     | `service_down`, `service_up`, `update_available`, `hubarr_update`, `download_stalled`, `auto_action`, `truenas_alert`, `host_alert`, `gpu_alert`, `seerr_request`, `bookorbit_request`, `bookorbit_request_available`, `download_completed`, `media_imported`, `playback_alert`, `storage_full`, `weekly_digest`, `oidc_pending`, `audible_release` oder `test` (Schaltfläche **Test senden**). |
| `severity`  | `error`, `warning`, `success` oder `info`.                                                                                                                                                                                                                                                                                                                                                      |
| `priority`  | Von `1` (min) bis `5` (dringend), wie für das Ereignis gewählt.                                                                                                                                                                                                                                                                                                                                 |
| `url`       | Die betroffene Hubarr-Seite oder `null` ohne öffentliche Adresse.                                                                                                                                                                                                                                                                                                                               |
| `image`     | Öffentliches Bild des importierten Films, der Serie, des Albums oder Buchs (TMDB-Poster, Cover) bei **Medium importiert** oder das Cover des Buchs bei **Audible-Veröffentlichung**, sonst `null`.                                                                                                                                                                                              |
| `timestamp` | Zeitpunkt des Ereignisses (ISO 8601).                                                                                                                                                                                                                                                                                                                                                           |
| `link`      | Nur bei **Audible-Veröffentlichung**: `{ "label": "Bei Audible öffnen", "url": "https://www.audible.de/pd/…" }`.                                                                                                                                                                                                                                                                                |

Header:

- `X-Hubarr-Event`: das Ereignis, wie im Body;
- `X-Hubarr-Timestamp`: Zeitpunkt des Sendens in Unix-Sekunden;
- `X-Hubarr-Signature`: `sha256=` gefolgt vom hexadezimalen HMAC-SHA256 von `<timestamp>.<raw body>`, mit dem Geheimnis als Schlüssel.

#### Signatur überprüfen

Der Empfänger berechnet die Signatur erneut über den **rohen Body** (wie empfangen, vor jedem JSON-Parsing), vergleicht sie in konstanter Zeit und weist einen alten Zeitstempel zurück, wie ihn eine wiederholte Anfrage tragen würde. In Node.js:

```js
import { createHmac, timingSafeEqual } from 'node:crypto';

const TOLERANCE_SECONDS = 5 * 60;

export function verifyHubarr(secret, rawBody, headers) {
  const timestamp = headers['x-hubarr-timestamp'];
  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > TOLERANCE_SECONDS) return false;
  const expected = `sha256=${createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest('hex')}`;
  const received = String(headers['x-hubarr-signature'] ?? '');
  return (
    received.length === expected.length &&
    timingSafeEqual(Buffer.from(received), Buffer.from(expected))
  );
}
```

In Python:

```python
import hashlib, hmac, time

def verify_hubarr(secret: str, raw_body: bytes, headers) -> bool:
    timestamp = headers.get("X-Hubarr-Timestamp", "")
    if not timestamp.isdigit() or abs(time.time() - int(timestamp)) > 300:
        return False
    digest = hmac.new(secret.encode(), timestamp.encode() + b"." + raw_body, hashlib.sha256)
    expected = "sha256=" + digest.hexdigest()
    return hmac.compare_digest(expected, headers.get("X-Hubarr-Signature", ""))
```

## Senden und Wiederholungen

Hubarr sendet ein Ereignis gleichzeitig an jeden aktiven Kanal, der es angehakt hat. Ein vorübergehender Fehler (Netzwerk, Timeout, Ratenlimit, Serverfehler `5xx`) wird zweimal wiederholt, nach 2 Sekunden und dann nach 10 Sekunden; eine Ablehnung (falsches Token, gelöschter Webhook …) nicht. **Test senden** wird nie wiederholt, damit sein Ergebnis sofort erscheint.

**Test senden** (in der Liste oder im Kanalfenster) sendet eine Testnachricht mit den gespeicherten Einstellungen (laufende Änderungen werden zuvor gespeichert), auch wenn der Kanal oder seine Ereignisse ausgeschaltet sind; das Ergebnis erscheint sofort und im Verlauf.

## Link der Benachrichtigung

**Öffentliche Hubarr-Adresse** ist optional und für alle Kanäle gemeinsam: die Adresse, mit der du Hubarr von außen öffnest, einschließlich Pfadpräfix (zum Beispiel `https://example.com/hubarr`). Ein Klick auf eine Benachrichtigung (oder auf den Titel eines Discord-Embeds oder den Link einer Pushover-Nachricht) öffnet dann die betroffene Seite; ein Webhook erhält sie in `url`.

Der Link führt zum Element selbst, sobald Hubarr weiß, um welches es sich handelt:

| Ereignis                                                            | Geöffnete Seite                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Medium importiert                                                   | Die Seite des Films, der Serie, des Albums oder des Buchs                                                                                                                                                                                             |
| Automatische Aktion (automatischer Import)                          | Die Seite des importierten Films, der Serie, des Albums oder des Buchs; **Einstellungen → Automatisierung → Aufgaben**, wenn ein Download mehrere enthielt                                                                                            |
| Download abgeschlossen                                              | Die Seite des Films oder der Serie, wenn der Download von Radarr oder Sonarr stammt (Kategorie des Torrents oder des SABnzbd-Elements, im Grab-Verlauf der Instanz gefunden); sonst **Downloads**                                                     |
| Blockierter Download, Automatische Aktion (blockierter Download)    | Die Seite des Films, der Serie, des Albums oder des Buchs, dem das Warteschlangenelement folgt; sonst **Downloads**                                                                                                                                   |
| Wiedergabe-Warnung                                                  | **Aktivität → Aktuelle Wiedergaben**                                                                                                                                                                                                                  |
| Neue Seerr-Anfrage                                                  | Die Seerr-Anfragen (ausstehende zuerst, mit den Freigabe-Schaltflächen)                                                                                                                                                                               |
| Neue Buchanfrage, Angefragtes Buch verfügbar (BookOrbit)            | **Anfragen → BookOrbit**                                                                                                                                                                                                                              |
| Dienst nicht erreichbar, Dienst wieder erreichbar, Update verfügbar | **Monitoring**, das Zustand, Verlauf und Update jedes Dienstes zeigt                                                                                                                                                                                  |
| Speicher fast voll                                                  | **Monitoring**                                                                                                                                                                                                                                        |
| Andere Ereignisse                                                   | Ihre eigene Seite: **TrueNAS**, **Host**, **Audible**, **Wochenbericht**, **Über** (neue Hubarr-Version), **Einstellungen → Benutzer** (Konto wartet auf Freigabe), **Einstellungen → Automatisierung → Automatische Sprachen** (automatische Aktion) |

Ohne Sitzung geöffnet (nicht angemeldetes Telefon, abgelaufene Sitzung) führt der Link über die Anmeldeseite und öffnet danach die angeforderte Seite, unabhängig von der Anmeldemethode (Passwort, Plex, Emby, Jellyfin oder Single Sign-on).

## Ereignisse

Im Tab **Ereignisse** jedes Kanals wird jeder Ereignistyp angehakt oder nicht, mit seiner Priorität (von **Min** bis **Dringend**; Discord hat keine). Dasselbe Ereignis (derselbe Dienst, derselbe Download …) wird nicht immer wieder an einen Kanal gesendet: Es wird erst nach seiner Wiederholungsverzögerung erneut gesendet, auch wenn Hubarr zwischendurch neu startet. Ein später hinzugefügter Kanal erhält trotzdem die Ereignisse, die anderswo bereits gesendet wurden.

| Ereignis                               | Standard      | Wiederholungsverzögerung |
| -------------------------------------- | ------------- | ------------------------ |
| Dienst nicht erreichbar                | an, hoch      | 6 Stunden                |
| Dienst wieder erreichbar               | an, standard  | 5 Minuten                |
| Update verfügbar                       | an, niedrig   | einmal pro Version       |
| Neue Hubarr-Version                    | an, standard  | einmal pro Version       |
| Blockierter Download                   | an, standard  | 12 Stunden               |
| Automatische Aktion                    | an, standard  | 5 Minuten                |
| TrueNAS-Warnung                        | an, hoch      | 6 Stunden                |
| Host-Warnung                           | an, hoch      | 6 Stunden                |
| Grafikkarten-Warnung                   | an, hoch      | 6 Stunden                |
| Neue Seerr-Anfrage                     | aus, standard | einmal pro Anfrage       |
| Neue Buchanfrage (BookOrbit)           | aus, standard | einmal pro Anfrage       |
| Angefragtes Buch verfügbar (BookOrbit) | aus, niedrig  | einmal pro Anfrage       |
| Download abgeschlossen                 | aus, niedrig  | einmal pro Download      |
| Medium importiert                      | aus, niedrig  | einmal pro Import        |
| Wiedergabe-Warnung                     | an, standard  | 1 Stunde                 |
| Speicher fast voll                     | an, hoch      | 1 Woche pro Volume       |
| Wochenbericht                          | aus, niedrig  | einmal pro Woche         |
| Konto wartet auf Freigabe              | an, standard  | einmal pro Konto         |

Die Ereignisse werden von den Funktionen erzeugt, die sie überwachen, sobald sie verfügbar sind: Das [Dienst-Monitoring](./monitoring.md) sendet **Dienst nicht erreichbar** (nach der Warnverzögerung aus **Einstellungen → Automatisierung → Monitoring**, standardmäßig 5 Minuten), **Dienst wieder erreichbar** und **Update verfügbar** sowie **Neue Hubarr-Version**, wenn eine neue Version von Hubarr veröffentlicht wird ([Hinweis auf neue Version](./erster-start.md#hinweis-auf-eine-neue-version)); [blockierte Downloads](./blockierte-downloads.md) senden **Blockierter Download** und, bei automatischen Ersetzungen, **Automatische Aktion**; der automatische Import von Radarr- und Sonarr-Downloads sendet **Automatische Aktion**; die Download-Clients (qBittorrent, Transmission, Deluge, SABnzbd, NZBGet) senden **Download abgeschlossen**, wenn ein Download 100 % erreicht, alle 2 Minuten geprüft; [Seerr](./seerr.md) sendet **Neue Seerr-Anfrage** für jede neue Anfrage, alle 2 Minuten geprüft; [BookOrbit](./bookorbit.md#buchanfragen) sendet **Neue Buchanfrage (BookOrbit)** für jede neue ausstehende Anfrage und **Angefragtes Buch verfügbar (BookOrbit)**, wenn eine Anfrage die Bibliothek erreicht, alle 2 Minuten geprüft; [TrueNAS](./truenas.md) sendet **TrueNAS-Warnung** (fehlerhafter Pool, kritische Warnung, CPU oder Arbeitsspeicher über ihrem Schwellenwert); die Seite [Host](./host.md) sendet **Host-Warnung** (CPU, Arbeitsspeicher oder Temperatur über ihrem Schwellenwert, Volume fast voll); die Seite [Grafikkarte](./gpu-dashboard.md) sendet **Grafikkarten-Warnung** (Temperatur über ihrem Schwellenwert); [Wiedergabe-Warnungen](./wiedergabe-warnungen.md) senden **Wiedergabe-Warnung** (zu viele Transkodierungen, Bandbreite überschritten, 4K-Datei transkodiert); die [Speicherprognose](./monitoring.md#speicherprognose) sendet **Speicher fast voll**, wenn ein Laufwerk oder Pool früher voll sein wird als die Speicherwarnung (standardmäßig 30 Tage); der [Wochenbericht](./wochenbericht.md) sendet **Wochenbericht** einmal pro Woche, an dem Tag und zu der Uhrzeit, die in der Karte **Wochenbericht** unter **Einstellungen → Benachrichtigungen** festgelegt sind (standardmäßig Montag, 9:00); [Single Sign-on](./benutzer.md#konten-freigeben) sendet **Konto wartet auf Freigabe**, wenn sich eine unbekannte Person über den OpenID-Connect-Anbieter anmeldet. Die Seite [Audible](./audible.md) sendet **Audible-Veröffentlichung** für die Serien und Bücher, denen jedes Konto folgt (nur die Abos der Administratoren gehen an die Kanäle).

Bei diesen Ereignissen merkt sich Hubarr, was es bereits gesehen hat: Die erste Prüfung eines Clients, von Seerr oder von BookOrbit erfasst nur den Ist-Zustand, nichts aus der Vergangenheit wird gesendet, und nach einem Neustart werden die Anfragen und Downloads, die abgeschlossen wurden, während Hubarr gestoppt war, einmalig gesendet, ohne einen Schwall alter Meldungen. Ein Torrent, der auf bereits vorhandenen Daten hinzugefügt wird (zum Beispiel Cross-Seed), ist kein abgeschlossener Download. Solange ein Client, Seerr oder BookOrbit nicht erreichbar ist, wird nichts gesendet und nichts vergessen.

## Importe

**Medium importiert** meldet, dass Radarr, Sonarr, Lidarr oder Chaptarr einen Film, eine Episode, ein Album oder ein Buch importiert hat, geprüft alle 2 Minuten. Es wird auf zwei Ebenen eingestellt, die sich addieren (ein Import wird pro Kanal und pro Gerät nur einmal gesendet):

- **Pro Instanz**: Sobald das Ereignis bei einem Kanal (**Einstellungen → Benachrichtigungen**, Tab **Ereignisse**) oder einem Gerät (**Profil → Benachrichtigungen**) angehakt ist, erscheint darunter die Liste **Instanzen der Importe**: Jeder Import der angehakten Instanzen wird gesendet. Ein neuer Kanal oder ein neues Gerät startet mit allen Instanzen angehakt.
- **Pro Eintrag**: Die Glocken-Schaltfläche **Über Veröffentlichungen benachrichtigen** auf der Seite eines Films, einer Serie, eines Künstlers, eines Albums oder eines Buchs verfolgt nur diesen Eintrag, für dein Konto: den Film, sobald er verfügbar ist, jede neue Episode der Serie, jedes neue Album des Künstlers, das Album oder das Buch, sobald es importiert ist. Auf dem Handy liegt die Schaltfläche im Menü **Mehr** der Aktionsleiste. Gesendet wird an alle deine abonnierten Geräte, auch wenn das Ereignis oder die Instanz dort nicht angehakt ist: Aktiviere zuerst die Benachrichtigungen für ein Gerät (**Profil → Benachrichtigungen**). **Nicht mehr benachrichtigen**, auf derselben Schaltfläche oder in der Karte **Verfolgte Einträge** deines Profils, beendet es. Von einem Administrator verfolgte Einträge gehen auch an die Kanäle, die **Medium importiert** angehakt haben.

Die Episoden eines Downloads (eine komplette Staffel) ergeben eine einzige Benachrichtigung („Neue Episoden: Severance“, „3 Episoden, Staffel 2“), ebenso die Titel eines Albums: eine Benachrichtigung pro Album. Qualitätsverbesserungen werden ebenfalls gemeldet und als solche gekennzeichnet. Die Nachricht nennt Qualität und Instanz, ein Klick öffnet die Seite des Eintrags. ntfy, Discord und Webhooks zeigen außerdem das Poster oder Cover: ein öffentliches Bild (TMDB…), nie die Adresse deiner eigenen Dienste.

Wie bei den Downloads hält die erste Prüfung einer Instanz nur den Stand fest; nach einem Neustart werden die während des Stillstands erfolgten Importe einmal gesendet (die der letzten 24 Stunden). Ein Konto erhält nur Importe der Instanzen, die es lesen darf. Ein verfolgter Eintrag, dessen Instanz gelöscht oder der aus seiner Instanz entfernt wurde, wird automatisch vergessen (einmal täglich geprüft).

## Browser-Benachrichtigungen (Web Push)

Neben den Kanälen kann **jedes Konto** Benachrichtigungen direkt in seinem Browser erhalten, auf einem Computer oder Handy, auch wenn Hubarr geschlossen ist: **Profil → Benachrichtigungen → Für dieses Gerät aktivieren**. Der Browser fragt nach der Berechtigung, dann erscheint das Gerät mit seiner eigenen Liste anzuhakender Ereignisse. **Test senden** prüft, ob es funktioniert; **Ausschalten** meldet es ab. Weitere abonnierte Geräte des Kontos werden darunter aufgelistet, jeweils mit einer Schaltfläche zum Abmelden (ein verlorenes Handy, ein alter Browser). **Abmelden** meldet auch das Gerät ab, damit die nächste Person an einem gemeinsam genutzten Computer deine Benachrichtigungen nicht erhält; aktiviere sie nach dem erneuten Anmelden wieder.

Ein Konto erhält nur die Ereignisse, die sein Zugriff erlaubt, bei jedem Senden erneut geprüft (ein entzogener Zugriff stoppt die zugehörigen Benachrichtigungen sofort):

| Ereignis                                           | Wer es erhalten kann                                                   |
| -------------------------------------------------- | ---------------------------------------------------------------------- |
| Dienst nicht erreichbar, wieder erreichbar, Update | Administratoren                                                        |
| Automatische Aktion, Wiedergabe-Warnung            | Administratoren                                                        |
| Speicher fast voll, Wochenbericht                  | Administratoren                                                        |
| Host-Warnung                                       | Administratoren                                                        |
| Grafikkarten-Warnung                               | Administratoren                                                        |
| Blockierter Download, Download abgeschlossen       | Zugriff auf mindestens einen Download-Client                           |
| Medium importiert                                  | **Lese**zugriff auf die Instanz (Radarr, Sonarr, Lidarr oder Chaptarr) |
| TrueNAS-Warnung                                    | Zugriff auf TrueNAS                                                    |
| Neue Seerr-Anfrage                                 | Zugriff **Schreiben** auf Seerr (wer die Anfragen freigibt)            |
| Neue Buchanfrage (BookOrbit)                       | Zugriff **Schreiben** auf BookOrbit (wer die Anfragen freigibt)        |
| Angefragtes Buch verfügbar (BookOrbit)             | Zugriff auf BookOrbit                                                  |
| Audible-Veröffentlichung                           | Zugriff auf Audible (eigene Abos des Kontos)                           |

Voraussetzungen:

- Hubarr muss über **HTTPS** (oder auf `localhost`) geöffnet werden: Browser lehnen Benachrichtigungen auf einer einfachen `http`-Adresse ab. Verwende hinter einem [Reverse Proxy](./reverse-proxy.md) dessen HTTPS-Adresse.
- Auf **iPhone und iPad** (iOS 16.4 oder neuer) [füge Hubarr zuerst zum Home-Bildschirm hinzu](./mobile-app.md) und aktiviere die Benachrichtigungen dann in der installierten App.
- Hubarr muss den Push-Dienst des Browsers per HTTPS erreichen (Google für Chrome, Edge und Android, Mozilla für Firefox, Apple für Safari). Die Nachricht ist für den Browser Ende-zu-Ende verschlüsselt: Der Push-Dienst kann sie nicht lesen. Es werden nur Push-Dienste im öffentlichen Internet akzeptiert: Ein Abonnement, das auf eine Adresse im lokalen Netzwerk zeigt, wird abgelehnt.

Dasselbe Ereignis wird innerhalb seiner Verzögerung nicht wiederholt, wie bei den Kanälen. Ein Klick auf eine Benachrichtigung öffnet die betroffene Hubarr-Seite (keine öffentliche Adresse nötig). Der Verlauf unter **Einstellungen → Benachrichtigungen** zeigt pro Sendevorgang eine Zeile **Web Push**, erfolgreich, wenn mindestens ein Gerät sie erhalten hat; ein Gerät, dessen Abonnement abgelaufen ist oder vom Browser widerrufen wurde, wird automatisch entfernt. Hubarr behält bis zu 10 Geräte pro Konto: Ein elftes Abonnement ersetzt das älteste.

## Verlauf

**Letzte Sendungen** listet die Benachrichtigungen der letzten 30 Tage auf, die neueste zuerst: Datum, Ereignis, Kanal, Titel und bei einem Fehler dessen Grund (Kanal nicht erreichbar, Token abgelehnt, Ratenlimit, HTTP-Fehler …). Der Verlauf eines gelöschten Kanals bleibt, bis er abläuft. Ältere Einträge werden automatisch gelöscht.
