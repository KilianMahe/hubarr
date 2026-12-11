# Resumo semanal

O resumo semanal (`/resume-semaine`, **Resumo semanal** no menu lateral, na página **Mais** no telemóvel) resume os últimos sete dias: o que chegou às suas bibliotecas e o que foi mais visto. Está aberto a todas as contas e só mostra os serviços e as instâncias que a conta pode ler; a entrada aparece assim que um de entre Radarr, Sonarr, Lidarr, Chaptarr, Tracearr, Tautulli ou Plex está configurado.

## Importações da semana

Os mosaicos no topo contam os **filmes**, os **episódios**, os **álbuns** e os **livros** importados durante a semana e, depois, uma fila de pósteres por tipo:

- **Filmes**: os filmes que o Radarr importou a partir de uma transferência, em todas as instâncias;
- **Séries**: as séries que receberam novos episódios, com o número de episódios importados (um novo episódio de uma série que já acompanha conta);
- **Álbuns**: os álbuns para os quais o Lidarr importou faixas, com o artista;
- **Livros**: os livros e audiolivros que o Chaptarr importou, com o autor.

O Hubarr lê o histórico de importações de cada instância (Radarr e Sonarr _download imported_, Lidarr _track file imported_, Chaptarr _book file imported_): um título apenas adicionado a uma biblioteca, ainda sem ficheiro, não conta. Um filme ou uma série abre a sua vista rápida; um álbum a sua [página do álbum](./lidarr.md#pagina-do-album), um livro a sua [página do livro](./chaptarr.md). Quando uma instância não responde, uma faixa identifica-a e o resto da secção mantém-se. Cada fila mostra até 24 títulos, os mais recentes primeiro; o mosaico conta-os a todos.

## Mais vistos

Tempo de visualização, reproduções e os cinco filmes e séries mais vistos dos últimos sete dias, a partir de uma única fonte para que uma reprodução nunca seja contada duas vezes: o [Tracearr](./tracearr.md), caso contrário o [Tautulli](./tautulli.md), caso contrário o [Plex](./plex.md) (o seu próprio histórico de reprodução). A página indica a fonte usada. Os espetadores e os clientes não são mostrados aqui, uma vez que todas as contas podem abrir a página.

## Na página inicial

O widget **Resumo da semana** (**Adicionar um widget** na [página inicial](./painel.md#widgets-adicionais)) resume o resumo semanal: importações e horas vistas, os mosaicos e, depois, os pósteres das importações da semana, consoante o seu tamanho.

## Notificação semanal

Os administradores recebem o resumo como uma notificação **Resumo semanal**: assinale-a nos **Eventos** de um canal (desativada por predefinição), ou em **Perfil → Notificações** para as notificações do navegador. Envia o número de filmes, episódios, álbuns e livros importados e o título mais visto, e abre a página ao clicar.

O dia e a hora definem-se no cartão **Resumo semanal** de **Definições → Notificações** (segunda-feira, 9:00 por predefinição, no fuso horário do servidor do Hubarr, `TZ`); o cartão mostra o próximo envio. Se o Hubarr for reiniciado menos de seis horas depois da hora do resumo, o resumo é enviado no arranque; nunca é enviado duas vezes para a mesma semana. Sem nenhum canal ou dispositivo que o tenha assinalado, o Hubarr não o calcula.
