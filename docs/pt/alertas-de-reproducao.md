# Alertas de reprodução

O Hubarr vigia as transmissões em curso nos seus servidores multimédia e envia uma notificação quando estas sobrecarregam demasiado o servidor ou a ligação: demasiadas transcodificações em simultâneo, largura de banda total demasiado elevada, ou um ficheiro 4K a ser transcodificado.

As definições ficam em **Definições → Automatização → Alertas de reprodução** (`/admin/settings/automation/playback-alerts`, administradores). Aplicam-se a todas as contas.

## Fontes

A cada minuto, desde que pelo menos uma regra esteja ativada, o Hubarr lê as transmissões de cada serviço configurado entre [Plex](./plex.md), [Emby](./emby.md), [Jellyfin](./jellyfin.md), [Tautulli](./tautulli.md) e [Tracearr](./tracearr.md). Um serviço que não responda fica de fora dessa leitura.

Uma transmissão vista por várias fontes **conta uma só vez**. O Hubarr lê primeiro os servidores multimédia (Plex, Emby, Jellyfin), depois o Tautulli e o Tracearr, e descarta uma transmissão que corresponda a outra já contada:

- mesma sessão Plex (Plex e Tautulli);
- ou mesmo título (ignorando maiúsculas, acentos, pontuação e código do episódio) visto pelo mesmo utilizador ou no mesmo leitor.

## Regras

| Regra                                          | Alerta quando                                                                                        | Predefinição         |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------- | -------------------- |
| **Demasiadas transcodificações em simultâneo** | o número de transmissões transcodificadas está acima do limite (1 a 50)                              | desativada, limite 3 |
| **Largura de banda total excedida**            | o débito combinado das transmissões está acima do limite (1 a 10 000 Mbps)                           | desativada, 100 Mbps |
| **Ficheiro 4K transcodificado**                | o vídeo de um ficheiro 4K é transcodificado (a conversão apenas do áudio ou das legendas é ignorada) | desativada           |

A regra 4K precisa da resolução do ficheiro de origem: o Plex, o Emby e o Jellyfin fornecem-na sempre; o Tautulli e o Tracearr fornecem-na nas versões recentes.

## Notificações

Os alertas são enviados como o evento **Alerta de reprodução** (ativado por predefinição) para os [canais de notificação](./notificacoes.md) que o têm assinalado, e para os navegadores dos administradores que o subscreveram.

- Um limite é notificado **quando é ultrapassado**: nada mais enquanto continuar ultrapassado, e de novo quando tiver voltado abaixo do limite e for novamente ultrapassado, no máximo uma vez por hora.
- Um ficheiro 4K transcodificado é notificado **uma vez por transmissão**, com o utilizador, o título e o leitor.

## Última leitura

O cartão **Última leitura** mostra as transmissões, as transcodificações, a largura de banda total e os ficheiros 4K transcodificados encontrados na última leitura, a hora, as fontes lidas e as regras ultrapassadas. **Verificar agora** faz uma leitura de imediato, mesmo com todas as regras desativadas: útil para definir os limites a partir do que o seu servidor faz realmente.
