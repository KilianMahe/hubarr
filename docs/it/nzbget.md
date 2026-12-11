# Collegare NZBGet

Hubarr gestisce [NZBGet](https://nzbget.com) tramite la sua API JSON-RPC, con la stessa pagina di SABnzbd. Queste schermate sono riservate agli amministratori.

## Configurare il servizio

1. In NZBGet, annota il nome utente e la password di controllo (_Settings → Security_).
2. In Hubarr, apri **Impostazioni → Servizi → NZBGet**, inserisci l'**URL** (ad esempio `http://nzbget:6789`), il nome utente e la password.
3. **Prova** verifica la connessione; salva.

## Differenze rispetto a SABnzbd

La pagina è descritta nella guida di [SABnzbd](./sabnzbd). Per NZBGet:

- la velocità è indicata per ogni download; il tempo rimanente è quello dell'intera coda;
- i motivi di errore della cronologia (riparazione, estrazione, duplicato…) sono tradotti;
- le categorie proposte all'aggiunta provengono dalla configurazione di NZBGet.

## Risoluzione dei problemi

- **401**: nome utente o password errati (l'account "restricted" non può agire sulla coda).
