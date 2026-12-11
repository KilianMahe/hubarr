# Collegare Bazarr

Hubarr pilota [Bazarr](https://www.bazarr.media): sottotitoli mancanti di film ed episodi, ricerca e download dai provider, ricerca automatica, cronologia e badge dei sottotitoli nelle librerie di Radarr e Sonarr. Queste schermate sono riservate agli amministratori.

## Configurare il servizio

1. In Bazarr, copia la **chiave API** (_Settings → General → Security_).
2. In Hubarr, apri **Impostazioni → Servizi → Bazarr**, inserisci l'**URL** (per esempio `http://bazarr:6767`) e la chiave API.
3. **Prova** verifica la connessione; salva.

## Pagine

- **Ricercati**: film ed episodi senza sottotitoli, provider attivati e gli elementi a cui mancano più sottotitoli, con **Ricerca automatica**.
- **Film** e **Serie**: l'intera libreria di Bazarr, con ricerca per titolo, filtri (completi, mancanti, non monitorati), lingua mancante e ordinamento. Un film apre la **ricerca sottotitoli**; una serie apre il suo elenco di episodi.
- **Episodi della serie**: stagione, episodio, titolo, lingue audio e stato; **Cerca** su un episodio senza sottotitoli.
- **Cronologia**: sottotitoli scaricati per film ed episodi.

**Film** e **Serie** hanno l'aspetto della libreria di Radarr: campo di ricerca, filtri come chip a pillola, lingua e ordinamento a destra, locandine con il loro badge di stato (due colonne su mobile). Episodi e cronologia sono tabelle in una scheda arrotondata su computer e una riga per elemento su mobile. La **ricerca sottotitoli** occupa tutto lo schermo su mobile, un risultato per riga.

La **ricerca sottotitoli** elenca i risultati dei provider (lingua, per non udenti, forzati, punteggio, release, autore del caricamento); **Scarica** installa quello scelto.

## Badge nelle librerie

Le locandine nelle librerie di Radarr e Sonarr portano un badge: "Mancanti n" (un film apre la ricerca sottotitoli, una serie porta ai suoi episodi in Bazarr) oppure "Sottotitoli" quando c'è tutto. Un amministratore può nascondere questi badge con **Badge dei sottotitoli nelle librerie** (**Impostazioni → Visualizzazione**).

## Sottotitoli nelle pagine di dettaglio

Le pagine di dettaglio mostrano sempre le lingue dei sottotitoli, senza uscire dalla pagina:

- **Film**: lingue presenti in verde, quelle mancanti bordate in arancione ("HI" per non udenti, "F" per forzati), e **Cerca** apre la ricerca sottotitoli.
- **Serie**: ogni episodio della stagione aperta mostra le sue lingue presenti e mancanti sotto il titolo; un episodio con una lingua mancante riceve un pulsante **sottotitoli** che apre la ricerca per quell'episodio.

La ricerca è aperta a ogni account che può leggere Bazarr; **Scarica** richiede l'accesso in scrittura a Bazarr.

Bazarr conosce una sola istanza di Radarr e una sola di Sonarr: i badge compaiono solo quando in Hubarr è attivata una sola istanza del servizio.

## Caricamento dei dati

Hubarr tiene in cache i dati di Bazarr e li aggiorna in background, così badge e pagine non rallentano mai. Subito dopo un avvio, la pagina indica che i dati sono in caricamento e si ricarica da sola; se non arrivano, **Riprova** forza il caricamento. Un sottotitolo scaricato da Hubarr compare subito; una modifica fatta in Bazarr appare entro circa un minuto.

## Risoluzione dei problemi

- **"Bazarr non risponde"**: l'URL non è raggiungibile dal container di Hubarr, oppure Bazarr è fermo.
- **Nessun badge**: Bazarr non monitora l'elemento (nessun profilo lingua), oppure sono attivate più istanze di Radarr/Sonarr.
- **Download rifiutato**: il provider ha rifiutato (quota raggiunta, risultato scaduto); cerca di nuovo.
