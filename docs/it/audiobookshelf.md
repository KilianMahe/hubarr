# Collegare Audiobookshelf

[Audiobookshelf](https://www.audiobookshelf.org/) è un server self-hosted di audiolibri e podcast. Hubarr mostra i tuoi ultimi audiolibri e i tuoi ascolti in corso nella [home](./dashboard.md), le tue statistiche di ascolto nella pagina [Attività](./attivita.md), e ne segue lo stato e gli aggiornamenti nella pagina [Monitoraggio](./monitoraggio.md). Hubarr **legge** soltanto Audiobookshelf: non modifica mai i tuoi libri, il tuo avanzamento di ascolto né le tue impostazioni. Sono usate solo le librerie di **audiolibri**; quelle di podcast sono ignorate. È supportato Audiobookshelf **2.26 e successivi** (le chiavi API sono arrivate in quella versione).

## Configurare il servizio

1. In Audiobookshelf, accedi come amministratore e apri **Settings → Users** per creare un **utente normale** per Hubarr, senza i permessi **Can Update**, **Can Delete** e **Can Upload**. Puoi limitarlo ad alcune librerie: Hubarr vedrà solo quelle.
2. Apri **Settings → API Keys**, aggiungi una chiave per quell'utente e verifica che sia **attiva**. Copia la chiave: Audiobookshelf la mostra una sola volta.
3. In Hubarr, apri **Impostazioni → Servizi → Audiobookshelf** e inserisci l'**URL** con cui Hubarr lo raggiunge (per esempio `http://audiobookshelf:80` quando i due container condividono una rete Docker, oppure `http://host:13378`) e la chiave API.
4. **Prova** verifica la chiave; salva.

La prova avvisa, senza rifiutare la chiave, quando concede più di quanto serva a Hubarr:

- **permessi di modifica**: l'utente della chiave può modificare, eliminare o caricare libri; Hubarr non lo fa mai, basta un utente normale senza questi permessi;
- **chiave di amministratore**: la chiave appartiene a un amministratore di Audiobookshelf, che ha tutti i diritti sul server.

L'accesso si concede in **Impostazioni → Utenti** come per gli altri servizi.

## Pagine dei libri

Audiobookshelf ha la sua riga nel gruppo **Libri** del menu, accanto a Chaptarr, BookOrbit e Audible, e nel selettore dell'intestazione della pagina (su mobile, sotto il titolo). Le sue pagine hanno quattro schede:

- **Libri**: gli audiolibri delle tue librerie, in griglia, muro, elenco esteso o tabella (vista predefinita nel profilo, **Preferenze di visualizzazione**). Ricerca per titolo, autore, narratore o serie; filtro per stato di ascolto (**Non iniziati**, **In corso**, **Finiti**) e per libreria; ordinamento per data di aggiunta, titolo, autore, durata o ultimo ascolto. Ricerca e filtri restano nell'indirizzo.
- **Ascolto**: gli audiolibri che stai ascoltando (l'ultimo ascoltato per primo, con l'avanzamento), poi il volume successivo delle serie iniziate.
- **Autori** e **Serie**: ricerca, ordinamento per nome, numero di libri o data di aggiunta, e le stesse viste.

La **scheda di un libro** mostra copertina, autori, serie, anno, durata e narratori, poi il riassunto, il tuo ascolto, i capitoli e i dettagli (libreria, formati, file, dimensione, editore, lingua, ISBN, ASIN, generi, tag). La **scheda di una serie** elenca i suoi libri in ordine, quella di un **autore** i suoi audiolibri.

Hubarr non modifica nulla in Audiobookshelf; sono mostrati solo audiolibri (niente podcast né soli ebook), copertine e ritratti sono serviti da Hubarr e nessun percorso di file del server è mostrato.

## Home

Due widget, nel gruppo **Libri** di **Aggiungi un widget** (non fanno parte del layout predefinito):

- **Audiolibri aggiunti di recente**: gli ultimi 20 audiolibri aggiunti alle tue librerie, dal più recente, in una riga di copertine con l'autore;
- **In ascolto**: gli audiolibri che stai ascoltando, l'ultimo ascoltato per primo, con una barra di avanzamento sotto ogni copertina.

Il widget **Indicatori** riceve anche un riquadro **Audiolibri**: il numero di libri delle tue librerie di audiolibri e il numero di librerie.

Alcuni dettagli:

- i widget e il riquadro seguono l'utente Audiobookshelf proprietario della chiave API: le sue librerie e il suo avanzamento di ascolto;
- le librerie di podcast sono ignorate; un libro senza file audio (solo ebook) o i cui file mancano dal disco è escluso dai widget;
- le copertine sono servite da Hubarr, mai direttamente da Audiobookshelf; un libro senza copertina mostra un'icona di cuffie;
- una copertina apre la scheda del libro in Hubarr (vedi [Pagine dei libri](#pagine-dei-libri));
- Audiobookshelf viene letto al massimo una volta al minuto; **In ascolto** viene aggiornato ogni minuto finché la pagina è aperta;
- un widget senza nulla da mostrare (nessun libro, niente in corso) si nasconde.

## Statistiche di ascolto

La scheda **Il mio Audiobookshelf** della pagina [Attività](./attivita.md) (`/activite/mon-audiobookshelf`) mostra le tue statistiche di ascolto, lette da Audiobookshelf con **la tua chiave API personale**. La chiave inserita in **Impostazioni → Servizi → Audiobookshelf** resta quella dei widget e delle pagine: qui non viene usata.

Per aggiungere la tua chiave, chiedi a un amministratore di Audiobookshelf di creare una chiave API per **il tuo** utente Audiobookshelf in **Settings → API Keys** (basta un utente senza **Can Update**, **Can Delete** e **Can Upload**), poi incollala nella scheda **Audiobookshelf** del tuo **profilo** e fai clic su **Salva**. Hubarr la verifica prima con Audiobookshelf: una chiave che Audiobookshelf rifiuta non viene salvata. La scheda del profilo mostra poi l'utente Audiobookshelf della chiave; la chiave stessa non viene mai più mostrata. **Rimuovi la chiave** la elimina, e la scheda **Il mio Audiobookshelf** e il widget scompaiono.

La scheda mostra prima la situazione attuale:

- sei riquadri: il tempo di ascolto di oggi e degli ultimi 7 giorni (con la variazione rispetto ai 7 giorni precedenti), la serie attuale di giorni di ascolto (con la più lunga degli ultimi 12 mesi), il numero di giorni di ascolto negli ultimi 12 mesi, i libri finiti (con i libri in corso) e l'avanzamento medio dei libri iniziati;
- il tempo di ascolto al giorno degli ultimi 30 giorni;
- **In corso**: i cinque libri ascoltati più di recente, poi tutti, con l'avanzamento e l'ultima volta che li hai ascoltati.

Poi, in **Nel periodo**, un selettore sceglie gli **ultimi 12 mesi** (predefinito) o uno degli anni in cui hai ascoltato su Audiobookshelf, e i blocchi seguenti lo seguono:

- quattro riquadri di bilancio: il tempo di ascolto (con la variazione rispetto al periodo precedente, della stessa durata), i libri finiti nel periodo, i giorni di ascolto sui giorni del periodo e la serie più lunga di giorni di ascolto (con il giorno in cui è terminata);
- un calendario del periodo, una casella al giorno, tanto più scura quanto più si è ascoltato quel giorno; passando su un giorno se ne vedono il tempo di ascolto e il numero di sessioni;
- **Ritmo di ascolto**: una riga per giorno della settimana e una casella per ora, tanto più scura quanto più ascolti in quel momento, con il momento di maggior ascolto;
- **Durata delle sessioni**: la tua sessione tipica (metà del tuo tempo di ascolto è passato in sessioni di questa durata o più brevi), le sessioni per durata (meno di 15 min, da 15 a 30 min, da 30 min a 1 h, 1 h o più) e la sessione tipica di ogni settimana;
- **Generi e autori**: i sei generi che ascolti di più (ogni libro conta nel suo primo genere), la loro parte del tuo tempo di ascolto e i loro autori principali.

In fondo, **Libri finiti** elenca i libri che hai finito, raggruppati per il mese in cui li hai finiti, 20 alla volta (**Mostra altro** per i successivi), con la loro durata e il tempo passato ad ascoltarli.

Le copertine sono servite da Hubarr con la tua chiave. Con l'accesso **Lettura** ad Audiobookshelf, un libro apre la sua pagina in Hubarr.

Un widget **Statistiche di ascolto**, nel gruppo **Libri** di **Aggiungi un widget**, mostra la serie attuale, il tempo di ascolto degli ultimi 7 giorni e l'ascolto al giorno su 30 giorni (solo il grafico in un widget di una riga); il suo link apre la scheda.

Alcuni dettagli:

- la scheda **Audiobookshelf** del profilo è proposta agli account con almeno il livello di accesso [**Personale**](./utenti.md#livelli-di-accesso) su Audiobookshelf; la scheda **Il mio Audiobookshelf** e il widget compaiono solo una volta salvata una chiave personale. **Personale** non dà nient'altro: le pagine **Libri** di Audiobookshelf richiedono l'accesso in **Lettura**. Se è l'unica scheda, la pagina **Attività** mostra solo quella;
- Audiobookshelf conserva le tue sessioni di ascolto ma non ha statistiche proprie: Hubarr le calcola da quelle sessioni, solo per gli audiolibri (gli episodi di podcast sono esclusi), con i giorni nel fuso orario di Hubarr (`TZ`);
- a differenza di BookOrbit, Audiobookshelf non ha un obiettivo di lettura e non registra nel tempo dove si è fermato un libro: la scheda non ha obiettivo né **Dove si fermano i tuoi libri**;
- la serie attuale parte da oggi, o da ieri finché oggi non si è ancora ascoltato nulla;
- Audiobookshelf viene letto al massimo una volta al minuto;
- senza alcun ascolto negli ultimi 12 mesi, la scheda lo dice invece di mostrare grafici vuoti.

## Monitoraggio

Audiobookshelf compare nella pagina [Monitoraggio](./monitoraggio.md): il suo stato (il controllo convalida la chiave API), la sua versione e gli aggiornamenti pubblicati su GitHub.
