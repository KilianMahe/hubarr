# Ficheiros órfãos

Com o tempo, as pastas multimédia acumulam ficheiros que nenhuma aplicação usa: um vídeo que o Radarr ou o Sonarr nunca importou, uma versão antiga esquecida, uma legenda cujo vídeo desapareceu, uma pasta de temporada vazia. A página **Ficheiros órfãos** (`/fichiers-orphelins`, administradores) lista-os, ordenados por tamanho.

A página é o separador **Ficheiros órfãos** da página **Manutenção**, no fim da secção **Biblioteca** do menu lateral (no telemóvel: **Mais › Biblioteca › Manutenção**), para os administradores com Radarr ou Sonarr. O outro separador é [Sugestões de limpeza](./limpeza.md).

## Como o Hubarr os encontra

Tudo passa pelas APIs; não há nada a montar no contentor do Hubarr.

- **Pastas**: o Hubarr percorre cada pasta raiz de cada instância Radarr e Sonarr com o respetivo explorador de pastas (um pedido por pasta, alguns de cada vez), até `Series/Season/Subs`. O Radarr e o Sonarr já ignoram as pastas de sistema (`@eaDir`, `$RECYCLE.BIN`, `lost+found`…). Os ficheiros ocultos (`.xxx`), `Thumbs.db` e `desktop.ini` são ignorados.
- **Ficheiros geridos**: o ficheiro de filme de cada filme do Radarr e os ficheiros de episódio de cada série do Sonarr.
- **Servidores multimédia**: os ficheiros das bibliotecas de filmes e de séries do Plex, do Emby e do Jellyfin, quando estão configurados.

O Hubarr só vê o que o contentor do Radarr ou do Sonarr vê.

## O que é listado

| Tipo                               | Significado                                                                                                                                                                                                          |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Não gerido**                     | Um vídeo que o Radarr ou o Sonarr não gere. Uma pasta da pasta raiz que não corresponde a nenhum filme nem série é listada uma vez, com os seus ficheiros. A página indica se o servidor multimédia conhece o vídeo. |
| **Ausente do servidor multimédia** | Um vídeo que o Radarr ou o Sonarr gere, mas que um servidor multimédia que abrange a sua pasta não tem: a biblioteca precisa de uma análise.                                                                         |
| **Extra solto**                    | Uma legenda sem vídeo com o mesmo nome, ou uma imagem ou um `.nfo` numa pasta de filme ou de série sem vídeo.                                                                                                        |
| **Ficheiro inesperado**            | Qualquer outro ficheiro: texto, arquivo, resto de uma transferência…                                                                                                                                                 |
| **Pasta vazia**                    | Uma subpasta sem ficheiros (a própria pasta de um filme em falta não é listada).                                                                                                                                     |

Não são listados: as legendas de um vídeo (mesmo início de nome, ou numa pasta `Subs`), as imagens e os `.nfo` de uma pasta com vídeo, e os extras do Plex (pastas `Trailers`, `Featurettes`, `Behind The Scenes`…, ou nomes terminados em `-trailer`, `-featurette`…).

## Música (Lidarr)

As pastas raiz de cada instância [Lidarr](./lidarr.md) também são percorridas, até `Artist/Album/CD1`, com os mesmos tipos:

- **Não gerido**: um ficheiro de áudio (FLAC, MP3, AAC, ALAC, Opus, Ogg, WAV…) que não é uma das faixas que o Lidarr gere para o artista, ou uma pasta que não corresponde a nenhum artista.
- **Extra solto**: letras (`.lrc`) sem faixa com o mesmo nome, ou uma capa, `.cue`, `.log`, lista de reprodução ou `.nfo` numa pasta de artista sem faixas.
- **Ficheiro inesperado** e **Pasta vazia**, como para os vídeos. Os vídeos numa pasta de música são ficheiros inesperados.

A música não é comparada com os servidores multimédia, pelo que uma faixa nunca está **Ausente do servidor multimédia**. **Importar…** numa faixa não gerida abre a importação manual do Lidarr, limitada aos ficheiros da entrada: só as faixas que o próprio Lidarr identifica (artista, álbum e faixas, sem rejeição) podem ser assinaladas, e a correspondência não pode ser alterada. O Lidarr volta a verificá-las no momento da importação e move-as para a sua biblioteca; uma faixa que não identifique fica para a sua própria importação manual.

## Livros (Chaptarr)

As pastas raiz do [Chaptarr](./chaptarr.md) também são percorridas, até `Author/Book`, com os mesmos tipos. Um autor seguido nos dois formatos tem uma pasta na raiz dos livros e outra na raiz dos audiolivros: ambas pertencem ao autor.

