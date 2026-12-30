# TrueNAS verbinden

Hubarr überwacht deinen [TrueNAS SCALE](https://www.truenas.com/truenas-scale/)-Server: CPU, Arbeitsspeicher und Temperatur, ZFS-Pools und ihre Festplatten, aktive Warnungen, und benachrichtigt dich, wenn etwas schiefgeht. TrueNAS **24.10 und neuer** werden unterstützt.

## Den Dienst konfigurieren

1. Erstelle in TrueNAS einen API-Schlüssel: **Benutzermenü (oben rechts) → API-Schlüssel → Hinzufügen**. Kopiere den Schlüssel (`1-…`), er wird nur einmal angezeigt.
2. Öffne in Hubarr **Einstellungen → Dienste → TrueNAS** und gib ein:
   - die **URL** der TrueNAS-Weboberfläche, **mit https** (zum Beispiel `https://truenas.local`);
   - den **API-Schlüssel**;
   - bei TrueNAS 25.04 und neuer den **Schlüsselbenutzer** (das TrueNAS-Konto, dem der Schlüssel gehört). Bei 24.10 kann er leer bleiben.
3. TrueNAS verwendet standardmäßig ein selbstsigniertes Zertifikat: Hake **Selbstsigniertes Zertifikat akzeptieren** an. Die Verbindung bleibt verschlüsselt, aber das Zertifikat wird nicht geprüft; beschränke dies daher auf dein lokales Netzwerk.
4. **Testen** prüft die Verbindung; speichere.

::: warning https verwenden
TrueNAS widerruft einen API-Schlüssel, der unverschlüsselt empfangen wurde. Bei einer `http://`-Adresse zeigt Hubarr in den Einstellungen und auf der TrueNAS-Seite eine Warnung: Wechsle zu `https://`.
:::

Hubarr spricht mit TrueNAS über dessen WebSocket-API. Es versucht zuerst die API von TrueNAS 25.04 und neuer (`/api/current`) und greift dann von selbst auf die alte API von 24.10 (`/websocket`) zurück. Die Verbindung bleibt offen und wird nach einer Unterbrechung wieder geöffnet (nach 1 Sekunde, dann immer länger bis zu einer Minute). Wenn du TrueNAS aktualisierst, muss sich in Hubarr nichts ändern.

## Die Seite

**TrueNAS** erscheint im Seitenmenü im Abschnitt **Infrastruktur**. Die Seite zeigt:

- **Kopfzeile**: Servername, TrueNAS-Version, Laufzeit (und **Legacy-API (24.10)**, wenn diese verwendet wird);
- **CPU**: Modell, Ring der durchschnittlichen Auslastung, Kerne und Threads, höchste Auslastung (und wie viele Threads sie erreichen), heißester Kern sowie ein Balkendiagramm der Auslastung jedes Threads und der Temperatur jedes Kerns;
- **Arbeitsspeicher**: gesamter Speicher, aufgeteilt in freien Speicher, den ZFS-Cache (auf Anforderung zurückgegeben) und Dienste;
- **Netzwerk**: eine Karte pro Schnittstelle, mit ihrer IPv4-Adresse, Verbindungsstatus, aktuellen eingehenden und ausgehenden Raten und der letzten Stunde (ein Punkt alle 30 Sekunden). Ein Administrator blendet eine ungenutzte Schnittstelle mit ihrer Schaltfläche **Ausblenden** aus und zeigt sie in den Einstellungen der Seite wieder an;
- **Pools**: eine Karte pro Pool, mit seinem Status, Ring des belegten Speicherplatzes, Datentopologie (zum Beispiel **2 × RAIDZ1 · 3 Festplatten pro vdev**), nutzbarer Kapazität und freiem Speicherplatz (des Root-Datasets des Pools, ohne Parität, wie in TrueNAS), letztem Scrub und seiner Dauer (oder dem laufenden Scrub oder Resilver), dann Festplatten mit Fehlern, Daten-vdevs, Caches, Logs, Spares und Festplatten;
- **Verlauf**: CPU, Arbeitsspeicher (ZFS-Cache, Dienste und insgesamt belegt, als Speichergrößen), Temperatur, Netzwerk (eingehende und ausgehende Raten aller Schnittstellen) oder Datenträger (gesamte Lese- und Schreibgeschwindigkeit aller Datenträger) über 24 Stunden oder 7 Tage, als Flächendiagramm. Bei jeder [Monitoring](./monitoring.md)-Prüfung (standardmäßig jede Minute) wird ein Messwert erfasst und 7 Tage aufbewahrt;
- **Datenträger**: jede Festplatte mit ihrem Typ (HDD und Drehzahl, SSD), Modell, Seriennummer, Größe, Pool, Temperatur (orange, dann rot ab 45 / 55 °C bei einer Festplatte, 60 / 70 °C bei einer SSD; unbekannt bei einer schlafenden Festplatte) sowie ihrem Status und ihren Fehlern in ihrem Pool. Eine Tabelle am Computer, eine Karte pro Festplatte auf dem Handy; höchstens einmal pro Minute aktualisiert;
- **Warnungen**: die aktiven TrueNAS-Warnungen, die schwerwiegendsten zuerst (verworfene Warnungen werden ausgelassen). Ein Administrator verwirft eine Warnung mit ihrer Schaltfläche **Warnung verwerfen** (das Kreuz), wie in TrueNAS; **Rückgängig** in der folgenden Meldung stellt sie wieder her. Warnungen, die TrueNAS nicht verwerfen kann, haben keine Schaltfläche. Das Verwerfen erfordert einen API-Schlüssel, der Warnungen ändern darf (zum Beispiel der Schlüssel eines vollwertigen Administratorkontos); andernfalls weist Hubarr darauf hin und nichts ändert sich.

Die Seite folgt den Rechten des Kontos auf TrueNAS (**Einstellungen → Benutzer**).

## Monitoring und Benachrichtigungen

TrueNAS ist Teil des [Monitorings](./monitoring.md): Status, Latenz, installierte Version, Laufzeit und **Update verfügbar**, wenn TrueNAS eines anbietet.

Sind [Benachrichtigungen](./benachrichtigungen.md) eingerichtet, wird eine **TrueNAS-Warnung** gesendet:

- wenn ein Pool nicht mehr fehlerfrei ist (degradiert, ausgefallen…);
- bei jeder kritischen TrueNAS-Warnung (critical, alert, emergency);
- wenn CPU oder Arbeitsspeicher die gewählte Zeit über ihrem Schwellenwert bleiben.

Eine kritische Warnung und ein Pool-Status werden **einmal** gemeldet, wenn sie auftreten: keine Erinnerung, solange sie bestehen, auch nicht nach einem Neustart von Hubarr. Ein Pool, der wieder fehlerfrei wird, oder eine Warnung, die behoben oder verworfen wird (in Hubarr oder in TrueNAS), wird vergessen: Kommt sie zurück, wird erneut benachrichtigt, ebenso bei einem Pool, der seinen Status wechselt (degradiert, dann ausgefallen).

Die Einstellungs-Schaltfläche der Seite (Administratoren) legt die Schwellenwerte für CPU und Arbeitsspeicher (standardmäßig 90 %), die Zeit (standardmäßig 10 Minuten) und die angezeigten Netzwerkschnittstellen fest (ausgeblendete verlassen auch die Netzwerksumme des Verlaufs).

## Fehlerbehebung

- **„TrueNAS antwortet nicht“**: Prüfe die Adresse und dass die Weboberfläche vom Hubarr-Container aus erreichbar ist. Bei `https` erfordert ein selbstsigniertes Zertifikat **Selbstsigniertes Zertifikat akzeptieren**.
- **„Der TrueNAS-API-Schlüssel darf Warnungen nicht verwerfen“**: Der Schlüssel kann TrueNAS lesen, aber keine Warnungen ändern; verwende den Schlüssel eines Kontos mit Schreibzugriff auf Warnungen.
- **„API-Schlüssel abgelehnt“**: Der Schlüssel wurde widerrufen (über `http` verwendet?) oder falsch eingegeben; trage bei TrueNAS 25.04 und neuer den Schlüsselbenutzer ein.
