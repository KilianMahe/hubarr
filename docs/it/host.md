# Host

La pagina **Host** mostra le risorse della macchina su cui gira Hubarr, lette direttamente dal container di Hubarr: niente da configurare, nessun servizio aggiuntivo, nessun accesso a Docker. È riservata agli amministratori e compare nel menu laterale, nella sezione **Infrastruttura** (in **Altro** su mobile).

## La pagina

- **Intestazione**: nome host, versione del kernel e uptime della macchina;
- **CPU**: modello, anello dell'utilizzo medio, core e thread, utilizzo più alto, core più caldo quando la macchina espone le temperature per core, **carico** su 1, 5 e 15 minuti, e un grafico a barre dell'utilizzo di ogni thread;
- **Memoria**: memoria totale, suddivisa tra programmi, cache e buffer (restituiti su richiesta) e memoria libera, poi lo swap usato;
- **Hubarr**: CPU del suo container (100 % = un core), memoria del suo container rispetto al suo limite, memoria del processo e del suo heap JavaScript, ritardo dell'event loop (media e 99° percentile), dimensione del database SQLite e uptime;
- **Volumi**: ogni file system montato nel container (prima `/data`, poi le tue cartelle multimediali), ciascuno contato una sola volta anche se montato più volte, con lo spazio usato, in arancione 10 punti sotto la soglia di avviso e in rosso oltre;
- **Temperature**: i sensori che la macchina espone (processore, unità NVMe, chipset…), colorati in base alle loro soglie o, in loro assenza, in base all'avviso di temperatura;
- **Rete**: una scheda per interfaccia, con il suo indirizzo, lo stato del collegamento, le velocità attuali in entrata e in uscita e l'ultima ora. Un amministratore nasconde un'interfaccia inutilizzata con il pulsante **Nascondi** e la mostra di nuovo dalle impostazioni della pagina;
- **Cronologia**: CPU (macchina e Hubarr), memoria (programmi, swap e container di Hubarr), temperatura della CPU o rete su 24 ore, 7 giorni o 30 giorni. Una misura viene presa a ogni controllo del [monitoraggio](./monitoraggio.md) (ogni minuto per impostazione predefinita), conservata 48 ore, poi mediata per ora e conservata 30 giorni.

## Cosa vede il container

Hubarr legge `/proc`, `/sys` e il suo cgroup, che ogni container può leggere. Alcuni valori dipendono da come viene avviato il container:

- **Rete**: con la rete bridge predefinita, Hubarr vede solo la **propria** interfaccia, e la pagina lo indica. Per seguire la rete della macchina, avvia il container con `network_mode: host` (Compose) o `--network host`; le interfacce virtuali di Docker (`veth…`, `br-…`, `docker0`) vengono allora escluse.
- **Volumi**: sono elencate solo le cartelle montate nel container. Monta le tue cartelle multimediali (basta in sola lettura) per seguirne lo spazio.
- **Temperature**: provengono da `/sys/class/hwmon` (o `/sys/class/thermal`); una macchina virtuale o alcuni NAS non ne mostrano, e la sezione viene allora nascosta.
- **CPU, memoria, carico e uptime** sono sempre quelli della macchina.

```yaml
services:
  hubarr:
    image: ghcr.io/kilianmahe/hubarr:latest
    network_mode: host # network of the machine on the Host page
    volumes:
      - hubarr_data:/data
      - /mnt/media:/media:ro # space of the media volume on the Host page
```

## Notifiche

Con le [notifiche](./notifiche.md) configurate, un **Avviso host** viene inviato agli amministratori:

- quando la CPU, la memoria o la temperatura della CPU resta oltre la sua soglia per il tempo scelto;
- quando un volume supera la sua soglia di riempimento (al massimo una volta ogni 6 ore per volume).

Il pulsante di regolazione della pagina imposta le soglie di CPU e memoria (90 % per impostazione predefinita), la temperatura della CPU (85 °C), il tempo (10 minuti), la soglia di riempimento di un volume (90 %) e le interfacce di rete mostrate (quelle nascoste escono anche dal totale di rete della cronologia).

## Home page

Senza [TrueNAS](./truenas.md) né [Glances](./glances.md), il widget **Carico del server** della [home page](./dashboard.md) riprende il processore e la rete della pagina Host.
