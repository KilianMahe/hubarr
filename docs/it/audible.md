# Seguire le uscite Audible

La pagina **Audible** segue serie e audiolibri nel catalogo pubblico di Audible: Hubarr ti avvisa quando viene annunciato un nuovo volume di una serie, quando esce un libro e quando cambia la sua data di uscita. Hubarr legge il catalogo pubblico, quindi non servono né un account Audible né una chiave.

Ogni account ha i propri elementi seguiti. La pagina è nel menu laterale, nella sezione **Librerie** (in **Altro** su mobile), una volta attivato Audible.

## Configurazione

In **Impostazioni → Servizi esterni → Audible**:

| Impostazione                     | Valore                                                                                                                                                                                                                                            |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Interruttore                     | Attiva il servizio. Audible resta disattivato finché un amministratore non lo attiva.                                                                                                                                                             |
| Mercato predefinito              | Il mercato Audible proposto nella ricerca: `audible.com`, `audible.fr`, `audible.co.uk`, `audible.de`, `audible.ca`, `audible.com.au`, `audible.it`, `audible.es`, `audible.in` o `audible.co.jp`. Ogni elemento seguito mantiene il suo mercato. |
| Controllo degli elementi seguiti | Ogni quanto Hubarr controlla gli elementi seguiti: ogni 1, 3, 6 (predefinito), 12 o 24 ore.                                                                                                                                                       |

**Prova** chiede un prodotto al catalogo di `audible.com`. Hubarr deve raggiungere `api.audible.<mercato>` e le copertine su `m.media-amazon.com`; le copertine passano sempre da Hubarr, il browser non contatta mai Amazon.

Per aprire la pagina a un account non amministratore, spunta **Audible** nei suoi accessi (**Impostazioni → Utenti**; **Lettura** basta per seguire e smettere di seguire).

## Seguire una serie o un libro

**Segui** apre una ricerca sul mercato predefinito (modificabile nella finestra). Inserisci un titolo, un autore, una serie, un ASIN o incolla il link di una pagina Audible (`https://www.audible.it/pd/…`): l'ASIN del link viene usato direttamente.

Ogni risultato si segue così com'è: una **serie** o un **libro** singolo. Un libro che fa parte di una serie propone anche **Segui la serie**. I risultati già seguiti lo indicano. Un account può seguire fino a 200 elementi.

All'aggiunta, Hubarr registra i volumi già noti **senza notificare nulla**: vengono inviati solo i cambiamenti successivi.

## La pagina

La pagina ha tre schede, conservate nell'indirizzo: **Seguiti**, **In arrivo** e **Uscite**.

Gli elementi seguiti appaiono in una griglia di copertine, come la libreria delle Serie. Su ogni copertina, il badge indica i volumi disponibili su quelli noti di una serie (con una barra di avanzamento), o lo stato di un libro seguito da solo; sotto la copertina, il titolo e il prossimo volume annunciato con la sua data (altrimenti l'autore). Se l'ultimo controllo è fallito, il badge indica **Errore** (il motivo è nel dettaglio); l'elemento viene ricontrollato al passaggio successivo.

Un clic su una copertina apre il dettaglio: autore, mercato, prossimo volume annunciato, ora dell'ultimo controllo e i volumi, ordinati per numero, ciascuno con il suo stato: **Disponibile**, **Annunciato** (data futura) o **Data sconosciuta**. **Apri su Audible** apre la pagina del libro. **Controlla** controlla subito questo elemento; **Non seguire più** lo rimuove. **Controlla tutto**, nell'intestazione, controlla tutti i tuoi elementi.

La scheda **In arrivo** elenca i prossimi 15 volumi annunciati dei tuoi elementi seguiti, dal più vicino al più lontano; quelli di cui Audible non dà ancora la data vengono per ultimi, con **Data sconosciuta**. La scheda **Uscite** elenca gli ultimi 15 volumi usciti dei tuoi elementi seguiti, dal più recente. Entrambe mostrano la serie, l'autore e la data di uscita; un clic apre l'elemento seguito, la freccia apre il libro su Audible.

### Chaptarr

Quando [Chaptarr](./chaptarr.md) è configurato e leggibile dal tuo account, ogni volume mostra **In Chaptarr** (stesso ASIN, altrimenti stesso titolo e autore) con un link alla sua scheda, oppure **Aggiungi a Chaptarr**, che apre la solita finestra di aggiunta di Chaptarr, già compilata con titolo e autore, come audiolibro. Niente viene aggiunto a Chaptarr automaticamente.

### Seguire da Chaptarr

Nella pagina di un libro di [Chaptarr](./chaptarr.md), **Segui su Audible** (in **Altro** su mobile) cerca il libro nel mercato predefinito (modificabile nella finestra): tramite l'ASIN noto a Chaptarr, altrimenti per titolo e autore. Se corrispondono più edizioni, scegli quella giusta. Segui il libro stesso o la sua serie. Una volta seguito il libro, da solo o tramite la sua serie, il pulsante diventa **Non seguire più su Audible**, con conferma.

Nella pagina di un autore, **Segui su Audible** elenca le sue serie trovate nel mercato, con il numero di volumi trovati: spunta quelle da seguire, poi **Segui**. Le serie già seguite sono spuntate e in grigio.

Il pulsante compare solo se Audible è attivo e il tuo account può leggere Audible e Chaptarr. Nuove route: `GET /api/audible/chaptarr/livres/:id` e `GET /api/audible/chaptarr/auteurs/:id` (`market` facoltativo).

## Controlli e notifiche

A ogni passaggio, Hubarr legge una sola volta ogni elemento seguito, anche se lo seguono più account, con una pausa di un secondo tra due elementi. Viene notificato:

- **Annunciato**: compare un nuovo volume in una serie o viene annunciato un libro seguito (con la data prevista o «data sconosciuta»);
- **Disponibile**: la data di uscita di un volume è raggiunta (una sola volta);
- **Data di uscita modificata**: la data nota di un volume in arrivo cambia (vecchia data → nuova).

Le date oltre il 2100, usate da Audible per i libri senza data, contano come sconosciute. Un duplicato senza data di un volume che ha già una scheda datata viene ignorato.

L'evento si chiama **Uscita Audible**:

- va alle **notifiche del browser** dell'account che segue l'elemento, su ogni dispositivo dove **Uscita Audible** è spuntato (**Profilo → Notifiche**). I nuovi dispositivi lo hanno spuntato; uno iscritto prima deve spuntarlo;
- gli elementi seguiti dagli **amministratori** vanno anche ai [canali](./notifiche.md) (ntfy, Discord, Pushover, webhook) che hanno spuntato **Uscita Audible** in **Impostazioni → Notifiche**.

Ogni notifica porta la copertina, apre la pagina Audible di Hubarr e aggiunge un pulsante **Apri su Audible** (azione ntfy, link in Discord, URL Pushover, campo `link` del webhook). Gli accessi vengono ricontrollati a ogni invio.
