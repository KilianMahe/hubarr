# Ligar o Emby

O Hubarr lê as sessões do seu servidor [Emby](https://emby.media): transmissões em curso, Direct Play ou transcodificação, largura de banda repartida entre a rede local e a Internet. Aparecem no widget de atividade do painel e na página [Atividade](./atividade.md), juntamente com as outras fontes.

## Na página Atividade

O Emby alimenta o separador **Em reprodução** da página [Atividade](./atividade.md): as suas transmissões (cartaz, título, utilizador e leitor, modo de reprodução, codecs e qualidade, progresso em minutos, **42 / 112 min**), fundidas com as mesmas transmissões vistas pelo Tracearr, e depois a sua fila **Adicionados recentemente**: os últimos 16 filmes e episódios adicionados ao Emby, com há quanto tempo; clique num para abrir a sua vista rápida quando o Emby conhece a sua entrada TMDB (lida no máximo uma vez por minuto). O Emby não guarda histórico de reprodução sem um plugin: para estatísticas e histórico, utilize o [Tracearr](./tracearr.md) ou o [Tautulli](./tautulli.md).

- **O meu Emby** (`/activite/mon-emby`): o seu progresso de visualização, assim que um administrador tiver [associado a sua conta Hubarr a um utilizador Emby](./utilizadores.md#utilizadores-emby-e-jellyfin): **Continuar a ver** (com uma barra de progresso) e **A seguir** em filas, e depois **Séries em pausa** numa grelha (uma fila deslizante num telemóvel): séries que começou e não terminou e que não estão em nenhuma das filas. Clique numa para abrir a sua vista rápida. Sem conta associada, uma mensagem indica-o. Uma conta com o nível de acesso [**Pessoal**](./utilizadores.md#niveis-de-acesso) só tem este separador.
- **Utilizadores** (contas com acesso de **Escrita** ao Emby): uma secção **Emby** com um cartão por utilizador Emby ativo, a sua última atividade e a conta Hubarr que lhe está associada; um cartão abre a página do utilizador (`/activite/utilisateurs/emby/…`), organizada como a sua, com os seus títulos em curso e séries em pausa (lidos apenas quando a página é aberta). A lista é atualizada no máximo a cada 5 minutos, a página de um utilizador a cada minuto.

## Visto

Assim que a sua conta está associada a um utilizador Emby, os filmes e episódios que esse utilizador viu são assinalados em todo o Hubarr (biblioteca, páginas de filmes e de séries, temporadas e episódios, calendário, filas do painel), como para o [Plex](./plex.md#visto).

## Configurar o serviço

1. No Emby, crie uma **chave de API** (_Dashboard → Advanced → API Keys_).
2. No Hubarr, abra **Definições → Serviços → Emby**, introduza o **URL** (por exemplo `http://emby:8096`) e a chave. O prefixo `/emby` é acrescentado se faltar.
3. **Testar** verifica a ligação; guarde.

Os cartazes passam pelo Hubarr: o seu navegador nunca contacta o Emby diretamente.
