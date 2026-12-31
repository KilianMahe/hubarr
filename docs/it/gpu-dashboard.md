# Collegare gpu-dashboard

[gpu-dashboard](https://github.com/KilianMahe/gpu-dashboard) legge le schede grafiche di un server Linux (NVIDIA, AMD e Intel) ed espone le loro misure tramite un'API REST. Hubarr le mostra nella pagina **Scheda grafica** e in un widget della home page, ad esempio per vedere se una transcodifica usa davvero la scheda. La pagina è riservata agli amministratori e compare nel menu laterale, nella sezione **Infrastruttura** (in **Altro** su mobile), una volta configurato gpu-dashboard.

## Requisiti

gpu-dashboard gira sul server che contiene la scheda, e Hubarr deve poterlo raggiungere. Con una scheda NVIDIA:

```yaml
services:
  gpu-dashboard:
    image: ghcr.io/kilianmahe/gpu-dashboard:latest
    restart: unless-stopped
    init: true
    ports:
      - '7090:7090' # aperta alla rete, perché Hubarr possa raggiungerla
    environment:
      NVIDIA_DRIVER_CAPABILITIES: utility
      GPU_DASHBOARD_PASSWORD: ${GPU_DASHBOARD_PASSWORD} # almeno 12 caratteri
      GPU_DASHBOARD_API_KEY: ${GPU_DASHBOARD_API_KEY} # almeno 24 caratteri
    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: all
              capabilities: [gpu]
```

L'esempio del progetto apre la porta solo sul server stesso (`127.0.0.1:7090`): aprila come sopra se Hubarr gira altrove o in un altro container. Per le schede AMD e Intel (sperimentale) e tutte le opzioni, vedi la [documentazione di gpu-dashboard](https://github.com/KilianMahe/gpu-dashboard#readme).

## Configurazione

In **Impostazioni → Servizi esterni → gpu-dashboard**:

| Campo      | Valore                                                        |
| ---------- | ------------------------------------------------------------- |
| URL        | Indirizzo di gpu-dashboard, ad es. `http://192.168.1.10:7090` |
| Chiave API | Il valore di `GPU_DASHBOARD_API_KEY`                          |

**Prova** chiama `/api/v1/version` con la chiave. gpu-dashboard compare poi nella pagina [Monitoraggio](./monitoraggio.md) con la sua versione, e i suoi aggiornamenti vengono verificati su GitHub.

## La pagina

Per ogni scheda, con il nome e il driver:

- **Utilizzo**: carico della scheda, codifica e decodifica video (un solo motore video su Intel);
- **Memoria video**: usata, libera e totale;
- **Stato**: temperatura (arancione 10 °C sotto la soglia di avviso, rossa oltre), ventola, consumo e frequenze.

Una misura che la scheda non fornisce non viene mostrata, invece di apparire come zero: molte schede consumer non indicano il consumo, ad esempio.

**Cronologia** traccia l'utilizzo, il video, la memoria, la temperatura o il consumo su 24 ore, 7 giorni o 30 giorni, per la scheda scelta nell'elenco se sono più di una. Hubarr prende una misura a ogni controllo del monitoraggio (ogni minuto per impostazione predefinita), la conserva 48 ore, poi ne fa la media oraria e la conserva 30 giorni.

La pagina legge gpu-dashboard ogni 10 secondi mentre è aperta (alla frequenza di aggiornamento **Sistema** delle impostazioni di visualizzazione). Quando le misure non sono leggibili, ne indica il motivo: irraggiungibile, chiave rifiutata o misure ferme da più di 3 minuti.

## Notifiche

Con le [notifiche](./notifiche.md) configurate, un **Avviso scheda grafica** viene inviato agli amministratori quando una scheda resta oltre la sua soglia di temperatura per il tempo scelto. Il pulsante di regolazione della pagina imposta la soglia (85 °C per impostazione predefinita) e il tempo (10 minuti).

## Home page

Il widget **Scheda grafica** della [home page](./dashboard.md) mostra le stesse misure, solo agli amministratori.
