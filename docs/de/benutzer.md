# Benutzer und Zugriff

Hubarr lässt sich teilen: Der Administrator legt Konten an und entscheidet Dienst für Dienst, was jede Person tun darf. Konten werden unter **Einstellungen → Benutzer** (`/admin/settings/users`) verwaltet.

## Rollen

| Rolle             | Was sie tun kann                                                                                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Administrator** | Alles, bei jedem Dienst, plus die Einstellungen von Hubarr (Dienste, Instanzen, Benutzer, Anzeige, Sicherung, Protokolle)                                           |
| **Benutzer**      | Nur die Dienste, die der Administrator ihr öffnet, schreibgeschützt oder mit Lese- und Schreibzugriff. Dashboard, Kalender, Suche und Entdecken zeigen nur diese an |

Der Einrichtungsassistent legt den ersten Administrator an. Hubarr behält immer mindestens einen: Ein Administrator kann sein eigenes Konto nicht löschen und sich seine eigene Administratorrolle nicht entziehen.

## Ein Konto anlegen

1. Öffne **Einstellungen → Benutzer** und wähle **Benutzer hinzufügen**.
2. Gib die E-Mail-Adresse, einen optionalen Anzeigenamen und ein **temporäres Passwort** (mindestens 8 Zeichen) ein.
3. Wähle die Rolle. Lege bei einem **Benutzer** den Zugriff auf jeden Dienst fest: **Kein**, **Lesen** oder **Schreiben**, dazu **Anfragen** für Seerr und **Persönlich** für Plex, Emby, Jellyfin, BookOrbit und Audiobookshelf. Die Schaltflächen **Alle:** wenden Kein, Lesen oder Schreiben auf jede Zeile an.
4. Wähle **Konto erstellen** und gib der Person die E-Mail-Adresse und das temporäre Passwort. Sie kann das Passwort in ihrem Profil ändern.

## Plex-Konten

Ist [Plex](./plex.md) konfiguriert, zeigt **Einstellungen → Benutzer** unter der Kontenliste eine Karte **Plex** an.

### Import aus Plex

**Aus Plex importieren** listet den Besitzer des Servers und die Benutzer auf, für die der Plex-Server freigegeben ist (auf plex.tv mit dem Token des Plex-Dienstes gelesen). Hake die zu importierenden Benutzer an (**Alle auswählen** hakt jede Zeile an), und wähle dann die Rolle und den Zugriff der Konten, die angelegt werden.

| Zeile                  | Was der Import bewirkt                                                                                                                            |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Neu**                | Legt ein Konto mit der Plex-E-Mail-Adresse, dem Namen und dem Avatar, der gewählten Rolle und dem gewählten Zugriff an, **ohne lokales Passwort** |
| **Bestehendes Konto**  | Ein Hubarr-Konto hat dieselbe E-Mail-Adresse: Es wird mit dem Plex-Konto verknüpft; Rolle, Zugriff und Passwort ändern sich nicht                 |
| **Bereits importiert** | Aktualisiert den Anzeigenamen und den Avatar; der Zugriff ändert sich nicht                                                                       |

- Ein verwalteter Benutzer von Plex Home hat keine E-Mail-Adresse: Sein Konto erhält `plex-<id>@plex.invalid`, was du danach ändern kannst.
- Der Plex-Avatar ersetzt nie einen im Profil gewählten Avatar.
- Ein importiertes Konto zeigt in der Liste **Plex · Benutzername** und **Nur Plex-Anmeldung**, solange es kein lokales Passwort hat. Um auch die Anmeldung per Passwort zu erlauben, lege mit **Bearbeiten** ein **Lokales Passwort** fest.
- Ein mit Plex verknüpftes Konto kann sein Passwort nicht in seinem Profil ändern: Ein Administrator legt es mit **Bearbeiten** fest.

### Mit Plex anmelden

