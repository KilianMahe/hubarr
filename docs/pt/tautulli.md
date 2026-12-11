# Ligar o Tautulli

O Hubarr lê a atividade do seu servidor Plex através do [Tautulli](https://tautulli.com): as transmissões em curso e o histórico alimentam a página [Atividade](./atividade.md), com os das outras fontes, e as estatísticas detalhadas, os gráficos, as bibliotecas e os utilizadores têm o seu próprio separador **Tautulli**. Acessível a todos os utilizadores do Hubarr que podem ler o Tautulli, exceto se a conta tiver o nível **Pessoal** num servidor multimédia (consulte [Atividade](./atividade.md#acesso)).

## Configurar o serviço

1. No Tautulli, copie a **chave de API** (_Settings → Web Interface → API_).
2. No Hubarr, abra **Definições → Serviços → Tautulli**, introduza o **URL** (por exemplo `http://tautulli:8181`) e a chave de API.
3. **Testar** verifica a ligação; guarde.

## O separador Tautulli

O Tautulli alimenta os separadores unificados da página [Atividade](./atividade.md) (resumo, em reprodução, estatísticas, histórico): uma reprodução que regista é fundida com a mesma reprodução vista pelo Tracearr ou pelo Plex. O nome do seu servidor, lido no Tautulli, é o usado pelo filtro de servidor. O seu próprio separador **Tautulli** (`/activite/tautulli`) guarda o que só o Tautulli oferece:

- **Filtros**: período (7, 30 ou 90 dias), métrica (número de reproduções ou duração) e utilizador; aplicam-se às estatísticas e aos gráficos.
- **Estatísticas**: quatro mosaicos (filme mais visto, série mais vista, utilizador mais ativo, pico de transmissões simultâneas, com o dia e a hora do pico) e o gráfico **Reproduções por dia da semana**, com os filmes na cor de destaque e as séries a laranja; em **Detalhes**, os filmes e séries mais vistos e mais populares, os utilizadores e plataformas mais ativos e o máximo de transmissões simultâneas.
- **Gráficos**: reproduções ao longo do tempo (por tipo de conteúdo ou de transmissão), por hora, por plataforma, por resolução de origem e de transmissão, por utilizador, e transmissões simultâneas. Cada gráfico tem uma escala de valores; passe o cursor sobre uma barra (ou toque nela) para ver os valores por série e o respetivo total.
- **Histórico**: 25 reproduções, depois **Carregar mais**; uma reprodução abre os detalhes do título (resumo, géneros, realizadores, elenco, detalhes do ficheiro). Seguem-se **Bibliotecas** e **Utilizadores**.

Os pósteres passam pelo Hubarr: o seu navegador nunca contacta diretamente o Tautulli nem o Plex.

## Resolução de problemas

- **"Não é possível contactar o Tautulli"**: o URL não é acessível a partir do contentor do Hubarr.
- **"Chave de API do Tautulli inválida"**: copie novamente a chave de API do Tautulli.
