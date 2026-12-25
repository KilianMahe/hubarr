# Host

A página **Host** mostra os recursos da máquina que executa o Hubarr, lidos diretamente a partir do contentor do Hubarr: nada a configurar, nenhum serviço adicional, nenhum acesso ao Docker. Está reservada aos administradores e aparece no menu lateral, na secção **Infraestrutura** (em **Mais** no telemóvel).

## A página

- **Cabeçalho**: nome do host, versão do kernel e tempo ativo da máquina;
- **CPU**: modelo, anel de utilização média, núcleos e threads, utilização mais elevada, núcleo mais quente quando a máquina expõe temperaturas por núcleo, **carga** em 1, 5 e 15 minutos, e um gráfico de barras com a utilização de cada thread;
- **Memória**: memória total, repartida entre programas, cache e buffers (devolvidos a pedido) e memória livre, e depois a swap utilizada;
- **Hubarr**: CPU do seu contentor (100 % = um núcleo), memória do seu contentor face ao respetivo limite, memória do processo e do seu heap JavaScript, atraso do event loop (média e percentil 99), tamanho da base de dados SQLite e tempo ativo;
- **Volumes**: todos os sistemas de ficheiros montados no contentor (`/data` primeiro, depois as suas pastas multimédia), cada um contado uma só vez mesmo quando está montado várias vezes, com o espaço utilizado, a laranja 10 pontos abaixo do limiar de alerta e a vermelho acima dele;
- **Temperaturas**: os sensores que a máquina expõe (processador, discos NVMe, chipset…), coloridos segundo os seus próprios limiares ou, na falta destes, segundo o alerta de temperatura;
- **Rede**: um cartão por interface, com o seu endereço, o estado da ligação, os débitos atuais de entrada e de saída e a última hora. Um administrador oculta uma interface não utilizada com o seu botão **Ocultar** e volta a mostrá-la a partir das definições da página;
- **Histórico**: CPU (máquina e Hubarr), memória (programas, swap e contentor do Hubarr), temperatura da CPU ou rede em 24 horas, 7 dias ou 30 dias. É feita uma medição em cada verificação da [monitorização](./monitorizacao.md) (a cada minuto por predefinição), guardada 48 horas e depois agregada em médias por hora e guardada 30 dias.

## O que o contentor vê

O Hubarr lê `/proc`, `/sys` e o seu cgroup, que qualquer contentor pode ler. Alguns números dependem da forma como o contentor é iniciado:

- **Rede**: com a rede bridge predefinida, o Hubarr só vê a **sua própria** interface, e a página indica-o. Para acompanhar a rede da máquina, inicie o contentor com `network_mode: host` (Compose) ou `--network host`; as interfaces virtuais do Docker (`veth…`, `br-…`, `docker0`) ficam então de fora.
- **Volumes**: só são listadas as pastas montadas no contentor. Monte as suas pastas multimédia (em só leitura é suficiente) para acompanhar o seu espaço.
- **Temperaturas**: vêm de `/sys/class/hwmon` (ou de `/sys/class/thermal`); uma máquina virtual ou alguns NAS não mostram nenhuma, e a secção fica então oculta.
- **CPU, memória, carga e tempo ativo** são sempre os da máquina.

```yaml
services:
  hubarr:
    image: ghcr.io/kilianmahe/hubarr:latest
    network_mode: host # network of the machine on the Host page
    volumes:
      - hubarr_data:/data
      - /mnt/media:/media:ro # space of the media volume on the Host page
```

## Notificações

Com as [notificações](./notificacoes.md) configuradas, é enviado um **Alerta do host** aos administradores:

- quando a CPU, a memória ou a temperatura da CPU se mantém acima do seu limiar durante o tempo escolhido;
- quando um volume ultrapassa o seu limiar de ocupação (no máximo uma vez a cada 6 horas por volume).

O botão de ajuste da página define os limiares de CPU e de memória (90 % por predefinição), a temperatura da CPU (85 °C), o tempo (10 minutos), o limiar de ocupação de um volume (90 %) e as interfaces de rede apresentadas (as ocultas também saem do total de rede do histórico).

## Página inicial

Sem [TrueNAS](./truenas.md) nem [Glances](./glances.md), o widget **Carga do servidor** da [página inicial](./painel.md) usa o processador e a rede da página Host.
