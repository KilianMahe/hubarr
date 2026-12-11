# Monitoraggio

La pagina **Monitoraggio** segue la disponibilità di ogni servizio configurato (tranne TMDB, un'API esterna, e Gluetun) e di ogni istanza Radarr/Sonarr attiva, ne conserva la cronologia e ti avvisa quando esce un aggiornamento. È riservata agli amministratori: aprila dalla voce **Servizi** del menu laterale (gruppo **Infrastruttura**, pagina **Altro** su mobile), che mostra anche quanti di questi servizi rispondono (stesso totale del riquadro **Online**), oppure vai su `/monitoring`.

## Come funziona

Hubarr controlla ogni servizio in background, ogni 60 secondi per impostazione predefinita, che qualcuno abbia o meno una pagina aperta. Un controllo è la stessa richiesta della scheda **Servizi** e del pulsante **Prova** delle impostazioni (`system/status` per gli \*arr, `app/version` per qBittorrent…): registra se il servizio ha risposto e quanto tempo ha impiegato.

- **Stato**: **Online** (risponde in 750 ms o meno), **Lento** (fino a 2 secondi), **Molto lento** (oltre), **Irraggiungibile**, o **Irraggiungibile (in pausa)** quando Hubarr attende un po' prima di riprovare un servizio che ha smesso di rispondere.
- **Disponibilità**: la quota di controlli riusciti nelle ultime 24 ore, 7 giorni e 30 giorni.
- **Cronologia**: i controlli vengono conservati in dettaglio per 48 ore, poi riassunti per ora e conservati 90 giorni. La cronologia sopravvive ai riavvii.

## La pagina

In alto, quattro dati: servizi online, disponibilità media nelle 24 ore, latenza media e numero di aggiornamenti disponibili. **Aggiorna** esegue subito un controllo di tutti i servizi (aggiornamenti compresi).

Sotto, una scheda per servizio o istanza:

| Elemento      | Contenuto                                                                                                                                                                                                                                                                                                                    |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stato         | Punto colorato ed etichetta; durante un'interruzione, da quanto tempo è iniziata.                                                                                                                                                                                                                                            |
| Latenza       | Tempo di risposta dell'ultimo controllo.                                                                                                                                                                                                                                                                                     |
| Versione      | Versione installata, letta dal servizio.                                                                                                                                                                                                                                                                                     |
| Aggiornamento | **Versione x.y.z disponibile**, con un link alle note di rilascio quando l'informazione proviene da GitHub.                                                                                                                                                                                                                  |
| Disponibilità | 24 ore, 7 giorni e 30 giorni, ciascuno con un piccolo indicatore.                                                                                                                                                                                                                                                            |
| Cronologia    | Un blocco per intervallo del periodo scelto (30 minuti su 24 ore, 3 ore su 7 giorni, un giorno su 30 giorni): verde quando ogni controllo è riuscito, arancione per un'interruzione parziale, rosso quando il servizio non ha mai risposto, sulla barra vuota senza controlli. Passa sopra o tocca un blocco per i dettagli. |
| **Latenza**   | Apre la latenza media del periodo come grafico ad area (un vuoto dove nessun controllo è riuscito).                                                                                                                                                                                                                          |

Il selettore **24 h / 7 giorni / 30 giorni** cambia il periodo di ogni cronologia.

## Previsione dello spazio

Sotto i servizi, la sezione **Spazio di archiviazione** segue quanto si riempiono i tuoi volumi e stima quando saranno pieni:

- i dischi che contengono una **cartella radice** di Radarr o Sonarr (ogni istanza attiva, un disco visto da più istanze contato una volta, come nel widget **Spazio su disco**);
- i **pool** di [TrueNAS](./truenas.md) (capacità utilizzabile, come la mostra TrueNAS).

Hubarr registra il loro utilizzo **una volta all'ora**, insieme ai controlli dei servizi, e conserva 90 giorni di letture. La tendenza è una retta adattata alle letture degli ultimi 30 giorni; richiede almeno 24 ore di letture.

| Elemento      | Contenuto                                                                                                                                                                                                    |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Utilizzo      | Spazio usato e totale, percentuale e barra (arancione oltre il 90 %, rossa quando il volume sta per riempirsi).                                                                                              |
| Crescita      | Spazio medio aggiunto al giorno nel periodo.                                                                                                                                                                 |
| Pieno stimato | Data e giorni rimanenti, con **Presto pieno** sotto la soglia di avviso; **Non si sta riempiendo** quando la tendenza è piatta, in calo o a più di 5 anni; **Letture ancora insufficienti** prima di 24 ore. |
| Grafico       | Utilizzo giornaliero negli ultimi 30 giorni, con la linea di tendenza.                                                                                                                                       |

I volumi più vicini a riempirsi vengono per primi. Il widget della dashboard **Previsione dello spazio** (amministratori) mostra lo stesso elenco in breve.

## Versioni e aggiornamenti

La versione installata viene letta una volta all'ora, e di nuovo quando un servizio torna disponibile.

- **Radarr, Sonarr, Prowlarr, [Plex](./plex.md) e [TrueNAS](./truenas.md)** segnalano i propri aggiornamenti: Hubarr mostra l'ultima versione che propongono.
- Per gli altri servizi (Bazarr, qBittorrent, Transmission, Deluge, SABnzbd, NZBGet, Tautulli, Emby, Jellyfin, Seerr, Tracearr), Hubarr confronta la versione installata con l'**ultima release pubblicata su GitHub** dal progetto (versioni preliminari escluse), verificata ogni 6 ore.

Gluetun non ha una versione da confrontare.

Le nuove versioni di Hubarr stesso vengono verificate contemporaneamente, dal suo repository pubblico: vedi [Avviso di nuova versione](./primo-avvio.md#avviso-di-nuova-versione).

GitHub viene contattato in forma anonima e solo per i servizi che usi (e per Hubarr stesso). Togli la spunta da **Verifica gli aggiornamenti su GitHub** nelle impostazioni e Hubarr non contatterà mai GitHub.

## Impostazioni

Il pulsante delle regolazioni della pagina porta a **Impostazioni → Automazione → Monitoraggio** (`/admin/settings/automation/monitoring`), comune a tutti gli amministratori:

| Impostazione                             | Predefinito | Uso                                                                                                                                                |
| ---------------------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Intervallo di controllo**              | 60 s        | Tempo tra due controlli di ogni servizio (da 30 a 3.600 secondi).                                                                                  |
| **Ritardo dell'avviso**                  | 5 min       | Interruzione continua prima della notifica **Servizio irraggiungibile** (da 1 a 240 minuti).                                                       |
| **Verifica gli aggiornamenti su GitHub** | attivato    | Vedi sopra.                                                                                                                                        |
| **Avviso di spazio**                     | 30 giorni   | **Spazio di archiviazione quasi pieno** viene inviato quando la data stimata di riempimento di un volume è più vicina di così (da 1 a 365 giorni). |

## Notifiche

Con le [notifiche](./notifiche.md) configurate, il monitoraggio invia:

- **Servizio irraggiungibile**, una volta per interruzione, dopo il ritardo dell'avviso: una breve interruzione resta silenziosa;
- **Servizio di nuovo disponibile** quando un servizio segnalato come irraggiungibile risponde di nuovo;
- **Aggiornamento disponibile**, una volta per nuova versione;
- **Nuova versione di Hubarr**, una volta per nuova versione di Hubarr;
- **Spazio di archiviazione quasi pieno** quando la data stimata di riempimento di un volume è più vicina dell'avviso di spazio, al massimo una volta a settimana per volume.

Un'interruzione in corso quando Hubarr si riavvia viene ripresa da dove era: non viene né segnalata due volte né dimenticata.
