# Collegare Seerr

Hubarr amministra [Seerr](https://github.com/Fallenbagel/jellyseerr) (in precedenza Jellyseerr / Overseerr): richieste degli utenti, account e permessi, impostazioni, server Radarr e Sonarr, task, cache e log. Queste schermate sono riservate agli amministratori. Gli utenti con il livello **Richiesta** possono [richiedere titoli da Scopri](./scopri.md#richiedere-con-seerr), come proprio utente Seerr; la loro pagina delle richieste elenca solo le loro richieste (quelle del loro utente Seerr), e il suo pulsante **Nuova richiesta** apre Scopri.

## Configurare il servizio

1. In Seerr, copia la **chiave API** (_Settings → General → API Key_).
2. In Hubarr, apri **Impostazioni → Servizi → Seerr**, inserisci l'**URL** (per esempio `http://seerr:5055`) e la chiave.
3. **Prova** verifica la connessione; salva.

## Richieste

Nel menu, **Richieste** apre le richieste Seerr. Se è mostrato anche [BookOrbit](./bookorbit.md#richieste-di-libri), **Richieste** è un gruppo con una riga **Seerr** e una riga **BookOrbit**, e un selettore al posto di **Seerr**, sotto il titolo della pagina, passa alle richieste di libri (su mobile, sotto il titolo).

La pagina si apre sulle richieste **In attesa**, dalla più recente. Schede di stato con i loro conteggi (chip su mobile), tipo (film o serie) e ordinamento (data della richiesta o della modifica), conservati nell'indirizzo della pagina, più un campo che filtra la pagina per titolo o richiedente. Ogni riga mostra il poster, il titolo, il tipo, l'anno (e **richiesto in 4K**), il richiedente e quanto tempo fa. Una richiesta in attesa ha un unico selettore **Destinazione**, **● Server · Profilo**, che elenca i profili di ogni server Radarr o Sonarr configurato in Seerr: è precompilato con il server della richiesta o con quello predefinito (il server 4K per una richiesta 4K); una scelta diversa viene salvata prima di **Approva** (la cartella radice segue il server). **Rifiuta** si trova accanto, e **Approva tutte (N)** approva ogni richiesta in attesa mostrata, ciascuna con la sua destinazione; su mobile, si trova in un banner **N richieste da esaminare** sopra l'elenco. Su computer, le altre richieste mostrano il loro stato come badge colorato (disponibile, in corso, parzialmente disponibile…); su mobile, come un pallino e un'etichetta. Il menu **⋯** **modifica** una richiesta (profilo qualità, cartella radice, tag di Radarr o Sonarr, richiedente, stagioni), **riprova** una richiesta approvata ed **elimina** qualsiasi richiesta. Su computer, **Utenti** apre l'elenco degli account.

## Utenti

Una riga per utente in una scheda arrotondata, con il numero di utenti accanto al titolo: iniziali, nome, badge del ruolo, e-mail, numero di richieste e data di registrazione (oltre sei utenti compare un campo di ricerca); un clic sulla riga o sul nome apre la pagina dell'utente, e il cestino elimina l'account dopo conferma. **Crea utente** (locale), **Importa da Jellyfin** (vengono proposti solo gli account non ancora importati; entrambi sono nel menu **⋮** su mobile). La pagina di un utente raccoglie, come schede di righe di impostazioni, le sue impostazioni (profilo, regioni e lingue, quote: limite e giorni affiancati), la password (almeno 8 caratteri), i **permessi** (i permessi dipendenti sono in grigio come in Seerr; quelli 4K compaiono solo se esiste un server 4K), le notifiche e le richieste (una per riga con un badge di stato); **Utenti** sopra le schede riporta all'elenco, e ogni modulo ha un pulsante **Annulla** che ripristina i valori salvati. L'account proprietario non viene mai modificato da Hubarr, e un account amministratore non può essere eliminato.

## Impostazioni

Le pagine di impostazioni e di sistema di Seerr si aprono da **Impostazioni → Servizi → Seerr**, pulsante **Impostazioni**; un pulsante **Torna alle impostazioni** riporta indietro, e due file di schede (impostazioni, sistema, poi le loro pagine) passano da una pagina all'altra.

- **Generali** e **Utenti predefiniti**: nome e URL dell'applicazione, regioni e lingue, filtri, richieste parziali; modalità di accesso, quote e permessi predefiniti.
- **Jellyfin**: impostazioni in sola lettura e **scansione manuale della libreria**.
- **Servizi**: server Radarr e Sonarr (aggiungi, prova, modifica, elimina) e regole di override.
- **Task e cache**, **Log**, **Informazioni**, **Aggiornamenti** (note di rilascio pubblicate su GitHub).

Le pagine di impostazioni sono schede di righe di impostazioni (titolo a sinistra, campo o interruttore a destra), con i pulsanti di salvataggio a destra sotto le schede; server e regole sono elencati uno per riga con i badge **Predefinito** e **4K**; task, cache e log sono tabelle in una scheda arrotondata, un elemento per riga su mobile.

Le chiavi API (quella di Seerr, quella di Jellyfin e quelle dei server Radarr/Sonarr) non vengono mai mostrate: il campo visualizza `********`, e lasciarlo invariato mantiene la chiave salvata.
