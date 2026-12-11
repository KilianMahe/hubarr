# Suggerimenti di pulizia

I film e le serie che occupano spazio senza essere visti, o che tutti hanno già visto, sono facili da dimenticare. La pagina **Pulizia** (`/nettoyage`, amministratori) li elenca, ordinati per lo spazio che libererebbero, e ti permette di eliminarli, smettere di monitorarli o escluderli. **Non viene mai eliminato nulla automaticamente**: ogni azione va confermata.

La pagina è la scheda **Pulizia** della pagina **Manutenzione**, in fondo alla sezione **Libreria** del menu laterale (su mobile: **Altro › Libreria › Manutenzione**), per gli amministratori con Radarr o Sonarr. L'altra scheda è [File orfani](./file-orfani.md).

## Da dove provengono le riproduzioni

- **Tracearr**: le riproduzioni che Hubarr copia da Tracearr per gli account collegati a un utente di Tracearr (vedi [Tracearr](./tracearr.md)).
- **Plex**: lo stato "visto" e l'ultima riproduzione di ogni utente del server Plex (proprietario e utenti condivisi), letti con il token di ciascun utente.

Almeno una delle due deve essere configurata: senza riproduzioni, ogni titolo sembrerebbe non visto, quindi la pagina non mostra nulla. Emby e Tautulli non vengono usati.

## Regole

Si impostano in **Impostazioni › Automazione › Pulizia**:

- **Suggerisci ciò che non viene visto da molto tempo** (attiva per impostazione predefinita, 12 mesi): nessuna riproduzione da parte di nessuno da N mesi. Un titolo aggiunto in quel periodo non viene suggerito, né una serie con un episodio andato in onda in quel periodo (una nuova stagione non ha ancora avuto il tempo di essere vista).
- **Suggerisci ciò che tutti gli account scelti hanno visto per intero** (disattivata per impostazione predefinita): scegli degli account Hubarr collegati a Plex o Tracearr. Un film deve essere visto da ciascuno di loro; una serie viene suggerita per intero quando hanno visto ogni stagione presente su disco (speciali esclusi), altrimenti stagione per stagione. Un account conta come se avesse visto un titolo quando una qualsiasi delle sue fonti lo indica. Se a un account scelto non resta alcuna fonte, la regola non suggerisce nulla e la pagina lo segnala.

Protezioni, che tengono un titolo fuori dall'elenco:

- **Tag protetti**: tag di Radarr e Sonarr, per nome (maiuscole ignorate);
- **Richieste Seerr risparmiate**: un titolo richiesto in Seerr meno di N giorni fa (30 per impostazione predefinita, 0 per disattivare). Se Seerr non risponde, il calcolo fallisce piuttosto che suggerire un titolo appena richiesto;
- **Titoli esclusi**: i titoli che hai escluso dalla pagina; rimuovine uno dall'elenco per vederlo di nuovo. Escludere una serie copre anche le sue stagioni.

## Calcolo

Il calcolo viene eseguito in background come task pianificato **Suggerimenti di pulizia** (**Impostazioni › Automazione › Task**, disattivato per impostazione predefinita, da ogni ora fino a ogni 24 ore), oppure con **Ricalcola** nella pagina. Il risultato viene conservato fino al calcolo successivo. Se una fonte configurata (Plex, Seerr) non risponde, il calcolo fallisce e resta il risultato precedente, con un banner: una vista parziale potrebbe far sembrare non visti dei titoli già visti. Un'istanza di Radarr o Sonarr irraggiungibile viene saltata e indicata in un banner.

## La pagina

- Intestazione: quando è stato calcolato il risultato, **Ricalcola** e un pulsante verso le regole.
- Indicatori: spazio recuperabile, numero di suggerimenti, mai visti, visti da tutti (gli ultimi due filtrano l'elenco). Due filtri: **Tutti / Film / Serie** (le stagioni contano come serie; gli indicatori lo seguono) e **Tutti / Mai visti / Visti da tutti**. L'elenco mostra 50 titoli per pagina.
- Una riga per titolo (o stagione): poster, istanza, anno, ultima riproduzione e chi l'ha visto, il motivo, **Non monitorato** quando il titolo non è più monitorato, e la sua dimensione. Tocca una riga per selezionarla; il menu di una riga apre la pagina del titolo o avvia un'azione.
- Con una selezione, la barra di selezione flottante mostra la dimensione selezionata e applica **Elimina**, **Non monitorare** o **Escludi** a tutti i titoli selezionati, uno dopo l'altro.

## Azioni

Ogni azione apre una conferma che elenca i titoli interessati:

- **Elimina**: rimuove il film o la serie da Radarr o Sonarr, con i suoi file (**Elimina anche i file**, spuntato per impostazione predefinita) e, se lo spunti, le sue richieste Seerr. Una **stagione** perde sempre i suoi file, e prima smette di essere monitorata perché non tornino; la serie resta.
- **Non monitorare**: Radarr o Sonarr smettono di cercare una nuova release (per una stagione: solo quella stagione). I file restano.
- **Escludi**: il titolo non viene più suggerito (vedi **Titoli esclusi** sopra).

Ogni azione viene registrata nel [registro attività](./impostazioni.md#registro-attivita) (**Titolo eliminato (pulizia)**, **Titolo non più monitorato (pulizia)**, **Titolo escluso dalla pulizia**), con il titolo, l'istanza e, per un'eliminazione, le opzioni e la dimensione.
