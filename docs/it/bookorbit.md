# Collegare BookOrbit

[BookOrbit](https://github.com/bookorbit/bookorbit) è un server di lettura self-hosted per ebook e audiolibri. Hubarr lo legge per sfogliare le tue librerie nelle sue pagine di **Libri**, per mostrare i tuoi ultimi libri e le letture in corso nella [home](./dashboard.md), e ne segue lo stato e gli aggiornamenti nella pagina [Monitoraggio](./monitoraggio.md). La sua pagina in **Richieste** elenca le richieste di libri dei tuoi utenti BookOrbit e ti permette di approvarle o rifiutarle: è l'unica modifica che Hubarr apporta a BookOrbit. È supportato BookOrbit **3.13 e successivi**. Con la propria chiave API personale, ogni account vede le sue statistiche di lettura, i suoi libri in corso e la sua cronologia nella scheda **Il mio BookOrbit** della pagina [Attività](./attivita.md#una-pagina-dati-uniti).

## Configurare il servizio

1. In BookOrbit, crea una **chiave API** (inizia con `bok_`). Basta una chiave **di sola lettura**, che può essere limitata ad alcune librerie: Hubarr vede allora solo quelle. Per le [richieste di libri](#richieste-di-libri), dai alla chiave il permesso **Manage book requests**; per approvare e rifiutare le richieste da Hubarr, la chiave deve anche essere **in lettura e scrittura**.
2. In Hubarr, apri **Impostazioni → Servizi → BookOrbit** e inserisci l'**URL** con cui Hubarr lo raggiunge (per esempio `http://bookorbit:3000` quando entrambi i container condividono una rete Docker) e la chiave API.
3. **Prova** verifica la chiave; salva.

La prova avvisa, senza rifiutare la chiave, quando concede più diritti del necessario:

- **accesso in scrittura**: la chiave può modificare i tuoi progressi di lettura e i tuoi libri, ma non gestire le richieste di libri, l'unica scrittura di Hubarr; basta una chiave di sola lettura;
- **chiave di amministratore**: la chiave apre l'amministrazione di BookOrbit.

L'accesso si concede in **Impostazioni → Utenti** come per gli altri servizi: **Lettura** mostra le pagine, i widget e il riquadro BookOrbit, oltre alle richieste di libri; **Scrittura** permette in più di approvare e rifiutare le richieste.

## Home

Due widget, nel gruppo **Libri** di **Aggiungi un widget** (non fanno parte del layout predefinito):

- **Libri recenti**: gli ultimi 20 libri aggiunti a BookOrbit, dal più recente, in una fila di copertine con l'autore e il formato (ebook o audiolibro);
- **In lettura**: gli ebook che stai leggendo e gli audiolibri che stai ascoltando, l'ultimo letto per primo, con una barra di avanzamento sotto ogni copertina.

Il widget **Indicatori** riceve anche un riquadro **Libri**: il numero di libri delle tue librerie, diviso tra ebook e audiolibri. Un libro conta come audiolibro quando il suo file principale è un file audio (M4B, MP3, M4A, Opus, Ogg, FLAC).

Alcuni dettagli:

- i widget e il riquadro seguono l'utente BookOrbit proprietario della chiave API: le sue librerie e le sue letture;
- un libro i cui file sono spariti dal disco viene escluso;
- le copertine sono servite da Hubarr, mai direttamente da BookOrbit; un libro senza copertina mostra un'icona di libro o di cuffie;
- una copertina apre la pagina BookOrbit del libro;
- BookOrbit viene letto al massimo una volta al minuto; **In lettura** si aggiorna ogni minuto finché la pagina è aperta;
- un widget senza nulla da mostrare (nessun libro, nessuna lettura in corso) si nasconde.

## Pagine BookOrbit

Nel menu, **Libri** funziona come le istanze di Radarr: se è mostrato anche [Chaptarr](./chaptarr.md), è un gruppo con una riga **Chaptarr** e una riga **BookOrbit**; con uno solo dei due, **Libri** lo apre direttamente. Nelle pagine BookOrbit (`/livres/bookorbit`), un selettore accanto a **Libri** nell'intestazione passa a Chaptarr; su mobile, il titolo è **Libri** e il selettore sta sotto.

BookOrbit ha cinque schede (su mobile, nella fila di schede sotto il titolo):

- **Libri** (`/livres/bookorbit`): le tue librerie BookOrbit, 48 libri per pagina, con un campo di ricerca (titolo o autore; in alto sullo schermo su mobile), lo **stato di lettura** (**Tutti**, **Non letti**, **In corso**, **Da leggere**, **Finiti**), il **tipo di media** (**Tutti**, **Libri** per gli ebook, **Audiolibri**), la **biblioteca** quando BookOrbit ne ha più di una, e l'**ordinamento** (**Aggiunti di recente**, **Titolo**, **Autore**, **Ultima lettura**). Quattro viste: **Griglia**, **Muro** (copertine più piccole, senza didascalia), **Esteso** (una riga per libro con autori, anno, serie e numero, tipo di media, stato di lettura e avanzamento) o **Tabella**; la scheda si apre sulla vista scelta nel tuo **profilo** (**Profilo → Preferenze di visualizzazione**; per impostazione predefinita la griglia, anche su mobile), e una vista scelta nella pagina vale solo per la visita in corso;
- **Lettura** (`/livres/bookorbit/lecture`): tre scaffali, **In lettura** (con l'avanzamento sotto ogni copertina), **Prossimo della serie** e **Da leggere**;
- **Autori** (`/livres/bookorbit/auteurs`): tutti gli autori, con il ritratto quando BookOrbit ne ha uno (altrimenti la copertina di uno dei loro libri) e il numero di libri;
- **Serie** (`/livres/bookorbit/series`): tutte le serie, con gli autori, il numero di libri e quanti ne hai letti. Il **tipo di media** (**Tutti**, **Libri**, **Audiolibri**) tiene le serie che contengono almeno un libro di quel tipo, e conta allora solo quei libri: una serie che mescola libri e audiolibri compare in entrambi;
- **Scopri** (`/livres/bookorbit/decouvrir`): libri che non hai ancora, suggeriti in base alle tue letture (vedi [Scopri](#scopri)).

**Autori** e **Serie** hanno un campo di ricerca e tre ordinamenti: **Nome**, **Più libri**, **Aggiunti di recente**. I criteri di ogni scheda restano nell'indirizzo: un elenco filtrato si può salvare nei preferiti o condividere. Le due schede offrono le stesse viste della scheda **Libri** (**Griglia**, **Muro**, **Esteso**, **Tabella**) e si aprono sulla vista scelta per BookOrbit nel tuo **profilo**.

Un libro apre la sua pagina (`/livres/bookorbit/<id>`): copertina, autori, serie e numero del volume, anno, durata (audiolibri) o pagine, narratori, poi la descrizione, una scheda **Lettura** (avanzamento, date di inizio e di fine) e una scheda **Informazioni** (biblioteca, formati, file, dimensione, editore, lingua, ISBN, generi, tag, data di aggiunta). La serie apre la sua pagina (`/livres/bookorbit/series/<id>`) con i libri nell'ordine della serie e quanti ne hai letti; una serie che unisce libri e audiolibri li mostra in due schede, **Libri** e **Audiolibri**, ciascuna nell'ordine della serie e con quanti ne hai letti; un autore apre la sua (`/livres/bookorbit/auteurs/<id>`) con il ritratto, la presentazione e i libri (fino a 100 libri per pagina).

Richieste a parte, Hubarr legge soltanto BookOrbit: leggere, cambiare l'avanzamento o uno stato resta in BookOrbit. I percorsi dei file sul server BookOrbit non vengono mai mostrati.

### Scopri

La scheda **Scopri** mostra i suggerimenti della funzione Discover di BookOrbit: libri che mancano nella tua libreria, trovati su Audible e, se l'amministratore di BookOrbit l'ha attivato, su Goodreads. **Per te** parte dai libri che hai valutato, finito o che possiedi; **Uscite** elenca gli audiolibri in arrivo e recenti dei tuoi autori (solo Audible). Una riga apre la descrizione, i motivi e un link al libro su ogni sito.

BookOrbit interroga i siti solo quando fai clic su **Cerca** o **Altri suggerimenti**; prima, la scheda mostra i suggerimenti già salvati. Anche la pagina di un libro BookOrbit ha una scheda **Libri simili**. La scheda offre le stesse viste di **Libri**, una ricerca, filtri (tipo, data di uscita, voto minimo) e un ordinamento; si applicano ai suggerimenti già caricati.

Requisiti: **BookOrbit 3.14 o successivo**, con Discover attivo e senza filtri sui contenuti per il tuo account; **la tua chiave API personale** nel profilo, con il permesso **Discover** (basta una chiave di sola lettura); e l'avviso di BookOrbit accettato una volta nella sua pagina Discover, perché BookOrbit invia titoli e autori dei tuoi libri ai siti interrogati. Se manca qualcosa, la scheda lo indica.

## Richieste di libri

Nel menu, **Richieste** funziona come **Libri**: se è mostrato anche [Seerr](./seerr.md), è un gruppo con una riga **Seerr** e una riga **BookOrbit**; con uno solo dei due, **Richieste** lo apre direttamente. La pagina delle richieste BookOrbit (`/demandes/bookorbit`) ha il titolo **Richieste**, con BookOrbit e il numero di richieste da gestire sotto il titolo, come le richieste Seerr; quando sono mostrati entrambi, un selettore vi passa da Seerr a BookOrbit e viceversa (su mobile, sotto il titolo).

Le richieste sono attive appena BookOrbit è configurato. Per nasconderle, deseleziona **Richieste di libri** in **Impostazioni → Servizi → BookOrbit** e salva: BookOrbit esce dal menu e dal selettore **Richieste**, la sua pagina delle richieste non si apre più, e le sue richieste non vengono più controllate né notificate. Le altre pagine e i widget di BookOrbit restano disponibili.

La pagina mostra la coda di approvazione di BookOrbit in quattro sezioni, ognuna con il suo numero di richieste: **Da gestire** (richieste in attesa, la più vecchia per prima, richieste approvate non ancora cercate e richieste non riuscite o da verificare in BookOrbit), **In corso** (ricerca, download con il suo avanzamento, importazione), **Disponibili** e **Chiuse** (rifiutate o annullate); le ultime tre mostrano la più recente per prima. Un campo di ricerca (titolo o autore; in alto sullo schermo su mobile) e il **tipo di media** (**Tutti**, **Libri**, **Audiolibri**) restringono l'elenco, 20 richieste per pagina.

Ogni richiesta mostra il titolo, gli autori, la serie, l'anno, il formato, chi l'ha fatta e quando, e la nota del richiedente. Una richiesta arrivata nella tua libreria apre la pagina del libro.

Per una richiesta in attesa, un account con accesso in **Scrittura** a BookOrbit dispone di:

- un selettore **Libreria**, impostato sulla libreria scelta dal richiedente (o sulla tua unica libreria); se lasciato vuoto, BookOrbit usa la sua destinazione predefinita, e chiede di scegliere una libreria se non ne ha una;
- **Approva**: BookOrbit cerca allora il libro e lo scarica in quella libreria;
- **Rifiuta**: una finestra di conferma accetta una nota facoltativa, mostrata al richiedente in BookOrbit.

Ogni decisione viene registrata nel [registro attività](./impostazioni.md#registro-attivita). Le richieste si creano solo in BookOrbit.

La pagina richiede una chiave API con il permesso **Manage book requests**: senza, la pagina spiega come correggere la chiave. Con una chiave di sola lettura, le richieste vengono elencate ma le decisioni restano in BookOrbit, come la pagina segnala sopra l'elenco. Le copertine provengono solo dalla tua libreria: una richiesta il cui libro non è ancora in BookOrbit mostra un'icona, mai un'immagine di un altro sito.

Due eventi di [notifica](./notifiche.md), disattivati per impostazione predefinita, seguono le richieste, con un controllo ogni 2 minuti: **Nuova richiesta di libro (BookOrbit)** per ogni nuova richiesta in attesa (inviato agli account con accesso in **Scrittura** a BookOrbit per le notifiche del browser), e **Libro richiesto disponibile (BookOrbit)** quando una richiesta arriva nella tua libreria. Un clic apre la pagina delle richieste BookOrbit.

## Statistiche di lettura

La scheda **Il mio BookOrbit** della pagina [Attività](./attivita.md) (`/activite/mon-bookorbit`) mostra le tue statistiche di lettura e di ascolto, lette da BookOrbit con **la tua chiave API personale**, sulle librerie di quella chiave. La chiave inserita in **Impostazioni → Servizi → BookOrbit** resta quella dei widget, delle pagine e delle richieste: qui non viene usata.

Per aggiungere la tua chiave, crea una chiave API in BookOrbit dopo aver effettuato l'accesso con **il tuo** account BookOrbit (basta una chiave **di sola lettura**), poi incollala nella scheda **BookOrbit** del tuo **profilo** e fai clic su **Salva**. Hubarr la verifica prima con BookOrbit: una chiave che BookOrbit rifiuta non viene salvata. La scheda del profilo mostra poi l'account BookOrbit della chiave; la chiave stessa non viene mai più mostrata. **Rimuovi la chiave** la elimina, e la scheda **Il mio BookOrbit** e il widget scompaiono.

La scheda mostra prima la situazione attuale:

- sei riquadri: il tempo di lettura di oggi e degli ultimi 7 giorni (con la variazione rispetto ai 7 giorni precedenti), la serie attuale di giorni di lettura (con la più lunga dell'anno), il numero di giorni di lettura nell'anno, i libri finiti (con i libri in corso) e l'avanzamento medio dei libri aperti;
- il tempo di lettura al giorno degli ultimi 30 giorni.

Poi, in **Nel periodo**, un selettore sceglie gli **ultimi 12 mesi** (predefinito) o uno degli anni in cui hai letto su BookOrbit, e il resto della scheda lo segue:

- quattro riquadri di bilancio: il tempo di lettura (con la variazione rispetto al periodo precedente, della stessa durata), i libri finiti (con il tuo obiettivo di lettura di BookOrbit, o il giorno in cui l'hai raggiunto), i giorni di lettura sui giorni del periodo e la serie più lunga di giorni di lettura (con il giorno in cui è terminata);
- un calendario del periodo, una casella al giorno, tanto più scura quanto più si è letto quel giorno; passando su un giorno se ne vedono il tempo di lettura e il numero di sessioni;
- **Ritmo di lettura**: una riga per giorno della settimana e una casella per ora, tanto più scura quanto più leggi in quel momento, con il momento di maggior lettura;
- **Durata delle sessioni**: la tua sessione tipica (metà del tuo tempo di lettura è passato in sessioni di questa durata o più brevi), le sessioni per durata (meno di 15 min, da 15 a 30 min, da 30 min a 1 h, 1 h o più) e la sessione tipica di ogni settimana;
- **Generi e autori**: i sei generi che leggi di più (ogni libro conta nel suo genere principale), la loro parte del tuo tempo di lettura e i loro autori principali;
- **Dove si fermano i tuoi libri**: dei libri iniziati nel periodo, quanti hanno superato il 25, il 50 e il 75 % e quanti ne hai finiti, per tutti i libri, la lettura o l'ascolto, accanto al periodo precedente.

Questi dati vengono da BookOrbit, che conta i giorni nel tuo fuso orario di BookOrbit.

La scheda elenca anche i tuoi libri, letti con la stessa chiave:

- **In corso**, sotto i riquadri: i cinque libri letti più di recente, poi tutti (al massimo 25; BookOrbit mostra gli altri), con l'avanzamento, il tempo rimanente stimato al tuo ritmo, l'ultima lettura, lettura o ascolto, e **Messo da parte** per un libro non aperto da più di 14 giorni;
- **Continua le serie**: il volume successivo di ogni serie iniziata, in una fila di copertine;
- **Cronologia**, in fondo: le tue letture concluse, per tutti gli anni o uno solo, con un bilancio (letture finite e il tuo obiettivo di lettura di BookOrbit o le riletture, tempo di lettura, pagine lette, voto medio) e un filtro secondo la fine della lettura (**Finite**, **Sfogliate**, **Abbandonate**, con il loro numero). Le letture sono raggruppate per mese, 50 alla volta (**Carica altro** per le successive), con le date, il numero di una rilettura, l'avanzamento di una lettura interrotta, la durata, le sessioni e il voto.

Le copertine sono servite da Hubarr con la tua chiave. Con l'accesso **Lettura** a BookOrbit, un libro apre la sua pagina BookOrbit in Hubarr; un libro rimosso dalla tua biblioteca nel frattempo conserva la sua riga, senza copertina.

Un widget **Statistiche di lettura**, nel gruppo **Libri** di **Aggiungi un widget**, mostra la serie attuale, il tempo di lettura degli ultimi 7 giorni e la lettura al giorno su 30 giorni (solo il grafico in un widget di una riga); il suo link apre la scheda.

Alcuni dettagli:

- la scheda **BookOrbit** del profilo è proposta agli account con almeno il livello di accesso [**Personale**](./utenti.md#livelli-di-accesso) su BookOrbit; la scheda **Il mio BookOrbit** e il widget compaiono solo una volta salvata una chiave personale. **Personale** non dà nient'altro: le pagine **Libri** e **Richieste** di BookOrbit richiedono l'accesso in **Lettura**. Se è l'unica scheda, la pagina **Attività** mostra solo quella;
- i giorni seguono il calendario di BookOrbit; la serie attuale parte da oggi, o da ieri finché oggi non si è ancora letto nulla;
- BookOrbit viene letto al massimo una volta al minuto, tranne la cronologia, letta all'apertura e a ogni «Carica altro»;
- senza alcuna lettura nell'anno, la scheda lo dice invece di mostrare grafici vuoti.

## Monitoraggio

BookOrbit compare nella pagina [Monitoraggio](./monitoraggio.md): il suo stato (il controllo convalida la chiave API), la sua versione e gli aggiornamenti pubblicati su GitHub.
