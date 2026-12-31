# Ligar o gpu-dashboard

O [gpu-dashboard](https://github.com/KilianMahe/gpu-dashboard) lê as placas gráficas de um servidor Linux (NVIDIA, AMD e Intel) e disponibiliza as suas medições através de uma API REST. O Hubarr mostra-as na página **Placa gráfica** e num widget da página inicial, por exemplo para ver se uma transcodificação usa mesmo a placa. A página está reservada aos administradores e aparece no menu lateral, na secção **Infraestrutura** (em **Mais** no telemóvel), assim que o gpu-dashboard estiver configurado.

## Requisitos

O gpu-dashboard corre no servidor que tem a placa, e o Hubarr tem de conseguir aceder-lhe. Com uma placa NVIDIA:

```yaml
services:
  gpu-dashboard:
    image: ghcr.io/kilianmahe/gpu-dashboard:latest
    restart: unless-stopped
    init: true
    ports:
      - '7090:7090' # aberta à rede, para que o Hubarr consiga aceder
    environment:
      NVIDIA_DRIVER_CAPABILITIES: utility
      GPU_DASHBOARD_PASSWORD: ${GPU_DASHBOARD_PASSWORD} # pelo menos 12 caracteres
      GPU_DASHBOARD_API_KEY: ${GPU_DASHBOARD_API_KEY} # pelo menos 24 caracteres
    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: all
              capabilities: [gpu]
```

O exemplo do projeto só abre a porta no próprio servidor (`127.0.0.1:7090`): abra-a como acima se o Hubarr correr noutro sítio ou noutro contentor. Para as placas AMD e Intel (experimental) e todas as opções, consulte a [documentação do gpu-dashboard](https://github.com/KilianMahe/gpu-dashboard#readme).

## Configuração

Em **Definições → Serviços externos → gpu-dashboard**:

| Campo        | Valor                                                             |
| ------------ | ----------------------------------------------------------------- |
| URL          | Endereço do gpu-dashboard, por exemplo `http://192.168.1.10:7090` |
| Chave da API | O valor de `GPU_DASHBOARD_API_KEY`                                |

**Testar** chama `/api/v1/version` com a chave. O gpu-dashboard aparece então na página [Monitorização](./monitorizacao.md) com a sua versão, e as suas atualizações são verificadas no GitHub.

## A página

Para cada placa, com o nome e o controlador:

- **Utilização**: carga da placa, codificação e descodificação de vídeo (um único motor de vídeo na Intel);
- **Memória de vídeo**: usada, livre e total;
- **Estado**: temperatura (laranja 10 °C abaixo do limiar de alerta, vermelha acima), ventoinha, consumo e frequências.

Uma medição que a placa não fornece não é apresentada, em vez de aparecer como zero: muitas placas de consumo não indicam o consumo, por exemplo.

**Histórico** desenha a utilização, o vídeo, a memória, a temperatura ou o consumo em 24 horas, 7 dias ou 30 dias, para a placa escolhida na lista quando há várias. O Hubarr faz uma medição a cada verificação da monitorização (a cada minuto por predefinição), guarda-a 48 horas, depois calcula a média por hora e guarda-a 30 dias.

A página lê o gpu-dashboard a cada 10 segundos enquanto está aberta (ao ritmo de atualização **Sistema** das definições de apresentação). Quando não é possível ler as medições, indica o motivo: inacessível, chave recusada ou medições paradas há mais de 3 minutos.

## Notificações

Com as [notificações](./notificacoes.md) configuradas, é enviado um **Alerta da placa gráfica** aos administradores quando uma placa se mantém acima do seu limiar de temperatura durante o tempo escolhido. O botão de ajuste da página define o limiar (85 °C por predefinição) e o tempo (10 minutos).

## Página inicial

O widget **Placa gráfica** da [página inicial](./painel.md) mostra as mesmas medições, apenas aos administradores.
