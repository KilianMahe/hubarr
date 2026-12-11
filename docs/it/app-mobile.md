# App mobile (PWA)

Hubarr è una **progressive web app**: installala nella schermata Home di uno smartphone, di un tablet o di un computer, e si aprirà a schermo intero, senza barra degli indirizzi, come un'app nativa.

## Requisiti

L'installazione richiede una connessione **HTTPS** (vedi [Reverse proxy](./reverse-proxy.md)). Su `http://192.168.x.x:7070`, l'app funziona comunque nel browser ma non può essere installata.

## Installazione

- **Android (Chrome, Edge)**: menu ⋮ → **Installa app** (oppure **Aggiungi a schermata Home**).
- **iPhone e iPad (Safari)**: pulsante Condividi → **Aggiungi alla schermata Home**.
- **Desktop (Chrome, Edge)**: icona di installazione a destra della barra degli indirizzi.

## Cosa viene conservato offline

Il service worker conserva la **shell** dell'applicazione (pagina, script, stili, icone) per un avvio rapido. Una nuova versione di Hubarr viene caricata al successivo avvio.

## Notifiche

L'app installata (o il browser) può mostrare le notifiche di Hubarr anche quando è chiusa: attivale in **Profilo → Notifiche**. Su iPhone e iPad, funziona solo dall'app aggiunta alla schermata Home. Vedi [Notifiche](./notifiche.md#notifiche-nel-browser-web-push).

## Visualizzazione immediata alla riapertura

Il browser conserva inoltre, per 24 ore, ciò che hai visto per ultimo nella dashboard, in Scopri, nel calendario, nelle librerie e nelle pagine dei film e delle serie. Quando ricarichi o riapri Hubarr, queste schermate mostrano subito questo contenuto, poi lo aggiornano: una linea sottile in cima allo schermo indica che l'aggiornamento è in corso.

- Log, impostazioni, il tuo profilo, l'attività e le code di download non vengono mai conservati: provengono sempre dai tuoi servizi.
- Questa copia appartiene al tuo account e alla versione di Hubarr: viene cancellata quando esci, quando la sessione termina, quando accede un altro account e quando Hubarr viene aggiornato.
- Senza rete, l'app si apre su questo contenuto ma non può aggiornarlo.

## Gesti su mobile

I gesti specifici per mobile (dock, pressione prolungata per selezionare, trascina per aggiornare…) sono descritti in [Primo avvio](./primo-avvio.md#su-mobile).
