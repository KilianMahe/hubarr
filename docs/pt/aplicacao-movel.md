# Aplicação móvel (PWA)

O Hubarr é uma **aplicação web progressiva**: instale-a no ecrã principal de um telemóvel, tablet ou computador, e passa a abrir em ecrã inteiro, sem barra de endereço, como uma aplicação nativa.

## Requisitos

A instalação exige uma ligação **HTTPS** (ver [Reverse proxy](./reverse-proxy.md)). Em `http://192.168.x.x:7070`, a aplicação continua a funcionar no navegador, mas não pode ser instalada.

## Instalação

- **Android (Chrome, Edge)**: menu ⋮ → **Instalar aplicação** (ou **Adicionar ao ecrã principal**).
- **iPhone e iPad (Safari)**: botão Partilhar → **Adicionar ao ecrã principal**.
- **Computador (Chrome, Edge)**: ícone de instalação à direita da barra de endereço.

## O que fica disponível offline

O service worker guarda a **estrutura** da aplicação (página, scripts, estilos, ícones) para um arranque rápido. Uma nova versão do Hubarr é tida em conta no arranque seguinte.

## Notificações

A aplicação instalada (ou o navegador) pode mostrar as notificações do Hubarr mesmo quando está fechada: ative-as em **Perfil → Notificações**. No iPhone e no iPad, isto só funciona a partir da aplicação adicionada ao ecrã principal. Consulte [Notificações](./notificacoes.md#notificacoes-do-navegador-web-push).

## Apresentação imediata ao reabrir

O navegador guarda também, durante 24 horas, o que viu por último no painel, em Descobrir, no calendário, nas bibliotecas e nas páginas de filmes e de séries. Quando recarrega ou reabre o Hubarr, estes ecrãs mostram esse conteúdo de imediato e depois atualizam-no: uma linha fina no topo do ecrã indica que a atualização está em curso.

- Os registos, as definições, o seu perfil, a atividade e as filas de transferências nunca são guardados: vêm sempre dos seus serviços.
- Esta cópia pertence à sua conta e à versão do Hubarr: é apagada quando termina sessão, quando a sua sessão expira, quando outra conta inicia sessão e quando o Hubarr é atualizado.
- Sem rede, a aplicação abre com este conteúdo, mas não o consegue atualizar.

## Gestos móveis

Os gestos próprios do telemóvel (dock, toque prolongado para selecionar, puxar para atualizar…) estão descritos em [Primeiro arranque](./primeiro-arranque.md#no-telemovel).
