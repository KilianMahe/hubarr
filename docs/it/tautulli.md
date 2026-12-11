# Collegare Tautulli

Hubarr legge l'attività del tuo server Plex tramite [Tautulli](https://tautulli.com): i suoi stream in corso e la sua cronologia alimentano la pagina [Attività](./attivita.md), insieme a quelli delle altre fonti, e le sue statistiche dettagliate, i grafici, le librerie e gli utenti hanno una propria scheda **Tautulli**. Aperta a ogni utente Hubarr che può leggere Tautulli, a meno che l'account non abbia il livello **Personale** su un media server (vedi [Attività](./attivita.md#accesso)).

## Configurare il servizio

1. In Tautulli, copia la **chiave API** (_Settings → Web Interface → API_).
2. In Hubarr, apri **Impostazioni → Servizi → Tautulli**, inserisci l'**URL** (per esempio `http://tautulli:8181`) e la chiave API.
3. **Prova** verifica la connessione; salva.

## La scheda Tautulli

Tautulli alimenta le schede unificate della pagina [Attività](./attivita.md) (riepilogo, in riproduzione, statistiche, cronologia): una riproduzione che registra viene unita alla stessa riproduzione vista da Tracearr o Plex. Il nome del suo server, letto da Tautulli, è quello usato dal filtro per server. La sua scheda **Tautulli** (`/activite/tautulli`) conserva ciò che solo Tautulli fornisce:

- **Filtri**: periodo (7, 30 o 90 giorni), metrica (numero di riproduzioni o durata) e utente; si applicano a statistiche e grafici.
- **Statistiche**: quattro riquadri (film più visto, serie più vista, utente più attivo, picco di stream simultanei, con il giorno e l'ora del picco) e il grafico **Riproduzioni per giorno della settimana**, i film nel colore d'accento e le serie in arancione; sotto **Dettagli**, film e serie più visti e più popolari, utenti e piattaforme più attivi, picchi di stream simultanei.
- **Grafici**: riproduzioni nel tempo (per tipo di media o di stream), per ora, per piattaforma, per risoluzione della sorgente e dello stream, per utente, e stream simultanei. Ogni grafico ha una scala di valori; passa sopra una barra (o toccala) per vederne i valori per serie e il loro totale.
- **Cronologia**: 25 riproduzioni, poi **Carica altro**; una riproduzione apre i dettagli del titolo (trama, generi, registi, cast, dettagli del file). Poi **Librerie** e **Utenti**.

I poster passano da Hubarr: il tuo browser non contatta mai Tautulli o Plex direttamente.

## Risoluzione dei problemi

- **"Tautulli è irraggiungibile"**: l'URL non è raggiungibile dal container di Hubarr.
- **"Chiave API di Tautulli non valida"**: copia di nuovo la chiave API di Tautulli.
