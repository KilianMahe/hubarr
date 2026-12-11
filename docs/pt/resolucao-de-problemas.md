# Resolução de problemas e perguntas frequentes

## Ler os registos

### Página de registos {#logs-page}

Os administradores encontram as últimas 1000 entradas de registo na secção **Registos** das [Definições](./definicoes.md#registos) (`/admin/settings/system/logs`; o antigo endereço `/admin/logs` leva até lá), sem abrir um terminal:

- filtre por nível mínimo, por serviço e por texto (mensagem e detalhes);
- clique numa entrada para ver os seus detalhes e use **Copiar** para a copiar em JSON e anexá-la a um relatório de erro;
- **Transferir** guarda as entradas filtradas num ficheiro `.jsonl` (uma entrada JSON por linha);
- a lista é atualizada a cada 5 segundos enquanto **Atualização automática** estiver ativada.

Quando uma chamada a um serviço falha, a entrada indica o serviço e a instância, o método e o caminho chamados, o código HTTP ou o código de erro de rede (`ECONNREFUSED`, `ENOTFOUND`, tempo esgotado…), a duração e se o Hubarr passa a considerar o serviço inacessível (`circuit: open`: as chamadas são ignoradas durante 10 segundos).

Os segredos são mascarados antes de qualquer registo, tanto na página como na saída do contentor: chaves de API, tokens, palavras-passe, cabeçalhos `Authorization`, cookies, credenciais nos URL e parâmetros de URL sensíveis (`apikey=`, `token=`…) são substituídos por `[redacted]`.

As entradas são mantidas em memória: recomeçam a cada reinício. Por predefinição, a página mantém o mesmo nível que a consola (`HUBARR_LOG_LEVEL`, `warn`). Para guardar mais detalhe na página sem tornar a consola mais verbosa, defina `HUBARR_LOG_BUFFER_LEVEL=info`.

### Saída do contentor

```sh
docker logs -f hubarr
```

Para mais detalhe, defina `HUBARR_LOG_LEVEL` como `info` ou `debug` e reinicie o contentor. No nível `debug`, o Hubarr regista também os contadores da cache e do tempo real.

## Esqueci-me da palavra-passe

Não há reposição por e-mail. A partir da máquina que aloja o Hubarr:

```sh
docker exec -it hubarr hubarr user:reset-password admin@example.com
```

O comando pede duas vezes a nova palavra-passe e depois termina todas as sessões da conta.

## "Demasiadas tentativas" ao iniciar sessão

Após 5 falhas em 15 minutos, o início de sessão fica bloqueado para essa conta e esse endereço IP até ao fim do intervalo; após 10 tentativas na mesma conta, a partir de qualquer endereço, cada nova tentativa espera um prazo que duplica (1 s, 2 s, 4 s… até 1 minuto), exceto a partir dos endereços onde a conta iniciou sessão nos últimos 30 dias; o prazo é anulado por um início de sessão bem-sucedido ou ao fim de 15 minutos sem tentativas. Uma sessão ativa ou o comando `hubarr user:reset-password` continuam disponíveis. Atrás de um reverse proxy, verifique que `HUBARR_TRUST_PROXY` abrange o proxy: caso contrário, todos os visitantes parecem vir do mesmo endereço, o do proxy.

## Um serviço aparece como inacessível

1. Abra **Definições → Serviços** e clique em **Testar**: a mensagem indica a causa (serviço inacessível, credenciais recusadas, 403, 404, erro do serviço, host recusado pelo SABnzbd…).
2. O URL tem de ser acessível **a partir do contentor do Hubarr**, não a partir do seu navegador. Se os serviços correm na mesma rede Docker, use o nome do contentor (`http://radarr:7878`); caso contrário, o endereço IP da máquina. `localhost` é o próprio contentor do Hubarr.
3. Após uma falha, o Hubarr espera 10 segundos antes de voltar a consultar um serviço: use **Tentar novamente** no banner para tentar de imediato.
4. Os endereços link-local (`169.254.x.x`) e os esquemas que não sejam `http`/`https` são recusados por segurança.

## O contentor não arranca

| Mensagem                                                                | Causa e solução                                                                                                                         |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `variables d'environnement invalides` (variáveis de ambiente inválidas) | Uma variável tem um valor incorreto: a mensagem indica qual                                                                             |
| `EACCES` em `/data`                                                     | O contentor corre com `user:` e não consegue escrever na pasta: remova `user:` e defina `PUID`/`PGID`, ou `chown -R <uid>:<gid> ./data` |
| Base de dados mais recente do que a aplicação                           | Voltou a uma versão anterior: reinstale a versão recente, ou restaure `hubarr.db.bak`                                                   |

## Cópia de segurança e restauro

Todo o estado do Hubarr vive em `/data` (o volume `hubarr_data` por predefinição): `hubarr.db` (base de dados), `hubarr.db.bak` (cópia feita antes de cada atualização do esquema) e `avatars/`.

```sh
docker compose stop
# Back up the volume to hubarr-data.tar.gz (current folder)
docker run --rm -v hubarr_hubarr_data:/data -v "$PWD":/backup alpine \
  tar czf /backup/hubarr-data.tar.gz -C /data .
# Restore
docker run --rm -v hubarr_hubarr_data:/data -v "$PWD":/backup alpine \
  sh -c 'rm -rf /data/* && tar xzf /backup/hubarr-data.tar.gz -C /data'
docker compose start
```

O Compose prefixa o volume com o nome do projeto (`docker volume ls` confirma-o); com uma pasta do host (`./data:/data`), basta copiar essa pasta com o contentor parado.

A **exportação** em **Definições → Cópia de segurança** produz um ficheiro JSON com a configuração dos serviços e as preferências, para importar noutra instalação.

## A aplicação não se instala no meu telemóvel

A instalação de uma PWA exige HTTPS. Consulte [Aplicação móvel](./aplicacao-movel.md).

## O feed iCal não sincroniza na minha aplicação de calendário

O feed `/calendrier.ics` exige uma sessão Hubarr: funciona num navegador com sessão iniciada, mas ainda não nas aplicações de calendário que não enviam o cookie de sessão.
