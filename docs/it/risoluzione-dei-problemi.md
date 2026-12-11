# Risoluzione dei problemi e FAQ

## Leggere i log

### Pagina Log {#logs-page}

Gli amministratori trovano le ultime 1.000 voci di log nella sezione **Log** delle [Impostazioni](./impostazioni.md#log) (`/admin/settings/system/logs`; il vecchio indirizzo `/admin/logs` porta lì), senza aprire un terminale:

- filtra per livello minimo, per servizio e per testo (messaggio e dettagli);
- clicca su una voce per vederne i dettagli, e **Copia** in JSON per allegarla a una segnalazione di bug;
- **Scarica** salva le voci filtrate come file `.jsonl` (una voce JSON per riga);
- l'elenco si aggiorna ogni 5 secondi finché **Aggiornamento automatico** è attivo.

Quando una chiamata a un servizio fallisce, la voce indica il servizio e l'istanza, il metodo e il percorso chiamati, lo stato HTTP o il codice di errore di rete (`ECONNREFUSED`, `ENOTFOUND`, timeout…), la durata, e se Hubarr considera ora il servizio irraggiungibile (`circuit: open`: le chiamate vengono saltate per 10 secondi).

I segreti vengono mascherati prima di qualsiasi registrazione, nella pagina come nell'output del container: chiavi API, token, password, intestazioni `Authorization`, cookie, credenziali negli URL e parametri URL sensibili (`apikey=`, `token=`…) vengono sostituiti da `[redacted]`.

Le voci sono conservate in memoria: ripartono da zero a ogni riavvio. Per impostazione predefinita, la pagina mantiene lo stesso livello della console (`HUBARR_LOG_LEVEL`, `warn`). Per conservare più dettagli nella pagina senza rendere la console più verbosa, imposta `HUBARR_LOG_BUFFER_LEVEL=info`.

### Output del container

```sh
docker logs -f hubarr
```

Per più dettagli, imposta `HUBARR_LOG_LEVEL` su `info` o `debug` e riavvia il container. A livello `debug`, Hubarr registra anche la cache e i contatori in tempo reale.

## Ho dimenticato la password

Non esiste un ripristino via e-mail. Dalla macchina che ospita Hubarr:

```sh
docker exec -it hubarr hubarr user:reset-password admin@example.com
```

Il comando chiede due volte la nuova password, poi chiude tutte le sessioni dell'account.

## "Troppi tentativi" all'accesso

Dopo 5 errori in 15 minuti, l'accesso è bloccato per quell'account e quell'indirizzo IP fino alla fine della finestra; dopo 10 tentativi sullo stesso account, da qualsiasi indirizzo, ogni nuovo tentativo attende un ritardo che raddoppia (1 s, 2 s, 4 s… fino a 1 minuto), tranne dagli indirizzi da cui l'account ha effettuato l'accesso negli ultimi 30 giorni; il ritardo si azzera con un accesso riuscito o dopo 15 minuti senza tentativi. Una sessione attiva o `hubarr user:reset-password` restano disponibili. Dietro un reverse proxy, verifica che `HUBARR_TRUST_PROXY` copra il proxy: altrimenti ogni visitatore sembra provenire dallo stesso indirizzo, quello del proxy.

## Un servizio risulta irraggiungibile

1. Apri **Impostazioni → Servizi** e clicca su **Prova**: il messaggio indica la causa (servizio irraggiungibile, credenziali rifiutate, 403, 404, errore del servizio, host rifiutato da SABnzbd…).
2. L'URL deve essere raggiungibile **dal container di Hubarr**, non dal tuo browser. Se i servizi girano sulla stessa rete Docker, usa il nome del container (`http://radarr:7878`); altrimenti, l'indirizzo IP della macchina. `localhost` è il container di Hubarr stesso.
3. Dopo un'interruzione, Hubarr attende 10 secondi prima di interrogare di nuovo un servizio: usa **Riprova** nel banner per riprovare subito.
4. Gli indirizzi link-local (`169.254.x.x`) e gli schemi diversi da `http`/`https` vengono rifiutati per sicurezza.

## Il container non si avvia

| Messaggio                                                               | Causa e soluzione                                                                                                                              |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `variables d'environnement invalides` (variabili d'ambiente non valide) | Una variabile ha un valore errato: il messaggio la nomina                                                                                      |
| `EACCES` su `/data`                                                     | Il container gira con `user:` e non può scrivere nella cartella: rimuovi `user:` e imposta `PUID`/`PGID`, oppure `chown -R <uid>:<gid> ./data` |
| Database più recente dell'applicazione                                  | Sei tornato a una versione precedente: reinstalla quella recente, oppure ripristina `hubarr.db.bak`                                            |

## Backup e ripristino

L'intero stato di Hubarr si trova in `/data` (il volume `hubarr_data` per impostazione predefinita): `hubarr.db` (database), `hubarr.db.bak` (copia creata prima di ogni aggiornamento dello schema) e `avatars/`.

```sh
docker compose stop
# Back up the volume to hubarr-data.tar.gz (current folder)
docker run --rm -v hubarr_hubarr_data:/data -v "$PWD":/backup alpine \
  tar czf /backup/hubarr-data.tar.gz -C /data .
# Restore
docker run --rm -v hubarr_hubarr_data:/data -v "$PWD":/backup alpine \
  sh -c 'rm -rf /data/* && tar xzf /backup/hubarr-data.tar.gz -C /data'
docker compose start
```

Compose antepone al volume il nome del progetto (`docker volume ls` lo conferma); con una cartella dell'host (`./data:/data`), basta copiare quella cartella mentre il container è fermo.

L'**esportazione** in **Impostazioni → Backup** produce un file JSON con la configurazione dei servizi e le preferenze, da importare in un'altra installazione.

## L'app non si installa sul mio telefono

L'installazione di una PWA richiede HTTPS. Vedi [App mobile](./app-mobile.md).

## Il feed iCal non si sincronizza nella mia app di calendario

Il feed `/calendrier.ics` richiede una sessione di Hubarr: funziona in un browser in cui hai effettuato l'accesso, ma non ancora nelle app di calendario che non inviano il cookie di sessione.
