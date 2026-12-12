# Audible-Veröffentlichungen folgen

Die Seite **Audible** folgt Serien und Hörbüchern im öffentlichen Audible-Katalog: Hubarr meldet, wenn ein neuer Band einer Serie angekündigt wird, wenn ein Buch erscheint und wenn sich sein Erscheinungsdatum ändert. Hubarr liest den öffentlichen Katalog, also braucht es weder ein Audible-Konto noch einen Schlüssel.

Jedes Konto hat seine eigenen Abos. Die Seite steht im Seitenmenü im Abschnitt **Bibliotheken** (auf dem Handy unter **Mehr**), sobald Audible aktiviert ist.

## Einrichtung

Unter **Einstellungen → Externe Dienste → Audible**:

| Einstellung         | Wert                                                                                                                                                                                                                                           |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schalter            | Aktiviert den Dienst. Audible bleibt aus, bis ein Administrator es aktiviert.                                                                                                                                                                  |
| Standard-Marktplatz | Der in der Suche angebotene Audible-Marktplatz: `audible.com`, `audible.fr`, `audible.co.uk`, `audible.de`, `audible.ca`, `audible.com.au`, `audible.it`, `audible.es`, `audible.in` oder `audible.co.jp`. Jedes Abo behält seinen Marktplatz. |
| Abos prüfen         | Wie oft Hubarr die Abos prüft: alle 1, 3, 6 (Standard), 12 oder 24 Stunden.                                                                                                                                                                    |

**Testen** fragt den Katalog von `audible.com` nach einem Produkt. Hubarr muss `api.audible.<Marktplatz>` und die Cover auf `m.media-amazon.com` erreichen; die Cover laufen immer über Hubarr, der Browser kontaktiert Amazon nie.

Um die Seite einem Konto ohne Administratorrechte zu geben, hake **Audible** in seinen Zugriffen an (**Einstellungen → Benutzer**; **Lesen** genügt zum Folgen und Entfolgen).

## Einer Serie oder einem Buch folgen

**Folgen** öffnet eine Suche auf dem Standard-Marktplatz (im Fenster änderbar). Gib einen Titel, einen Autor, eine Serie, eine ASIN ein oder füge den Link einer Audible-Seite ein (`https://www.audible.de/pd/…`): Die ASIN des Links wird direkt verwendet.

Jedem Ergebnis kann so gefolgt werden, wie es ist: einer **Serie** oder einem einzelnen **Buch**. Ein Buch, das zu einer Serie gehört, bietet auch **Der Serie folgen** an. Bereits gefolgte Ergebnisse zeigen das an. Ein Konto kann bis zu 200 Elementen folgen.

Beim Hinzufügen eines Abos speichert Hubarr die bereits bekannten Bände, **ohne etwas zu melden**: Nur spätere Änderungen werden gesendet.

## Die Seite

Die Seite hat drei Tabs, die in der Adresse erhalten bleiben: **Abos**, **Demnächst** und **Veröffentlichungen**.

Die Abos erscheinen als Cover-Raster wie die Serien-Bibliothek. Auf jedem Cover zeigt das Abzeichen die erhältlichen von den bekannten Bänden einer Serie (mit Fortschrittsbalken) oder den Status eines einzeln gefolgten Buchs; unter dem Cover stehen Titel und nächster angekündigter Band mit Datum (sonst der Autor). Ist die letzte Prüfung fehlgeschlagen, zeigt das Abzeichen **Fehler** (der Grund steht im Detail); das Abo wird beim nächsten Durchlauf erneut geprüft.

Ein Klick auf ein Cover öffnet das Detail: Autor, Marktplatz, nächster angekündigter Band, Zeit der letzten Prüfung und die Bände, nach Nummer sortiert, jeweils mit Status: **Erhältlich**, **Angekündigt** (Datum in der Zukunft) oder **Datum unbekannt**. **Bei Audible öffnen** öffnet die Buchseite. **Prüfen** prüft dieses Abo sofort; **Nicht mehr folgen** entfernt es. **Alle prüfen** im Kopfbereich prüft alle deine Abos.

