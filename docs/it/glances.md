# Collegare Glances

[Glances](https://github.com/nicolargo/glances) è un monitor di sistema che espone le sue misure tramite un'API REST. Hubarr le legge per mostrare le risorse di una macchina **e dei suoi container** nella pagina **Glances**, senza mai toccare Docker direttamente: è Glances a tenere il socket Docker dalla sua parte. La pagina è riservata agli amministratori e compare nel menu laterale, nella sezione **Infrastruttura** (in **Altro** su mobile), una volta configurato Glances.

## Requisiti

- **Glances 5.0 o successivo**, avviato in modalità web server (`glances -w`). Hubarr usa l'API v5 (`/api/5`); un Glances più vecchio espone solo `/api/4` e la pagina segnala allora che è richiesto Glances 5.
- Un solo Glances, quindi una sola macchina, per ora.

Un esempio Compose che vede la rete, i dischi e i container della macchina:

```yaml
services:
  glances:
    image: nicolargo/glances:latest-full
    restart: unless-stopped
    pid: host
    network_mode: host # network interfaces of the machine
    environment:
      - GLANCES_OPT=-w # web server mode (API on port 61208)
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock:ro # containers (Glances only)
      - /:/rootfs:ro # file systems of the machine
```

- Senza `network_mode: host`, Glances vede solo la rete del proprio container.
- Senza la radice montata (`/:/rootfs:ro`), vede solo i file del proprio container; i file che Docker vi monta (`/etc/hosts`, `/etc/hostname`, `/etc/resolv.conf`) sono sempre esclusi.
- Glances in un container fornisce l'ID del container come nome host: imposta un **nome della macchina** nelle impostazioni della pagina.

Per proteggere l'API, avvia Glances con `--password` (e facoltativamente `--username`, `glances` per impostazione predefinita).

## Configurazione

In **Impostazioni → Servizi esterni → Glances**:

| Campo       | Valore                                                                                  |
| ----------- | --------------------------------------------------------------------------------------- |
| URL         | Indirizzo di Glances, ad es. `http://192.168.1.10:61208`                                |
| Nome utente | Solo se l'hai cambiato con `--username` (per impostazione predefinita si usa `glances`) |
| Password    | Solo se Glances è stato avviato con `--password`                                        |

**Prova** chiama `/api/5/version`. Glances compare poi nella pagina [Monitoraggio](./monitoraggio.md) con la sua versione, e i suoi aggiornamenti vengono verificati su GitHub.

## La pagina

L'**intestazione** mostra il nome della macchina, il sistema, il kernel, l'uptime e la versione di Glances. La pagina ha quattro schede (la scheda aperta resta nell'indirizzo, così un link la apre direttamente).

### Risorse

- **CPU**: modello, utilizzo medio, core e thread, barre per thread, core più caldo e **carico** su 1, 5 e 15 minuti;
- **Memoria**: programmi, cache (restituita su richiesta), memoria libera e swap;
- **Volumi**: spazio usato di ogni file system;
- **Dischi**: velocità di lettura e scrittura di ogni disco intero (le partizioni sono escluse);
- **Temperature**: i sensori di temperatura, con le loro soglie quando sono plausibili;
- **Schede grafiche**: carico, memoria e temperatura, quando Glances ne riporta;
- **Rete**: una scheda per interfaccia reale (le interfacce virtuali di Docker sono escluse), velocità attuali e l'ultima ora; **Nascondi** rimuove un'interfaccia inutilizzata, che si può mostrare di nuovo dalle impostazioni;
- **Cronologia**: CPU, memoria (programmi, swap e tutti i container), temperatura della CPU o rete su 24 ore, 7 giorni o 30 giorni. Glances conserva solo poche ore: Hubarr rileva una misura a ogni controllo del monitoraggio (ogni minuto per impostazione predefinita), la conserva 48 ore, poi ne fa la media per ora e la conserva 30 giorni.

### Container

Nome e immagine, stato, CPU (100 % = un core), memoria, velocità di rete e di disco, uptime. L'elenco si filtra per nome o immagine e si ordina per qualsiasi colonna (un menu di ordinamento su mobile), dai più esigenti.

### Processi

Contatori di Glances (processi, in esecuzione, dormienti, thread), poi i processi con il loro PID, nome e riga di comando, utente, stato, CPU, memoria (residente, con la sua quota del totale al passaggio del mouse), thread e velocità di disco. La ricerca (nome, comando, utente o PID) e l'ordinamento si applicano all'intero elenco; vengono mostrati i primi 100.

### Avvisi

Le soglie che Glances sorveglia (CPU, carico, memoria, swap, volumi, sensori…), con le sue soglie:

- **In corso**: le misure ancora sopra la loro soglia, con il loro livello, valore e da quando;
- **Cronologia**: gli ultimi cambi di livello che Glances conserva (fino a 200, persi quando Glances si riavvia), dal più recente, con i processi più esigenti al momento di un avviso di CPU.

La pagina legge Glances ogni 10 secondi mentre è aperta (alla frequenza di aggiornamento **Sistema** delle impostazioni di visualizzazione), un plugin alla volta; il sistema e il numero di core vengono riletti solo ogni 10 minuti, e i processi e gli avvisi solo mentre la loro scheda è aperta.

## Home page

Senza [TrueNAS](./truenas.md), il widget **Carico del server** della [home page](./dashboard.md) prende la CPU e la rete della pagina Glances; senza nemmeno Glances, quelle della pagina [Host](./host.md).
