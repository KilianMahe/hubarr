# Primo avvio

Al primo avvio, Hubarr apre la procedura guidata di configurazione: finché l'account amministratore non esiste, ogni pagina riporta lì. La procedura guidata ha cinque passaggi, mostrati in alto sullo schermo.

## 1. Benvenuto

La schermata di benvenuto presenta ciò che Hubarr copre: librerie (Radarr, Sonarr, Lidarr, Chaptarr), scoperta e richieste (TMDB, Seerr), download (client torrent e Usenet, Gluetun), indexer e sottotitoli (Prowlarr, Bazarr), attività (Plex, Emby, Jellyfin, Tautulli, Tracearr) e monitoraggio (disponibilità dei servizi, TrueNAS, notifiche, riepilogo settimanale).

La procedura guidata si apre nella lingua del tuo browser se Hubarr la supporta, altrimenti in inglese. Scegli la lingua dell'interfaccia in alto a destra, dove ogni lingua è indicata con il proprio nome: diventa la lingua predefinita dell'istanza. Finché non è stata scelta nessuna lingua, ogni browser usa la propria.

## 2. Account amministratore

Inserisci un indirizzo e-mail, un nome visualizzato facoltativo e una password di almeno 8 caratteri, digitata due volte. L'account viene creato e accedi subito.

Da quel momento i primi due passaggi sono chiusi per sempre: i successivi sono normali pagine di amministrazione.

## 3. Servizi

Collega i servizi che usi: è l'elenco dei servizi delle [impostazioni](./impostazioni.md), con l'indirizzo e la chiave di ogni servizio, una prova di connessione prima del salvataggio e più istanze per Radarr, Sonarr e Lidarr. Il passaggio è facoltativo: **Salta questo passaggio** prosegue finché non è collegato nulla, **Continua** non appena un servizio è collegato.

## 4. Preferenze

Scegli la pagina aperta all'arrivo, il fuso orario (quello del server per impostazione predefinita) e i formati di data e ora; un'anteprima mostra il risultato. Se non cambi nulla, non viene salvato nulla. Il tema resta una scelta di ogni browser (pulsante in alto a destra), e il resto della visualizzazione (menu, dock, frequenze di aggiornamento, layout della home) si imposta in **Impostazioni → Visualizzazione**.

## 5. Fine

Un riepilogo elenca i servizi collegati (con il numero di istanze quando sono più di una), poi **Vai alla home** o **Apri le impostazioni** (utenti, notifiche, backup…).

I passaggi **Servizi**, **Preferenze** e **Fine** restano accessibili agli amministratori su `/setup/services`, `/setup/preferences` e `/setup/fin`.

## Menu laterale

Su computer, il menu laterale è sempre visibile; non c'è una barra superiore, ogni pagina porta il proprio titolo. Dall'alto in basso:

- il logo e la versione, poi la lente della **ricerca globale** (`Ctrl+K`) e la campanella delle notifiche, affiancate;
- **Home**, **Scopri**, **Calendario**, **Riepilogo settimanale** e **Richieste**;
- **Libreria** (**Librerie** quando contiene più voci): **Film** e **Serie TV**, una riga per istanza Radarr o Sonarr, ciascuna con il suo quadratino colorato (un link diretto quando c'è una sola istanza), **Musica**, **Libri** e **Manutenzione** (amministratori);
- **Pipeline**: **Download** (la pagina che riunisce tutti i client), **Indexer** (Prowlarr), **Sottotitoli** (Bazarr) e **Attività** (Tautulli, Tracearr, Plex, Emby, Jellyfin);
- **Infrastruttura**: **TrueNAS** e **Servizi** (amministratori: quanti servizi rispondono, un link al **Monitoraggio**);
- in fondo, il tuo account (avatar, nome e ruolo), poi il pulsante **Impostazioni** (amministratori) e il pulsante chiaro/scuro.

La voce della pagina corrente è evidenziata. I contatori stanno in una piccola pillola a destra della loro voce: richieste in attesa, download attivi e velocità di download in tempo reale (**↓ 22 MB/s**), stream in riproduzione (con un punto verde), il numero di film o serie di ogni istanza e quanti servizi rispondono. Un servizio o un'istanza irraggiungibile, o un conteggio **Servizi** con un incidente, diventa rosso. Un servizio disattivato, o con **Nel menu** non spuntato in **Impostazioni → Visualizzazione**, non compare.

Ogni account può anche organizzare il proprio menu in **Nel menu** (**Profilo → Preferenze di visualizzazione**, su computer): riordina le sezioni **Libreria**, **Pipeline** e **Infrastruttura**, e le voci all'interno di ogni sezione (una voce resta nella sua sezione), trascinando una riga per la maniglia o con i pulsanti Sposta su/Sposta giù; nascondi una voce o un'intera sezione con il pulsante a forma di occhio. **Home** resta sempre in cima. **Menu predefinito** ripristina l'ordine predefinito con tutto visibile. La scelta segue il tuo account su ogni dispositivo e non cambia nulla per gli altri account. Si applica solo alle voci che il tuo account vede: una voce nascosta in **Impostazioni → Visualizzazione** o che il tuo account non può leggere non ricompare mai, e un servizio attivato in seguito compare nella sua posizione predefinita.

Un clic sul tuo account apre il suo menu: **Il mio profilo**, **Informazioni** (la [pagina Informazioni](#pagina-informazioni), con un punto quando è uscita una nuova versione), **Comprimi la barra laterale** ed **Esci**.

Il menu può essere compresso in una colonna stretta di icone, dal menu dell'account o con il tasto `[`: il nome di ogni voce compare al passaggio del mouse, contatori e incidenti diventano un punto sull'icona, e **Film**, **Serie TV** o **Attività** aprono le loro istanze in un piccolo menu. Ogni browser ricorda la scelta. In una finestra più stretta di 1280 px il menu si comprime da solo; `[` lo apre per la sessione senza cambiare la scelta salvata.

Le finestre con schede (la scheda di un torrent, quella di un indexer) mantengono la stessa dimensione da una scheda all'altra: scorre solo il loro contenuto. Dietro qualsiasi finestra, la pagina è oscurata e leggermente sfocata (nessuna sfocatura quando il sistema chiede di ridurre la trasparenza).

## Home

**Home** riunisce cinque pagine: **Dashboard**, **Scopri**, **Esplora**, **Watchlist** e **Calendario**. Su computer, il menu laterale porta alla dashboard, a Scopri e al calendario, e Scopri, Esplora e Watchlist sono collegate da schede; su mobile, la dashboard e il calendario sono nel dock, e Scopri è nella pagina **Altro**. Ogni pagina mantiene il suo indirizzo (`/tableau-de-bord`, `/decouverte`, `/decouverte/explorer`, `/decouverte/watchlist`, `/calendrier`). Scopri, Esplora e Watchlist compaiono quando TMDB è configurato, il calendario quando lo è Radarr o Sonarr; Scopri (con Esplora e Watchlist) e il calendario possono essere nascosti in **Impostazioni → Visualizzazione**. La home page scelta nelle impostazioni (`/`, aperta anche dal logo) non cambia.

## Su mobile

L'interfaccia si adatta agli schermi stretti:

- **Dock**, una barra fluttuante in fondo a ogni schermata: fino a quattro voci fissate, poi **Altro**. Per impostazione predefinita **Home**, **Film** e **Serie TV** (l'ultima istanza che hai aperto), **Calendario**; ogni account sceglie le proprie in **Nel dock** (**Profilo → Preferenze di visualizzazione**, anche in **Impostazioni → Visualizzazione** per gli amministratori): qualsiasi voce del menu, nell'ordine che preferisci (trascina una riga per la maniglia o usa i pulsanti Sposta su/Sposta giù). La scelta segue il tuo account su ogni dispositivo. La pagina corrente è mostrata come una pillola colorata con il suo nome, le altre come icone. Una voce fissata il cui servizio non è configurato, o che è nascosta dal menu, viene esclusa dal dock ma resta fissata, contrassegnata come **Non disponibile**, finché non la rimuovi. Il dock si fa da parte durante una selezione multipla e sulla pagina di un film o di una serie, che ha la propria barra delle azioni.
- Pagina **Altro**: notifiche e ricerca globale accanto al titolo, una scheda con il tuo account (profilo, **Impostazioni** per gli amministratori, uscita), poi schede con contatori: **Librerie** (Film, Serie TV, Musica, Libri, una riga per istanza, e Manutenzione per gli amministratori), **Pipeline** (Download, Indexer, Sottotitoli, Attività), **Infrastruttura** (TrueNAS, Servizi per gli amministratori) ed **Esplora** (Scopri, Richieste, Riepilogo settimanale). Gli amministratori vedono quanti servizi non sono attivati, con **Gestisci** che porta a **Impostazioni → Servizi**. In fondo, **App** (Informazioni, chiaro/scuro) e la versione. Una pagina aperta da lì ha un pulsante indietro accanto al titolo.
- **Titolo della pagina e schede**: non c'è una barra superiore; ogni pagina mostra il suo titolo, e un servizio con più pagine (Radarr, Sonarr, Prowlarr, Bazarr, Seerr, Tracearr, SABnzbd, NZBGet) le mostra come schede sotto il titolo, scorrevoli lateralmente. L'azione principale (aggiungere un film, una serie, un indexer, un NZB) è un pulsante rotondo fluttuante sopra il dock.
- **Impostazioni**: nella pagina **Impostazioni**, le schede contengono i suoi gruppi e la sezione mostrata è indicata sotto il titolo. Nelle pagine delle impostazioni di un servizio, le schede contengono i gruppi (profili, integrazioni, generale, sistema…): un tocco su un gruppo elenca le sue pagine.
- **Scheda Server** (Radarr, Sonarr): versione del servizio, contatori della libreria, altre pagine dell'istanza e comandi. La configurazione del servizio si apre da **Impostazioni → Servizi**.
- **Ricerca**: in una libreria, il suo campo di ricerca si trova sotto il titolo; la ricerca globale è sulla dashboard (lente) e nella pagina **Altro**.
- **Pressione prolungata** su un film, una serie o un torrent: viene selezionato; una barra in alto mostra quanti elementi sono selezionati, "seleziona tutto" e un modo per uscire dalla selezione, mentre le azioni restano in basso. Un tocco breve aggiunge o rimuove poi un elemento.
- **Trascina verso il basso** in cima a una libreria o a un elenco di download per aggiornarlo.
- **Pagina di un film o di una serie**: le ricerche e l'aggiornamento restano nella pagina, sotto il pulsante di monitoraggio; il pulsante fluttuante modifica il film, e su una serie il pulsante a forma di fulmine riunisce rinomina, file e modifica.
- I messaggi di conferma compaiono in alto sullo schermo.

## Pagina Informazioni

La pagina **Informazioni** (`/a-propos`), accessibile a ogni account da **Informazioni** nel menu dell'account in fondo al menu laterale (**Informazioni** nella pagina **Altro** su mobile), riunisce la versione, il link **Aiuto** (questa documentazione, nella lingua dell'interfaccia), il **Codice sorgente**, la **Licenza** (AGPL-3.0-or-later), le note e i crediti (Hubarr si ispira a Prismarr) e le principali librerie open source su cui Hubarr è costruito. La schermata di accesso mantiene il proprio link **Codice sorgente**.

### Avviso di nuova versione

Gli amministratori vedono anche una scheda **Aggiornamenti** nella pagina Informazioni. Quando viene pubblicata una nuova versione di Hubarr, compare un punto sul tuo account in fondo al menu laterale e su **Informazioni** nel suo menu (sulla voce **Informazioni** della pagina **Altro** su mobile), e la scheda mostra la nuova versione, la data di pubblicazione, le note di rilascio e un link alla release su GitHub; la [notifica](./notifiche.md) **Nuova versione di Hubarr** viene inviata una volta per versione. Altrimenti la scheda indica se Hubarr è aggiornato o perché non viene verificato.

Hubarr legge l'ultima release del suo repository pubblico su GitHub insieme agli [aggiornamenti dei servizi](./monitoraggio.md#versioni-e-aggiornamenti), ogni 6 ore, e solo quando **Verifica gli aggiornamenti su GitHub** è spuntato (**Impostazioni → Automazione → Monitoraggio**): se non è spuntato, Hubarr non contatta mai GitHub. Le versioni preliminari non vengono mai proposte, e una versione di sviluppo o un'immagine compilata localmente non viene mai verificata. L'aggiornamento resta nelle tue mani: scarica la nuova immagine (vedi [Installazione](./installazione.md)).

## Accesso

La schermata di accesso, come la procedura guidata, è una scheda centrata sul gradiente indaco del saluto della home, con il pulsante chiaro/scuro in alto a destra e la licenza e il link **Codice sorgente** sotto. Chiede l'indirizzo e-mail e la password. Dopo **5 tentativi falliti in 15 minuti**, l'accesso viene bloccato per quell'account e quell'indirizzo IP fino alla fine della finestra. Dopo 10 tentativi sullo stesso account da qualsiasi indirizzo, ogni nuovo tentativo attende un ritardo che raddoppia (fino a 1 minuto), tranne dagli indirizzi da cui l'account ha effettuato l'accesso negli ultimi 30 giorni (vedi [Risoluzione dei problemi](./risoluzione-dei-problemi.md)).

"Ricordami" mantiene aperta la sessione per 7 giorni dopo la tua ultima visita, anche dopo la chiusura del browser.

## Password dimenticata

Non c'è un ripristino via e-mail. Dalla macchina che ospita Hubarr:

```sh
docker exec -it hubarr hubarr user:reset-password admin@example.com
```

Il comando chiede due volte la nuova password, senza mostrarla, poi chiude tutte le sessioni dell'account.