Der Tab **Demnächst** listet die nächsten 15 angekündigten Bände deiner Abos, die nächsten zuerst; Bände, für die Audible noch kein Datum nennt, stehen am Ende, mit **Datum unbekannt**. Der Tab **Veröffentlichungen** listet die letzten 15 erschienenen Bände deiner Abos, die neuesten zuerst. Beide zeigen Serie, Autor und Erscheinungsdatum; ein Klick öffnet das Abo, der Pfeil öffnet das Buch bei Audible.

### Chaptarr

Wenn [Chaptarr](./chaptarr.md) konfiguriert und für dein Konto lesbar ist, zeigt jeder Band **In Chaptarr** (gleiche ASIN, sonst gleicher Titel und Autor) mit einem Link zu seiner Seite, oder sonst **Zu Chaptarr hinzufügen**, das das übliche Hinzufügen-Fenster von Chaptarr öffnet, vorausgefüllt mit Titel und Autor, als Hörbuch. Nichts wird automatisch zu Chaptarr hinzugefügt.

### Aus Chaptarr folgen

Auf der Seite eines Buchs in [Chaptarr](./chaptarr.md) sucht **Auf Audible folgen** (auf dem Handy unter **Mehr**) das Buch im Standardmarkt (im Fenster änderbar): über die ASIN, die Chaptarr kennt, sonst über Titel und Autor. Passen mehrere Ausgaben, wähle die richtige. Folge dem Buch selbst oder seiner Reihe. Sobald dem Buch gefolgt wird, allein oder über seine Reihe, wird der Knopf zu **Auf Audible entfolgen**, mit Bestätigung.

Auf der Seite eines Autors listet **Auf Audible folgen** seine im Markt gefundenen Reihen mit der Zahl der gefundenen Bände: Hake die gewünschten an, dann **Folgen**. Bereits gefolgte Reihen sind angehakt und ausgegraut.

Der Knopf erscheint nur, wenn Audible aktiviert ist und dein Konto Audible und Chaptarr lesen darf. Neue Routen: `GET /api/audible/chaptarr/livres/:id` und `GET /api/audible/chaptarr/auteurs/:id` (optional `market`).

## Prüfungen und Benachrichtigungen

Bei jedem Durchlauf liest Hubarr jedes gefolgte Element nur einmal, auch wenn mehrere Konten ihm folgen, mit einer Sekunde Pause zwischen zwei Elementen. Gemeldet werden:

- **Angekündigt**: ein neuer Band erscheint in einer Serie oder ein gefolgtes Buch wird angekündigt (mit erwartetem Datum oder „Datum unbekannt“);
- **Erhältlich**: das Erscheinungsdatum eines Bandes ist erreicht (einmal);
- **Erscheinungsdatum geändert**: das bekannte Datum eines kommenden Bandes ändert sich (altes → neues Datum).

Daten nach 2100, die Audible für Bücher ohne Datum verwendet, gelten als unbekannt. Ein Duplikat ohne Datum eines Bandes mit datiertem Eintrag wird ignoriert.

Das Ereignis heißt **Audible-Veröffentlichung**:

- es geht an die **Browser-Benachrichtigungen** des folgenden Kontos, auf jedem Gerät, auf dem **Audible-Veröffentlichung** angehakt ist (**Profil → Benachrichtigungen**). Neue Geräte haben es angehakt, ein früher abonniertes Gerät muss es anhaken;
- Abos von **Administratoren** gehen außerdem an die [Kanäle](./benachrichtigungen.md) (ntfy, Discord, Pushover, Webhook), die **Audible-Veröffentlichung** unter **Einstellungen → Benachrichtigungen** angehakt haben.

Jede Benachrichtigung trägt das Cover, öffnet die Audible-Seite von Hubarr und fügt eine Schaltfläche **Bei Audible öffnen** hinzu (ntfy-Aktion, Link in Discord, Pushover-URL, Feld `link` des Webhooks). Die Zugriffe werden bei jedem Versand erneut geprüft.
