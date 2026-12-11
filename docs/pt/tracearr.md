# Ligar o Tracearr

O [Tracearr](https://github.com/connorgallopo/Tracearr) acompanha a atividade dos seus servidores Plex, Jellyfin ou Emby. O Hubarr junta as suas transmissões atuais e o seu histórico na página [Atividade](./atividade.md), com os das outras fontes, e acrescenta os seus utilizadores, os respetivos perfis e a sua comparação. A página está aberta a todos os utilizadores do Hubarr que podem ler o Tracearr; os utilizadores e os respetivos perfis exigem acesso de **Escrita** ao Tracearr, e uma conta com o nível **Pessoal** num servidor multimédia não tem acesso ao Tracearr (ver [Atividade](./atividade.md#acesso)).

## Configurar o serviço

1. No Tracearr, crie uma **chave de API pública** (começa por `trr_pub_`).
2. No Hubarr, abra **Definições → Serviços → Tracearr**, introduza o **URL** (por exemplo `http://tracearr:3000`) e a chave.
3. **Testar** verifica a ligação; guarde.

## Na página Atividade

O Tracearr alimenta os separadores combinados da página [Atividade](./atividade.md) (resumo, em reprodução, estatísticas, histórico) e é a fonte mais rica: quando vê uma reprodução, os seus detalhes prevalecem (leitor, qualidade, modo de reprodução, débito). Traz também:

- **Parar uma transmissão**: numa transmissão vista pelo Tracearr, as contas com permissão de escrita no Tracearr têm **Parar a reprodução** nos detalhes da transmissão; após confirmação, o Tracearr termina a transmissão e pode mostrar ao espectador uma mensagem opcional (até 200 caracteres).
- **Alertas**: o separador Resumo mostra o número de alertas do Tracearr nos últimos 7 dias.
- Separador **Utilizadores**: um cartão por utilizador do Tracearr (iniciais, servidor, reproduções, última atividade, pontuação de confiança como uma barra colorida), do mais recentemente ativo para o menos, com uma pesquisa por nome a partir de seis utilizadores. Tocar num cartão abre o seu **perfil** (`/activite/utilisateurs/tracearr/…`): reproduções, horas vistas, filmes e episódios, última atividade, plataformas, títulos mais vistos e as suas últimas 50 reproduções. A API pública do Tracearr não tem histórico por utilizador, por isso estes números abrangem as últimas 500 reproduções do servidor (o perfil indica-o quando o histórico é mais longo). O endereço do perfil é um token do Hubarr, renovado a cada reinício: o id do utilizador no Tracearr nunca é enviado ao navegador.

### Comparação

O separador **Comparação** classifica os utilizadores ao longo de **7 dias**, **30 dias**, **1 ano** ou **Desde sempre**, por **reproduções** ou por **tempo de visualização**: totais do período (reproduções, tempo de visualização, utilizadores ativos), depois uma linha por utilizador com uma barra proporcional ao mais ativo, dividida por plataforma (as cinco mais usadas, o resto em **Outros**), a sua parte do total, tempo de visualização (ou reproduções), filmes e episódios, e os números por plataforma. Um nome abre o perfil do utilizador. A API pública do Tracearr não tem totais por utilizador, por isso o Hubarr calcula-os a partir da sua cópia do histórico do Tracearr (os últimos 365 dias, guardados na sua base de dados e atualizados com as novas reproduções no máximo uma vez por minuto, ver [Atividade](./atividade.md)); a página indica-o quando a cópia termina antes do início do período. **Desde sempre** recua mais do que a cópia: o Hubarr lê o histórico a partir do Tracearr, até às últimas 5000 reproduções, e guarda o resultado durante 10 minutos.

O Hubarr usa a API v2 do Tracearr quando está disponível e recorre à v1 caso contrário.

## Visto

O Hubarr pode marcar os filmes e episódios que viu, tal como registados pelo Tracearr. O Plex, o Emby e o Jellyfin podem alimentar as mesmas marcas quando a sua conta está associada a eles (ver [Plex](./plex.md#visto)); com várias fontes, um título visto em qualquer uma delas conta como visto.

1. Um administrador associa a sua conta Hubarr à sua conta Tracearr: **Definições → Utilizadores**, **Editar**, **Conta Tracearr** (ver [Utilizadores](./utilizadores.md#conta-tracearr)). O seu **Perfil** (menu sob o seu avatar) mostra a conta associada no cartão **Tracearr**, que só aparece quando o Tracearr está configurado.
2. O Hubarr importa as suas reproduções em segundo plano (o cartão mostra «A importar reproduções…», depois a data da última sincronização e o número de reproduções) e depois atualiza-as a cada 15 minutos.
3. Em seguida:
   - um distintivo **Visto** marca os filmes que viu, na respetiva página e na biblioteca do Radarr (cartões e lista);
   - as séries mostram o número de episódios vistos, por exemplo **3/10 vistos**, na respetiva página e na biblioteca do Sonarr; cada temporada mostra a sua contagem e cada episódio visto é marcado como **Visto**;
   - no [calendário](./calendario.md#mes-e-lista-do-dia), as estreias que já viu ficam esbatidas, com uma marca de verificação;
   - no painel, **Tendências desta semana** e **Adicionados recentemente à sua biblioteca** têm os mesmos distintivos (para uma série em tendência, o número de episódios vistos);
   - Descobrir mostra uma fila **Recomendado para si**, recomendada a partir das suas últimas reproduções (ver [Descobrir](./descobrir.md#inicio-e-pesquisa)).

Só contam as reproduções que o Tracearr considera completas. Os especiais ficam de fora da contagem de uma série. Uma conta Tracearr só pode ser associada a uma única conta Hubarr, para que ninguém veja o que outra pessoa vê; escolher **Nenhum** desfaz a associação e esquece as reproduções importadas.

Os administradores encontram no cartão um botão **Ressincronizar**, que volta a importar todo o histórico das contas associadas (útil após uma alteração de biblioteca no Tracearr).

Esta funcionalidade precisa da **API v2** do Tracearr: só o seu histórico contém os ids TMDB dos filmes e filtra as reproduções por utilizador. Com um Tracearr mais antigo, o cartão indica-o. Os filmes são associados pelo id TMDB, as séries pelo id TVDB (o do Sonarr) ou pelo id TMDB. As reproduções são guardadas na base de dados do Hubarr (tabela `tracearr_watch`); o id Tracearr da sua conta nunca é enviado ao navegador.

## Fonte da atividade

Se o Tautulli e o Tracearr estiverem ambos configurados, **Definições → Apresentação → Fonte da atividade em direto** escolhe aquele que alimenta o widget de atividade; um serviço indisponível cede o lugar ao outro.
