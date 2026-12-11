# Ligar o Glances

O [Glances](https://github.com/nicolargo/glances) é um monitor de sistema que disponibiliza as suas medições através de uma API REST. O Hubarr lê-as para mostrar os recursos de uma máquina **e dos seus contentores** na página **Glances**, sem nunca tocar no próprio Docker: o socket do Docker fica do lado do Glances. A página está reservada aos administradores e aparece no menu lateral, na secção **Infraestrutura** (em **Mais** no telemóvel), assim que o Glances estiver configurado.

## Requisitos

- **Glances 5.0 ou posterior**, iniciado em modo servidor web (`glances -w`). O Hubarr usa a API v5 (`/api/5`); um Glances mais antigo só disponibiliza `/api/4` e a página indica então que é necessário o Glances 5.
- Um único Glances, portanto uma única máquina, por agora.

Um exemplo Compose que vê a rede, os discos e os contentores da máquina:

```yaml
services:
  glances:
    image: nicolargo/glances:latest-full
    restart: unless-stopped
    pid: host
    network_mode: host # network interfaces of the machine
    environment:
      - GLANCES_OPT=-w # web server mode (API on port 61208)
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock:ro # containers (Glances only)
      - /:/rootfs:ro # file systems of the machine
```

- Sem `network_mode: host`, o Glances só vê a rede do seu próprio contentor.
- Sem a raiz montada (`/:/rootfs:ro`), só vê os ficheiros do seu próprio contentor; os ficheiros que o Docker monta nele (`/etc/hosts`, `/etc/hostname`, `/etc/resolv.conf`) são sempre excluídos.
- O Glances num contentor indica o ID do contentor como nome de host: defina um **nome da máquina** nas definições da página.

Para proteger a API, inicie o Glances com `--password` (e, opcionalmente, `--username`, `glances` por predefinição).

## Configuração

Em **Definições → Serviços externos → Glances**:

| Campo              | Valor                                                                     |
| ------------------ | ------------------------------------------------------------------------- |
| URL                | Endereço do Glances, por exemplo `http://192.168.1.10:61208`              |
| Nome de utilizador | Apenas se o alterou com `--username` (`glances` é usado por predefinição) |
| Palavra-passe      | Apenas se o Glances foi iniciado com `--password`                         |

**Testar** chama `/api/5/version`. O Glances aparece então na página [Monitorização](./monitorizacao.md) com a sua versão, e as suas atualizações são verificadas no GitHub.

## A página

O **cabeçalho** mostra o nome da máquina, o sistema, o kernel, o tempo de atividade e a versão do Glances. A página tem quatro separadores (o separador aberto fica guardado no endereço, pelo que uma ligação o abre diretamente).

### Recursos

- **CPU**: modelo, utilização média, núcleos e threads, barras por thread, núcleo mais quente e **carga** a 1, 5 e 15 minutos;
- **Memória**: programas, cache (devolvida a pedido), memória livre e swap;
- **Volumes**: espaço utilizado de cada sistema de ficheiros;
- **Discos**: débitos de leitura e escrita de cada disco inteiro (as partições são excluídas);
- **Temperaturas**: os sensores de temperatura, com os seus limiares quando são plausíveis;
- **Placas gráficas**: carga, memória e temperatura, quando o Glances as indica;
- **Rede**: um cartão por interface real (as interfaces virtuais do Docker são excluídas), débitos atuais e a última hora; **Ocultar** retira uma interface não utilizada, que volta a ser apresentada a partir das definições;
- **Histórico**: CPU, memória (programas, swap e todos os contentores), temperatura da CPU ou rede ao longo de 24 horas, 7 dias ou 30 dias. O Glances só guarda algumas horas: o Hubarr faz uma medição em cada verificação da monitorização (a cada minuto por predefinição), guarda-a 48 horas, depois calcula a média por hora e guarda-a 30 dias.

### Contentores

Nome e imagem, estado, CPU (100 % = um núcleo), memória, débitos de rede e de disco, tempo de atividade. A lista é filtrada por nome ou imagem e ordenada por qualquer coluna (um menu de ordenação no telemóvel), os mais exigentes primeiro.

### Processos

Contadores do Glances (processos, em execução, em espera, threads), depois os processos com o PID, o nome e a linha de comandos, o utilizador, o estado, a CPU, a memória (residente, com a sua parte do total ao passar o cursor), as threads e os débitos de disco. A pesquisa (nome, comando, utilizador ou PID) e a ordenação aplicam-se à lista inteira; são apresentados os 100 primeiros.

### Alertas

Os limiares que o Glances vigia (CPU, carga, memória, swap, volumes, sensores…), com os seus próprios limiares:

- **Em curso**: as medições ainda acima do seu limiar, com o nível, o valor e desde quando;
- **Histórico**: as últimas mudanças de nível que o Glances guarda (até 200, perdidas quando o Glances reinicia), as mais recentes primeiro, com os processos mais exigentes no momento de um alerta de CPU.

A página lê o Glances a cada 10 segundos enquanto está aberta (ao ritmo de atualização **Sistema** das definições de apresentação), um plugin de cada vez; o sistema e o número de núcleos só são relidos a cada 10 minutos, e os processos e alertas apenas enquanto o respetivo separador está aberto.

## Página inicial

Sem [TrueNAS](./truenas.md), o widget **Carga do servidor** da [página inicial](./painel.md) usa a CPU e a rede da página Glances; sem Glances também, as da página [Host](./host.md).