- **Não gerido**: um livro digital (EPUB, MOBI, AZW3, PDF, CBZ…) ou ficheiro de áudio (M4B, MP3…) que não é um dos ficheiros que o Chaptarr gere para o autor, ou uma pasta que não corresponde a nenhum autor.
- **Extra solto**: uma capa, `metadata.opf`, `.cue` ou lista de reprodução numa pasta de autor sem livros.
- **Ficheiro inesperado** e **Pasta vazia**, como para os vídeos.

As bibliotecas Calibre não são percorridas: o Calibre guarda lá os seus próprios ficheiros. Os livros não são comparados com os servidores multimédia. **Importar…** num livro não gerido abre a importação manual do Chaptarr, limitada aos ficheiros da entrada: só os livros que o próprio Chaptarr identifica (autor, livro e edição, sem rejeição) podem ser assinalados, e a correspondência não pode ser alterada. O Chaptarr volta a verificá-los no momento da importação e move-os para a sua biblioteca; um livro que não identifique fica para a sua própria importação manual.

## Caminhos vistos pelo servidor multimédia

O Plex, o Emby ou o Jellyfin veem muitas vezes os mesmos ficheiros num caminho diferente do do Radarr e do Sonarr (`/data/movies` e `/movies`, por exemplo), porque os seus contentores montam as pastas de outra forma. Em **Definições › Automatização › Ficheiros órfãos**, um **mapeamento de caminhos** indica, para um servidor, o prefixo que ele vê e o prefixo que o Radarr/Sonarr veem.

Sem mapeamento definido para um servidor, o Hubarr **deteta-o** a partir dos ficheiros que ambos os lados conhecem (mesma pasta e mesmo nome de ficheiro); os mapeamentos detetados são mostrados nas definições, e um clique mantém um deles. Quando nenhuma biblioteca de um servidor se sobrepõe às pastas raiz do Radarr e do Sonarr, uma faixa de aviso pede que defina o mapeamento; a presença dos vídeos nesse servidor fica então desconhecida.

## Cálculo

O cálculo é feito em segundo plano pela tarefa agendada **Ficheiros órfãos** (**Definições › Automatização › Tarefas**, desativada por predefinição), ou com **Recalcular** na página. Numa biblioteca grande, demora alguns minutos. O resultado é mantido até ao cálculo seguinte. Uma instância Radarr, Sonarr ou Lidarr inacessível, ou o Chaptarr, é ignorada e indicada numa faixa de aviso; uma pasta que não pode ser lida é ignorada, nunca contada como vazia; um servidor multimédia inacessível deixa a sua coluna desconhecida.

## A página

- Cabeçalho: quando o resultado foi calculado e quantas pastas foram analisadas, **Recalcular** e um botão para as definições.
- Indicadores: espaço utilizado, multimédia não gerida, vídeos ausentes do servidor multimédia, e extras, outros ficheiros e pastas vazias (os três últimos filtram a lista). O filtro **Todas / Filmes / Séries / Música / Livros** escolhe Radarr, Sonarr, Lidarr ou Chaptarr (**Música** e **Livros** quando o último cálculo encontrou entradas do Lidarr ou do Chaptarr). **Ocultar não geridos** e **Ocultar pastas vazias**, ativados por predefinição, retiram essas entradas da lista e dos totais (a escolha é memorizada pelo navegador; o indicador de vídeos não geridos mantém a sua contagem e volta a mostrá-los). A lista mostra 50 entradas por página.
- Uma linha por entrada: o seu caminho a partir da pasta raiz, a instância, o filme ou a série cuja pasta a contém, o número de ficheiros de uma pasta, a data de modificação, a presença no servidor multimédia, o tipo e o tamanho.

## Ações

A partir do menu de uma linha:

- **Copiar caminho**: copia o caminho completo, tal como o Radarr ou o Sonarr o veem.
- **Importar…** (vídeos não geridos, e faixas ou livros, ver [Música](#musica-lidarr) e [Livros](#livros-chaptarr)): abre a importação manual do Radarr ou do Sonarr, limitada aos ficheiros da entrada; escolha o filme, ou a série e os episódios, e importe. O Radarr ou o Sonarr movem o ficheiro para a sua biblioteca.
- **Atualizar servidor multimédia** (vídeos ausentes dele): pede ao Plex, ao Emby ou ao Jellyfin que analise a pasta da entrada.
- **Ignorar**: a entrada, e o conteúdo de uma pasta, deixa de ser listada. Os caminhos ignorados estão nas definições, onde podem ser removidos.

**O Hubarr não elimina estes ficheiros**: nenhuma API do Radarr, Sonarr, Lidarr, Chaptarr, Plex, Emby ou Jellyfin elimina um ficheiro arbitrário. Copie o caminho para o eliminar manualmente.

Cada ação é registada no [registo de atividade](./definicoes.md#registo-de-atividade) (**Ficheiro órfão ignorado**, **Servidor multimédia atualizado (ficheiro órfão)**, **Ficheiro órfão importado**), com o caminho e a instância.
