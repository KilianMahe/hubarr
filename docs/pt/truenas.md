# Ligar o TrueNAS

O Hubarr acompanha o seu servidor [TrueNAS SCALE](https://www.truenas.com/truenas-scale/): CPU, memória e temperatura, pools ZFS e os seus discos, alertas ativos, e notifica-o quando algo corre mal. São suportadas as versões **24.10 e posteriores** do TrueNAS.

## Configurar o serviço

1. No TrueNAS, crie uma chave de API: **menu do utilizador (canto superior direito) → API Keys → Add**. Copie a chave (`1-…`), que só é mostrada uma vez.
2. No Hubarr, abra **Definições → Serviços → TrueNAS** e introduza:
   - o **URL** da interface web do TrueNAS, **em https** (por exemplo `https://truenas.local`);
   - a **chave de API**;
   - com o TrueNAS 25.04 e posterior, o **utilizador da chave** (a conta TrueNAS à qual a chave pertence). Pode ficar vazio com a 24.10.
3. O TrueNAS utiliza por predefinição um certificado autoassinado: marque **Aceitar um certificado autoassinado**. A ligação continua encriptada, mas o certificado não é verificado, por isso reserve esta opção para a sua rede local.
4. **Testar** verifica a ligação; guarde.

::: warning Utilize https
O TrueNAS revoga uma chave de API recebida sem encriptação. Com um endereço `http://`, o Hubarr mostra um aviso nas definições e na página TrueNAS: mude para `https://`.
:::

O Hubarr comunica com o TrueNAS através da sua API WebSocket. Tenta primeiro a API do TrueNAS 25.04 e posterior (`/api/current`) e, se necessário, recorre automaticamente à API antiga da 24.10 (`/websocket`). A ligação mantém-se aberta e volta a abrir após um corte (após 1 segundo, depois com intervalos cada vez maiores até um minuto). Quando atualiza o TrueNAS, não é preciso alterar nada no Hubarr.

## A página

O **TrueNAS** aparece no menu lateral, na secção **Infraestrutura**. A página mostra:

- **Cabeçalho**: nome do servidor, versão do TrueNAS, tempo ativo (e **API antiga (24.10)** quando é essa a utilizada);
- **CPU**: modelo, anel de utilização média, núcleos e threads, utilização mais elevada (e quantas threads a atingem), núcleo mais quente, e um gráfico de barras com a utilização de cada thread e a temperatura de cada núcleo;
- **Memória**: memória total, repartida entre memória livre, a cache ZFS (devolvida a pedido) e os serviços;
- **Rede**: um cartão por interface, com o seu endereço IPv4, o estado da ligação, os débitos atuais de entrada e de saída e a última hora (um ponto a cada 30 segundos). Um administrador oculta uma interface não utilizada com o seu botão **Ocultar**, e volta a mostrá-la a partir das definições da página;
- **Pools**: um cartão por pool, com o seu estado, anel do espaço utilizado, topologia dos dados (por exemplo **2 × RAIDZ1 · 3 discos por vdev**), capacidade útil e espaço livre (do dataset raiz do pool, paridade excluída, como no TrueNAS), último scrub e a sua duração (ou o scrub ou resilver em curso), e depois os discos com erros, os vdevs de dados, as caches, os registos, as reservas e os discos;
- **Histórico**: CPU, memória (cache ZFS, serviços e total utilizado, em tamanhos de memória), temperatura, rede (débitos de entrada e de saída de todas as interfaces) ou discos (leitura e escrita totais de todos os discos) nas últimas 24 horas ou 7 dias, num gráfico de área. É recolhida uma medida em cada verificação da [monitorização](./monitorizacao.md) (a cada minuto por predefinição), guardada durante 7 dias;
- **Discos**: todos os discos com o seu tipo (HDD e velocidade de rotação, SSD), modelo, número de série, tamanho, pool, temperatura (laranja e depois vermelho acima de 45 / 55 °C para um disco rígido, 60 / 70 °C para um SSD; desconhecida para um disco em repouso) e o seu estado e erros no respetivo pool. Uma tabela num computador, um cartão por disco em telemóvel; atualizado no máximo uma vez por minuto;
- **Alertas**: os alertas ativos do TrueNAS, dos mais graves para os menos graves (os alertas descartados ficam de fora). Um administrador descarta um alerta com o seu botão **Descartar alerta** (a cruz), como no TrueNAS; **Anular** na mensagem que se segue repõe-no. Os alertas que o TrueNAS não permite descartar não têm botão. Descartar exige uma chave de API com permissão para alterar alertas (por exemplo, uma chave de uma conta de administrador completo); caso contrário, o Hubarr indica-o e nada muda.

A página respeita os direitos da conta sobre o TrueNAS (**Definições → Utilizadores**).

## Monitorização e notificações

O TrueNAS faz parte da [monitorização](./monitorizacao.md): estado, latência, versão instalada, disponibilidade e **atualização disponível** quando o TrueNAS propõe uma.

Com as [notificações](./notificacoes.md) configuradas, é enviado um **Alerta TrueNAS**:

- quando um pool deixa de estar saudável (degradado, com falha…);
- para cada alerta crítico do TrueNAS (critical, alert, emergency);
- quando a CPU ou a memória se mantém acima do seu limiar durante o tempo escolhido.

Um alerta crítico e um estado de pool são notificados **uma única vez**, quando aparecem: sem lembretes enquanto duram, mesmo depois de o Hubarr reiniciar. Um pool que volta a estar saudável, ou um alerta resolvido ou descartado (no Hubarr ou no TrueNAS), é esquecido: é notificado de novo se voltar, tal como um pool que muda de estado (degradado e depois com falha).

O botão de ajustes da página (administradores) define os limiares da CPU e da memória (90 % por predefinição), o tempo (10 minutos por predefinição) e as interfaces de rede mostradas (as ocultas saem também do total de rede do histórico).

## Resolução de problemas

- **"O TrueNAS não responde"**: verifique o endereço e se a interface web está acessível a partir do contentor do Hubarr. Com `https`, um certificado autoassinado exige **Aceitar um certificado autoassinado**.
- **"A chave de API do TrueNAS não tem permissão para descartar alertas"**: a chave consegue ler o TrueNAS, mas não alterar os alertas; utilize uma chave de uma conta com acesso de escrita aos alertas.
- **"Chave de API recusada"**: a chave foi revogada (utilizada por `http`?) ou foi mal introduzida; com o TrueNAS 25.04 e posterior, preencha o utilizador da chave.
