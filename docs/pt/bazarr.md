# Ligar o Bazarr

O Hubarr pilota o [Bazarr](https://www.bazarr.media): legendas em falta para filmes e episódios, pesquisa e transferência através dos fornecedores, pesquisa automática, histórico e indicadores de legendas nas bibliotecas do Radarr e do Sonarr. Estes ecrãs destinam-se aos administradores.

## Configurar o serviço

1. No Bazarr, copie a **chave de API** (_Settings → General → Security_).
2. No Hubarr, abra **Definições → Serviços → Bazarr**, introduza o **URL** (por exemplo `http://bazarr:6767`) e a chave de API.
3. **Testar** verifica a ligação; guarde.

## Páginas

- **Procurados**: filmes e episódios sem legendas, fornecedores ativados e os elementos a que faltam mais legendas, com **Pesquisa automática**.
- **Filmes** e **Séries**: toda a biblioteca do Bazarr, com pesquisa por título, filtros (completos, em falta, não acompanhados), idioma em falta e ordenação. Um filme abre a **pesquisa de legendas**; uma série abre a sua lista de episódios.
- **Episódios da série**: temporada, episódio, título, idiomas de áudio e estado; **Pesquisar** num episódio sem legendas.
- **Histórico**: legendas transferidas para filmes e episódios.

**Filmes** e **Séries** têm o aspeto da biblioteca do Radarr: campo de pesquisa, filtros como chips em forma de pílula, idioma e ordenação à direita, cartazes com o seu indicador de estado (duas colunas em telemóvel). Os episódios e o histórico são tabelas num cartão arredondado num computador e uma linha por elemento em telemóvel. A **pesquisa de legendas** ocupa o ecrã inteiro em telemóvel, um resultado por linha.

A **pesquisa de legendas** lista os resultados dos fornecedores (idioma, para surdos, forçadas, pontuação, lançamento, autor do envio); **Transferir** instala a escolhida.

## Indicadores nas bibliotecas

Os cartazes das bibliotecas do Radarr e do Sonarr têm um indicador: "Em falta n" (um filme abre a pesquisa de legendas, uma série leva aos seus episódios no Bazarr) ou "Legendas" quando está tudo presente. Um administrador pode ocultar estes indicadores com **Indicadores de legendas nas bibliotecas** (**Definições → Apresentação**).

## Legendas nas páginas de detalhe

As páginas de detalhe mostram sempre os idiomas das legendas, sem sair da página:

- **Filme**: idiomas presentes a verde, os em falta contornados a laranja ("HI" para surdos, "F" para forçadas), e **Pesquisar** abre a pesquisa de legendas.
- **Série**: cada episódio da temporada aberta mostra os seus idiomas presentes e em falta sob o seu título; um episódio com um idioma em falta tem um botão **legendas** que abre a pesquisa para esse episódio.

A pesquisa está aberta a todas as contas que podem ler o Bazarr; **Transferir** exige acesso de escrita ao Bazarr.

O Bazarr só conhece uma instância Radarr e uma instância Sonarr: os indicadores só aparecem quando uma única instância do serviço está ativada no Hubarr.

## Carregamento dos dados

O Hubarr guarda em cache os dados do Bazarr e atualiza-os em segundo plano, para que os indicadores e as páginas nunca fiquem lentos. Logo após um arranque, a página indica que os dados estão a carregar e recarrega-se sozinha; se não chegarem, **Tentar novamente** força o carregamento. Uma legenda transferida a partir do Hubarr aparece de imediato; uma alteração feita no Bazarr aparece em cerca de um minuto.

## Resolução de problemas

- **"O Bazarr não está a responder"**: o URL não é acessível a partir do contentor do Hubarr, ou o Bazarr está parado.
- **Sem indicador**: o Bazarr não acompanha o elemento (sem perfil de idioma), ou estão ativadas várias instâncias Radarr/Sonarr.
- **Transferência recusada**: o fornecedor recusou (quota atingida, resultado expirado); pesquise de novo.