Aktiviere **Mit Plex anmelden**, um dem Anmeldebildschirm eine Schaltfläche **Mit Plex anmelden** hinzuzufügen. Sie öffnet ein Plex-Fenster, in dem die Person Hubarr autorisiert, dann öffnet Hubarr ihre Sitzung. Nur **importierte** Konten können sich so anmelden, und nur solange ihr Plex-Konto **noch Zugriff auf den Plex-Server hat**: Eine entfernte Freigabe schließt diesen Zugang. **Angemeldet bleiben** gilt wie bei einem Passwort.

Hubarr speichert das Plex-Token der sich anmeldenden Person nicht: Es liest nur ihr Plex-Konto und die Server, die sie erreichen kann, und vergisst es dann. Blockiert der Browser das Plex-Fenster, öffnet es ein Link unter der Schaltfläche.

## Emby- und Jellyfin-Konten

Ist [Emby](./emby.md) oder [Jellyfin](./jellyfin.md) konfiguriert, zeigt **Einstellungen → Benutzer** eine Karte **Emby** (oder **Jellyfin**) an, die wie die von Plex funktioniert.

### Import aus Emby oder Jellyfin

**Aus Emby importieren** (**Aus Jellyfin importieren**) listet die **aktiven** Benutzer des Servers auf, mit dem API-Schlüssel des Dienstes gelesen; ein deaktivierter Benutzer wird nicht aufgelistet, ein Serveradministrator ist mit **Server-Administrator** gekennzeichnet. Hake die zu importierenden Benutzer an, und wähle dann die Rolle und den Zugriff der Konten, die angelegt werden.

