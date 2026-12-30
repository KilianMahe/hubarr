# Collegare TrueNAS

Hubarr segue il tuo server [TrueNAS SCALE](https://www.truenas.com/truenas-scale/): CPU, memoria e temperatura, pool ZFS e relativi dischi, avvisi attivi, e ti avvisa quando qualcosa non va. Sono supportate le versioni di TrueNAS **24.10 e successive**.

## Configurare il servizio

1. In TrueNAS, crea una chiave API: **menu utente (in alto a destra) → API Keys → Add**. Copia la chiave (`1-…`), viene mostrata una sola volta.
2. In Hubarr, apri **Impostazioni → Servizi → TrueNAS** e inserisci:
   - l'**URL** dell'interfaccia web di TrueNAS, **in https** (ad esempio `https://truenas.local`);
   - la **chiave API**;
   - con TrueNAS 25.04 e successivi, l'**utente della chiave** (l'account TrueNAS a cui appartiene la chiave). Può restare vuoto con la 24.10.
3. TrueNAS usa per impostazione predefinita un certificato autofirmato: spunta **Accetta un certificato autofirmato**. La connessione resta cifrata, ma il certificato non viene verificato, quindi riservalo alla tua rete locale.
4. **Prova** verifica la connessione; salva.

::: warning Usa https
TrueNAS revoca una chiave API ricevuta senza cifratura. Con un indirizzo `http://`, Hubarr mostra un avviso nelle impostazioni e nella pagina TrueNAS: passa a `https://`.
:::

Hubarr comunica con TrueNAS tramite la sua API WebSocket. Prova prima l'API di TrueNAS 25.04 e successivi (`/api/current`), poi ripiega da solo sull'API legacy della 24.10 (`/websocket`). La connessione resta aperta e si riapre dopo un'interruzione (dopo 1 secondo, poi sempre più a lungo fino a un minuto). Quando aggiorni TrueNAS, in Hubarr non devi cambiare nulla.

## La pagina

**TrueNAS** compare nel menu laterale, nella sezione **Infrastruttura**. La pagina mostra:

- **Intestazione**: nome del server, versione di TrueNAS, uptime (e **API legacy (24.10)** quando è in uso quest'ultima);
- **CPU**: modello, anello di utilizzo medio, core e thread, utilizzo più alto (e quanti thread lo raggiungono), core più caldo, e un grafico a barre dell'utilizzo di ogni thread e della temperatura di ogni core;
- **Memoria**: memoria totale, suddivisa tra memoria libera, cache ZFS (restituita su richiesta) e servizi;
- **Rete**: una scheda per interfaccia, con il suo indirizzo IPv4, lo stato del collegamento, le velocità attuali in entrata e in uscita e l'ultima ora (un punto ogni 30 secondi). Un amministratore nasconde un'interfaccia inutilizzata con il suo pulsante **Nascondi** e la mostra di nuovo dalle impostazioni della pagina;
- **Pool**: una scheda per pool, con il suo stato, l'anello dello spazio usato, la topologia dei dati (ad esempio **2 × RAIDZ1 · 3 dischi per vdev**), la capacità utilizzabile e lo spazio libero (del dataset radice del pool, parità esclusa, come in TrueNAS), l'ultimo scrub e la sua durata (oppure lo scrub o il resilver in corso), poi i dischi con errori, i vdev di dati, cache, log, spare e dischi;
- **Cronologia**: CPU, memoria (cache ZFS, servizi e totale usato, come dimensioni di memoria), temperatura, rete (velocità in entrata e in uscita di tutte le interfacce) o dischi (lettura e scrittura totali di tutti i dischi) su 24 ore o 7 giorni, come grafico ad area. Una misura viene rilevata a ogni controllo del [monitoraggio](./monitoraggio.md) (ogni minuto per impostazione predefinita) e conservata 7 giorni;
- **Dischi**: ogni disco con il suo tipo (HDD e velocità di rotazione, SSD), modello, numero di serie, dimensione, pool, temperatura (arancione poi rosso oltre 45 / 55 °C per un disco rigido, 60 / 70 °C per un SSD; sconosciuta per un disco in standby) e il suo stato ed errori nel pool. Una tabella su computer, una scheda per disco su mobile; aggiornata al massimo una volta al minuto;
- **Avvisi**: gli avvisi attivi di TrueNAS, dal più grave (gli avvisi ignorati sono esclusi). Un amministratore ignora un avviso con il suo pulsante **Ignora avviso** (la croce), come in TrueNAS; **Annulla** nel messaggio che segue lo ripristina. Gli avvisi che TrueNAS non può ignorare non hanno il pulsante. Per ignorarli serve una chiave API autorizzata a modificare gli avvisi (ad esempio una chiave di un account amministratore completo); altrimenti Hubarr lo segnala e non cambia nulla.

La pagina segue i diritti dell'account su TrueNAS (**Impostazioni → Utenti**).

## Monitoraggio e notifiche

TrueNAS fa parte del [monitoraggio](./monitoraggio.md): stato, latenza, versione installata, uptime e **Aggiornamento disponibile** quando TrueNAS ne propone uno.

Con le [notifiche](./notifiche.md) configurate, viene inviato un **Avviso TrueNAS**:

- quando un pool non è più integro (degradato, guasto…);
- per ogni avviso critico di TrueNAS (critical, alert, emergency);
- quando la CPU o la memoria resta sopra la sua soglia per il tempo scelto.

Un avviso critico e uno stato di pool vengono notificati **una sola volta**, quando compaiono: nessun promemoria finché durano, nemmeno dopo un riavvio di Hubarr. Un pool che torna integro, o un avviso risolto o ignorato (in Hubarr o in TrueNAS), viene dimenticato: viene notificato di nuovo se si ripresenta, così come un pool che cambia stato (degradato, poi guasto).

Il pulsante delle regolazioni della pagina (amministratori) imposta le soglie di CPU e memoria (90 % per impostazione predefinita), il tempo (10 minuti per impostazione predefinita) e le interfacce di rete mostrate (quelle nascoste escono anche dal totale di rete della cronologia).

## Risoluzione dei problemi

- **"TrueNAS non risponde"**: controlla l'indirizzo e che l'interfaccia web sia raggiungibile dal container di Hubarr. Con `https`, un certificato autofirmato richiede **Accetta un certificato autofirmato**.
- **"La chiave API di TrueNAS non è autorizzata a ignorare gli avvisi"**: la chiave può leggere TrueNAS ma non modificare gli avvisi; usa una chiave di un account con accesso in scrittura agli avvisi.
- **"Chiave API rifiutata"**: la chiave è stata revocata (usata via `http`?) o digitata male; con TrueNAS 25.04 e successivi, indica l'utente della chiave.
