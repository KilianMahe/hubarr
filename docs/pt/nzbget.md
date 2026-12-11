# Ligar o NZBGet

O Hubarr controla o [NZBGet](https://nzbget.com) através da sua API JSON-RPC, com a mesma página que o SABnzbd. Estes ecrãs estão reservados aos administradores.

## Configurar o serviço

1. No NZBGet, anote o nome de utilizador e a palavra-passe de controlo (_Settings → Security_).
2. No Hubarr, abra **Definições → Serviços → NZBGet**, introduza o **URL** (por exemplo `http://nzbget:6789`), o nome de utilizador e a palavra-passe.
3. **Testar** verifica a ligação; guarde.

## Diferenças em relação ao SABnzbd

A página está descrita no guia do [SABnzbd](./sabnzbd). Para o NZBGet:

- a velocidade é indicada por transferência; o tempo restante é o de toda a fila;
- os motivos de falha do histórico (reparação, descompactação, duplicado…) são traduzidos;
- as categorias propostas ao adicionar vêm da configuração do NZBGet.

## Resolução de problemas

- **401**: nome de utilizador ou palavra-passe errados (a conta "restricted" não pode agir sobre a fila).
