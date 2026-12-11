# Ligar o Jellyfin

O Hubarr lê as sessões do seu servidor [Jellyfin](https://jellyfin.org): transmissões em curso, Direct Play ou transcodificação, largura de banda repartida entre a rede local e a Internet. Aparecem no widget do painel **Atividade atual do Jellyfin** e na página [Atividade](./atividade.md), reunidas com as outras fontes. É necessário o Jellyfin 10.9 ou posterior.

## Na página Atividade

O Jellyfin alimenta o separador **Em reprodução** da página [Atividade](./atividade.md): as suas transmissões (cartaz, título, utilizador e leitor, modo de reprodução, codecs e qualidade, progresso em minutos, **42 / 112 min**), reunidas com as mesmas transmissões vistas pelo Tracearr, e depois a sua linha **Adicionados recentemente**: os últimos 16 filmes e episódios adicionados ao Jellyfin, com há quanto tempo; clique num deles para abrir a sua vista rápida quando o Jellyfin conhece a respetiva entrada TMDB (lida no máximo uma vez por minuto). O Jellyfin não guarda histórico de reprodução sem um plugin: para estatísticas e histórico, use o [Tracearr](./tracearr.md) ou o [Tautulli](./tautulli.md).

- **O meu Jellyfin** (`/activite/mon-jellyfin`): o seu progresso de visualização, depois de um administrador ter [associado a sua conta Hubarr a um utilizador Jellyfin](./utilizadores.md#utilizadores-emby-e-jellyfin): **Continuar a ver** (com uma barra de progresso) e **A seguir** em linhas, e depois **Séries em pausa** numa grelha (uma linha deslizante no telemóvel): séries que começou e não terminou e que não estão em nenhuma das linhas. Clique numa delas para abrir a sua vista rápida. Sem conta associada, uma mensagem indica-o. Uma conta com o nível de acesso [**Pessoal**](./utilizadores.md#niveis-de-acesso) só tem este separador.
- **Utilizadores** (contas com acesso de **Escrita** ao Jellyfin): uma secção **Jellyfin** com um cartão por utilizador Jellyfin ativo, a sua última atividade e a conta Hubarr que lhe está associada; um cartão abre a página do utilizador (`/activite/utilisateurs/jellyfin/…`), organizada como a sua, com os títulos em curso e as séries em pausa (lidos apenas quando a página é aberta). A lista é atualizada no máximo a cada 5 minutos, a página de um utilizador a cada minuto.

Os seus títulos em curso aparecem também no widget do painel **Continuar a ver**, numa linha Jellyfin. As bibliotecas Jellyfin são verificadas pelos [Ficheiros órfãos](./ficheiros-orfaos.md), tal como as do Plex e do Emby.

## Visto

Depois de a sua conta estar associada a um utilizador Jellyfin, os filmes e episódios que esse utilizador viu são marcados em todo o Hubarr (biblioteca, páginas de filmes e de séries, temporadas e episódios, calendário, linhas do painel), tal como para o [Plex](./plex.md#visto).

## Configurar o serviço

1. No Jellyfin, crie uma **chave de API** (_Dashboard → API Keys_).
2. No Hubarr, abra **Definições → Serviços → Jellyfin**, introduza o **URL** (por exemplo `http://jellyfin:8096`, com o caminho base se o Jellyfin tiver um) e a chave.
3. **Testar** verifica a ligação; guarde.

O Hubarr envia a chave no cabeçalho `Authorization: MediaBrowser Token="…"`, que qualquer Jellyfin aceita; o antigo cabeçalho `X-Emby-Token` não é usado. Os cartazes passam pelo Hubarr: o seu navegador nunca contacta diretamente o Jellyfin.