| Zeile                  | Was der Import bewirkt                                                                                                                                                                                                                         |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Neu**                | Legt ein nach dem Serverbenutzer benanntes Konto an, mit der gewählten Rolle und dem gewählten Zugriff, **ohne lokales Passwort** und mit der Adresse `emby-<id>@emby.invalid` (`jellyfin-<id>@jellyfin.invalid`), die du danach ändern kannst |
| **Bereits importiert** | Der Benutzer ist bereits mit einem Konto verknüpft (importiert oder als sein [Emby- oder Jellyfin-Benutzer](#emby-und-jellyfin-benutzer) gewählt): aktualisiert den Anzeigenamen; der Zugriff ändert sich nicht                                |

Die Verknüpfung ist dieselbe wie beim **Emby-Benutzer** (**Jellyfin-Benutzer**) des Kontos: Ein importiertes Konto ist auch für den Wiedergabefortschritt verknüpft, und ein von Hand verknüpftes Konto kann sich mit dem Server anmelden. Ein Serverbenutzer kann nur mit **einem** Hubarr-Konto verknüpft werden.

In der Liste zeigt ein verknüpftes Konto einen Chip **Emby** (**Jellyfin**) und **Nur Emby-Anmeldung**, solange es kein lokales Passwort hat.

### Mit Emby oder Jellyfin anmelden

Aktiviere **Anmeldung mit Emby** (**Anmeldung mit Jellyfin**), um die Schaltfläche dem Anmeldebildschirm hinzuzufügen. Sie zeigt ein Formular für **Benutzername und Passwort des Medienservers**; Hubarr sendet sie nur an den Server, protokolliert sie nie und schließt die Sitzung, die der Server öffnet, sofort wieder: Es behält kein Token. Bei Jellyfin zeigt **Quick Connect verwenden** einen sechsstelligen Code, der in einer bereits angemeldeten Jellyfin-App einzugeben ist (Menü **Quick Connect**); Hubarr öffnet die Sitzung, sobald der Code bestätigt ist, sofern Quick Connect auf dem Server aktiviert ist. Der Code läuft nach 10 Minuten ab.

- Nur **verknüpfte** Konten können sich so anmelden, und nur solange ihr Benutzer auf dem Server **aktiv** ist: Ein deaktivierter oder gelöschter Benutzer kann sich nicht mehr anmelden.
- Eine Verknüpfung öffnet nur ein Konto, das nicht besser geschützt ist als das Konto beim Medienserver: Ein Konto mit einem **Hubarr-Passwort** und ein Administrator, der sich auch mit Plex oder Single Sign-on anmeldet, erhalten **Dieses Hubarr-Konto ist geschützt** und melden sich auf ihrem üblichen Weg an. Ein aus Emby oder Jellyfin importierter Administrator ohne anderen Zugang meldet sich weiterhin damit an. Die Verknüpfung deines eigenen Kontos mit einem Emby- oder Jellyfin-Benutzer für den Wiedergabefortschritt lässt diesen Benutzer daher nie hinein.
- Ein falsches Passwort, ein Benutzer ohne Hubarr-Konto und ein deaktivierter Benutzer erhalten alle dieselbe Antwort, **Anmeldung abgelehnt**: Hubarr verrät nicht, ob ein Benutzername und ein Passwort beim Medienserver gültig sind.
- Versuche sind wie bei der Anmeldung per Passwort begrenzt (5 Versuche pro Benutzername alle 15 Minuten von einer Adresse).
- **Angemeldet bleiben** gilt wie bei einem Passwort; **Andere Anmeldearten** führt zurück zum E-Mail-Formular.

## Single Sign-on (OpenID Connect)

Hubarr kann Personen über einen OpenID-Connect-Anbieter anmelden: [Authentik](https://goauthentik.io/), [Authelia](https://www.authelia.com/), [Keycloak](https://www.keycloak.org/), [Pocket ID](https://pocket-id.org/) oder jeden anderen. Die Karte **Single Sign-on (OpenID Connect)** unter **Einstellungen → Benutzer** richtet es ein.

### Den Anbieter einrichten

1. Lege im Anbieter eine OpenID-Connect-Anwendung (Client) für Hubarr an:
   - **Redirect-URI**: die in der Hubarr-Karte angezeigte **Redirect-URI** (Kopieren-Schaltfläche), zum Beispiel `https://hubarr.example.com/api/auth/oidc/callback`;
   - Grant-Typ **Authorization Code**, Scopes `openid profile email`;
   - ein **vertraulicher** Client mit einem Secret (gesendet mit `client_secret_basic` oder `client_secret_post`, wenn der Anbieter nur dieses akzeptiert) oder ein **öffentlicher** Client ohne Secret: Hubarr verwendet immer PKCE (S256);
   - ID-Tokens, die mit einem asymmetrischen Schlüssel signiert sind (RS256, PS256, ES256, EdDSA …): HS256 wird nicht akzeptiert.
2. Gib in Hubarr die **Issuer-URL** (Hubarr liest davon `/.well-known/openid-configuration`), die **Client-ID** und, bei einem vertraulichen Client, das **Client-Secret** ein; optional das Feld **Name des Anbieters**, dessen Wert auf der Schaltfläche angezeigt wird (**SSO**, wenn leer).
3. Aktiviere **Mit dem Anbieter anmelden** und wähle **Speichern**. Hubarr prüft vor dem Speichern, ob der Anbieter antwortet.

| Anbieter  | Issuer-URL                                                   |
| --------- | ------------------------------------------------------------ |
| Authentik | `https://authentik.example.com/application/o/<application>/` |
| Authelia  | `https://auth.example.com`                                   |
| Keycloak  | `https://keycloak.example.com/realms/<realm>`                |
| Pocket ID | `https://id.example.com`                                     |

Das Secret wird nie wieder angezeigt: Lass das Feld leer, um es beizubehalten, oder hake **Gespeichertes Secret löschen** an. Die Redirect-URI folgt der Adresse, die der Browser verwendet, einschließlich des [Pfadpräfixes](./reverse-proxy.md#unter-einem-pfad-hubarr); wird Hubarr über eine andere Adresse erreicht, lege die **öffentliche URL** in [Einstellungen → Benachrichtigungen](./benachrichtigungen.md) fest, die dann Vorrang hat.

### Mit dem Anbieter anmelden

Der Anmeldebildschirm zeigt **Anmelden mit** gefolgt vom Namen des Anbieters (zum Beispiel **Anmelden mit Authentik**). Er öffnet die Seite des Anbieters im selben Tab; sobald die Person dort angemeldet ist, kehrt sie zu Hubarr zurück, und ihre Sitzung wird geöffnet. **Angemeldet bleiben** gilt wie bei einem Passwort. Hubarr findet das Konto:

1. anhand der Kennung der Person beim Anbieter, sobald das Konto verknüpft ist;
2. sonst anhand einer **verifizierten** E-Mail-Adresse (das `email_verified` des Anbieters): Das Hubarr-Konto mit dieser Adresse wird mit dem Anbieter verknüpft, seine Rolle und sein Zugriff bleiben unverändert, **nur wenn es kein Administrator ist und kein lokales Passwort hat** (zum Beispiel ein von einem Medienserver importiertes Konto). Eine Adresse, die der Anbieter nicht als verifiziert kennzeichnet, verknüpft nie ein Konto;
3. ein Administratorkonto oder ein Konto mit Passwort wird nie über seine Adresse verknüpft: Der Anmeldebildschirm bittet die Person, sich zuerst mit ihrem Passwort anzumelden und dann ihr Konto in ihrem Profil zu verknüpfen (unten);
4. sonst sieht die Person, dass ihre Anfrage gesendet wurde, und das Konto **wartet auf Freigabe**.

### Dein Konto über dein Profil verknüpfen

Ist Single Sign-on aktiviert, zeigt die Karte **Single Sign-on** des Profils **Mein Authentik-Konto verknüpfen** (mit dem Namen des Anbieters). Die Schaltfläche öffnet die Seite des Anbieters; sobald die Person dort angemeldet ist, kehrt sie zu ihrem Profil zurück, das **Konto mit Authentik verknüpft** anzeigt. Von da an öffnet **Anmelden mit Authentik** ihre Sitzung. Ein Anbieterkonto kann nur mit einem Hubarr-Konto verknüpft werden; **Anderes Authentik-Konto verknüpfen** ersetzt die Verknüpfung.

### Konten freigeben

Eine unbekannte Person, die sich anmeldet, erzeugt eine Anfrage unter **Wartet auf Freigabe** oben in der Karte, und Administratoren erhalten einmalig die [Benachrichtigung](./benachrichtigungen.md#ereignisse) **Konto wartet auf Freigabe**. Die Zeile zeigt den vom Anbieter gesendeten Namen und die E-Mail-Adresse (**nicht verifizierte Adresse**, wenn sie nicht verifiziert ist) und den letzten Versuch.

- **Freigeben** öffnet die Rolle und den Zugriff des anzulegenden Kontos, wie bei einem Import. Das Konto hat **kein lokales Passwort**, die E-Mail-Adresse des Anbieters, wenn noch kein Konto sie verwendet (sonst `oidc-<id>@oidc.invalid`, was du ändern kannst), und den Namen des Anbieters.
- **Ablehnen** entfernt die Anfrage; ein neuer Anmeldeversuch erzeugt eine neue.

Ein verknüpftes Konto zeigt in der Liste den Namen des Anbieters und **Nur Authentik-Anmeldung** (mit dem Namen des Anbieters), solange es kein lokales Passwort hat. Das Deaktivieren der Anmeldung blendet die Schaltfläche aus und lehnt jede Anmeldung über den Anbieter ab; verknüpfte Konten bleiben verknüpft.

## Zugriffsstufen

| Stufe          | Bedeutung                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Kein**       | Der Dienst erscheint nicht: kein Menüeintrag, keine Dashboard-Karte, keine Kalendereinträge, keine Suchergebnisse. Seine Seiten führen zurück zur Startseite                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **Persönlich** | Plex, Emby und Jellyfin: der eigene Wiedergabefortschritt des Kontos, im Tab **Mein Plex** (**Mein Emby**, **Mein Jellyfin**) der Dienstseite und im Widget **Weiterschauen**; nichts von den übrigen Seiten des Servers (Streams, kürzlich hinzugefügt, Bibliotheken, Statistiken, Verlauf, Benutzer). BookOrbit: die eigenen Lesestatistiken des Kontos (Tab **Mein BookOrbit** der Seite Aktivität), mit dem persönlichen BookOrbit-Schlüssel, den es in seinem Profil speichert; keine der Seiten von BookOrbit. Audiobookshelf: die eigenen Hörstatistiken des Kontos (Tab **Mein Audiobookshelf** der Seite Aktivität), mit dem persönlichen Audiobookshelf-Schlüssel, den es in seinem Profil speichert; keine der Seiten von Audiobookshelf |
| **Lesen**      | Die Seiten des Dienstes durchsuchen (Bibliothek, Warteschlange, Verlauf, Indexer, Anfragen …). Die Seiten blenden die Aktionsschaltflächen aus                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| **Anfragen**   | Nur Seerr: **Lesen**, plus Filme und Serien über [Entdecken](./entdecken.md#mit-seerr-anfragen) anfragen. Die Seerr-Seite bleibt schreibgeschützt und listet nur die eigenen Anfragen auf                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **Schreiben**  | Zusätzlich handeln: hinzufügen, bearbeiten, löschen, eine Suche starten, eine Anfrage freigeben, einen Download pausieren …                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

- Der Zugriff auf Radarr und Sonarr wird **pro Instanz** festgelegt: Ein Benutzer kann zum Beispiel „Filme“ schreiben und „Filme 4K“ nur lesen.
- Die Merkliste gehört zu Entdecken: Sie zu ändern erfordert **Schreiben** auf TMDB.
- Einen Tracearr-Stream zu stoppen erfordert **Schreiben** auf Tracearr, ebenso die Tracearr-Benutzerprofile auf der Seite [Aktivität](./aktivitaet.md#zugriff); der Wiedergabefortschritt der Benutzer eines Medienservers erfordert **Schreiben** auf diesem Server.
- **Persönlich** auf Plex, Emby oder Jellyfin hat Vorrang: Das Konto hat dann keinen Zugriff auf Tracearr oder Tautulli, was auch immer ihre Zeile sagt, da diese die Streams aller Benutzer auf diesen Servern zeigen.
- **Schreiben** auf Prowlarr verwaltet die Indexer (hinzufügen, bearbeiten, testen, aktivieren, löschen), durchsucht die Indexer und sendet ein Release an einen Download-Client und startet die App-Synchronisierung; mit **Lesen** ist der Tab **Suche** ausgeblendet; die übrigen Befehle von Prowlarr (Sicherung, Update-Prüfung …) bleiben Administratoren vorbehalten.
- Mit **Lesen** auf einem Download-Client haben seine Torrent- und Usenet-Details keine Aktionen, und die Torrent-Details blenden die Tabs **Tracker** und **Peers** aus (Tracker-Adressen enthalten den Passkey), auf seiner Seite und auf der Seite **Downloads**.
- Mit **Lesen** auf einer Radarr-Instanz blendet die Seite **Filme** die Warnungen von Radarr aus (Zustand, Indexer, blockierte Importe), und eine Sammlung listet ihre Filme ohne das Qualitätsprofil und den Stammordner auf, die zum Hinzufügen der fehlenden verwendet werden.
- Mit **Lesen** auf einer Sonarr-Instanz blendet die Seite **Serien** die Warnungen von Sonarr aus (Zustand, blockierte Importe), und der Tab **Dateien** einer Serie listet ihre Dateien ohne die Aktionen auf. Mit **Lesen** auf Radarr oder Sonarr ist der Tab **Einstellungen** eines Films oder einer Serie ausgeblendet.
- Mit **Lesen** bleibt der Überwachungsstatus eines Films, einer Serie, Staffel oder Episode sichtbar, kann aber nicht geändert werden.
- Einige Seiten bleiben unabhängig vom Zugriff **nur für Administratoren**: die Einstellungs- und Systemseiten jedes Dienstes (Radarr-/Sonarr-Verwaltung, Prowlarr-Einstellungen und -System, Seerr-Benutzer, -Einstellungen und -Jobs) und alle Einstellungen von Hubarr. Auf einem Tab **Server** von Radarr oder Sonarr wird die Dienstversion nur Administratoren angezeigt.

Hubarr prüft jede Anfrage auf dem Server: Eine Schaltfläche auszublenden ist nur eine Annehmlichkeit, ein Benutzer ohne das Recht erhält die Meldung „Nicht erlaubt“.

## Seerr-Benutzer für Anfragen

Eine über Entdecken gestellte Anfrage wird **als der mit dem Hubarr-Konto verknüpfte Seerr-Benutzer** an Seerr gesendet: Die Seerr-Berechtigungen, die automatische Freigabe und das Kontingent dieses Benutzers gelten. Ist Seerr konfiguriert, zeigt **Bearbeiten** **Seerr-Benutzer für Anfragen**:

- **Automatisch** (Standard): der Seerr-Benutzer mit demselben Plex-Konto (importierte Konten), sonst derselben E-Mail-Adresse. Das Feld zeigt, wen es gefunden hat.
- Ein gewählter Seerr-Benutzer: immer dieser.

Ohne Verknüpfung wird die Anfrage allein mit dem API-Schlüssel von Seerr gesendet, als Administrator von Seerr: Seerr gibt sie dann wie eine eigene Anfrage frei.

## Tracearr-Konto

Ist Tracearr konfiguriert, zeigt **Bearbeiten** **Tracearr-Konto**: das Tracearr-Konto, dessen Wiedergaben Filme und Episoden für dieses Hubarr-Konto als **Gesehen** markieren (siehe [Tracearr](./tracearr.md#gesehen)). Nur ein Administrator wählt es aus, und ein Tracearr-Konto kann nur mit einem Hubarr-Konto verknüpft werden, sodass niemand sehen kann, was jemand anderes schaut. **Keines** hebt die Verknüpfung auf und vergisst die importierten Wiedergaben.

## Emby- und Jellyfin-Benutzer

Ist Emby konfiguriert, zeigt **Bearbeiten** **Emby-Benutzer**: der Emby-Benutzer, dessen Wiedergabefortschritt für dieses Konto im Tab **Mein Emby** der [Emby-Seite](./emby.md#auf-der-seite-aktivitat) angezeigt wird (standardmäßig **Keiner**). Ist Jellyfin konfiguriert, tut **Jellyfin-Benutzer** dasselbe für die [Jellyfin-Seite](./jellyfin.md#auf-der-seite-aktivitat); jeder Server hat seine eigene Verknüpfung. Nur ein Administrator wählt ihn aus, sodass niemand sehen kann, was jemand anderes schaut. Derselbe Benutzer [meldet sich auch mit Emby oder Jellyfin an](#mit-emby-oder-jellyfin-anmelden), wenn dies aktiviert ist, daher kann ein Serverbenutzer nur mit einem Konto verknüpft werden. Plex braucht keine solche Auswahl: Ein aus Plex importiertes oder mit Plex angemeldetes Konto ist bereits mit seinem Plex-Konto verknüpft.

## Ein Konto ändern oder entfernen

- **Bearbeiten** ändert E-Mail, Name, Rolle, Zugriff, Seerr-Benutzer, Emby-Benutzer und Jellyfin-Benutzer. Neuer Zugriff gilt sofort, ohne erneute Anmeldung.
- Ein **neues temporäres Passwort** schließt die offenen Sitzungen des Kontos.
- **Löschen** entfernt das Konto und schließt seine Sitzungen. Das Entfernen einer Radarr- oder Sonarr-Instanz entfernt auch den dafür gewährten Zugriff.
