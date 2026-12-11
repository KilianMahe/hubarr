# Riepilogo settimanale

Il riepilogo settimanale (`/resume-semaine`, **Riepilogo settimanale** nel menu laterale, nella pagina **Altro** su mobile) riassume gli ultimi sette giorni: cosa è arrivato nelle tue librerie e cosa è stato visto di più. È aperto a ogni account e mostra solo i servizi e le istanze che l'account può leggere; la voce compare non appena è configurato uno tra Radarr, Sonarr, Lidarr, Chaptarr, Tracearr, Tautulli o Plex.

## Importazioni della settimana

I riquadri in alto contano i **film**, gli **episodi**, gli **album** e i **libri** importati durante la settimana, poi una riga di locandine per tipo:

- **Film**: i film che Radarr ha importato da un download, su ogni istanza;
- **Serie**: le serie che hanno ricevuto nuovi episodi, con il numero di episodi importati (conta anche un nuovo episodio di una serie che segui già);
- **Album**: gli album per cui Lidarr ha importato delle tracce, con l'artista;
- **Libri**: i libri e gli audiolibri importati da Chaptarr, con l'autore.

Hubarr legge la cronologia delle importazioni di ogni istanza (Radarr e Sonarr _download imported_, Lidarr _track file imported_, Chaptarr _book file imported_): un titolo solo aggiunto a una libreria, ancora senza file, non conta. Un film o una serie apre la sua anteprima rapida; un album la sua [pagina album](./lidarr.md#pagina-dell-album), un libro la sua [pagina libro](./chaptarr.md). Quando un'istanza non risponde, un banner la nomina e il resto della sezione rimane. Ogni riga mostra fino a 24 titoli, i più recenti per primi; il riquadro li conta tutti.

## Più visti

Tempo di visione, riproduzioni e i cinque film e serie più visti degli ultimi sette giorni, da un'unica fonte così che una riproduzione non venga mai contata due volte: [Tracearr](./tracearr.md), altrimenti [Tautulli](./tautulli.md), altrimenti [Plex](./plex.md) (la sua cronologia di riproduzione). La pagina indica la fonte usata. Spettatori e client non vengono mostrati qui, perché ogni account può aprire la pagina.

## Nella home

Il widget **La settimana in breve** (**Aggiungi un widget** nella [home](./dashboard.md#widget-aggiuntivi)) riassume il riepilogo: importazioni e ore di visione, i riquadri, poi le locandine delle importazioni della settimana, a seconda delle sue dimensioni.

## Notifica settimanale

Gli amministratori ricevono il riepilogo come notifica **Riepilogo settimanale**: spuntala negli **Eventi** di un canale (disattivata per impostazione predefinita), oppure in **Profilo → Notifiche** per le notifiche del browser. Invia il numero di film, episodi, album e libri importati e il titolo più visto, e apre la pagina al clic.

Il giorno e l'ora si impostano nella scheda **Riepilogo settimanale** di **Impostazioni → Notifiche** (lunedì alle 9:00 per impostazione predefinita, nel fuso orario del server Hubarr, `TZ`); la scheda mostra il prossimo invio. Se Hubarr viene riavviato meno di sei ore dopo l'orario del riepilogo, il riepilogo viene inviato all'avvio; non viene mai inviato due volte per la stessa settimana. Senza alcun canale o dispositivo che lo abbia spuntato, Hubarr non lo calcola.
