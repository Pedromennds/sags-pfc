# SAGS — Sistema de Alocação e Gerenciamento de Salas (front-end React)

Este é o front-end do SAGS, o sistema que desenvolvi no meu TCC (PFC) para organizar a reserva de salas dos Blocos Didáticos I e II da UFCAT, campus Catalão. É uma aplicação web em React, instalável como PWA, que conversa com a API do backend (`sags-backend`, feito em Django REST Framework).

A ideia do sistema é substituir o controle informal de salas (planilhas, conversa por mensagem etc.) por um lugar único onde o professor consulta as salas, vê os horários livres e pede a reserva, e onde a coordenação aprova, recusa e acompanha tudo.

## Pré-requisitos

- Node.js (uma versão recente, que rode o Vite 8)
- npm
- O backend do SAGS rodando localmente (por padrão em `http://127.0.0.1:8000`)

## Como rodar

1. Instale as dependências:

   ```bash
   npm install
   ```

2. Crie o arquivo `.env` a partir do exemplo:

   ```bash
   cp .env.example .env
   ```

   Ele só tem uma variável, o endereço da API. Se o seu `runserver` do Django usar outra porta, ajuste aqui:

   ```
   VITE_API_URL=http://127.0.0.1:8000/api
   ```

   Se a variável não for definida, o front usa `http://127.0.0.1:8000/api` como padrão.

3. Suba o servidor de desenvolvimento:

   ```bash
   npm run dev
   ```

   e abra http://localhost:5173

### Outros scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento do Vite |
| `npm run build` | Gera a build de produção na pasta `dist` (já com o service worker do PWA) |
| `npm run preview` | Serve a build de produção localmente para testar |
| `npm run lint` | Roda o oxlint no projeto |

## O que o sistema faz

Tudo vem do backend: não há mais dados fictícios no front. A tela que cada pessoa enxerga depende das permissões do usuário.

### Para qualquer usuário logado

- **Login e troca de senha** — autenticação por e-mail e senha, com token. Quando o usuário é criado com uma senha inicial, o sistema obriga a troca no primeiro acesso (`/trocar-senha`). A sessão fica salva no `localStorage` e é restaurada ao recarregar a página.
- **Painel** — resumo das reservas e dos blocos didáticos.
- **Salas** — listagem com busca, filtro por bloco e por status.
- **Detalhe da sala** — grade de horários da sala com os slots oficiais; dá para escolher um horário livre e confirmar a reserva em um modal. A grade também pode ser exportada em PDF.
- **Minhas reservas** — lista das reservas do próprio usuário, com filtro por status e cancelamento (com motivo).
- **Perfil** — dados do usuário logado.

### Para quem tem permissão administrativa

Os itens abaixo só aparecem no menu, e só abrem pela URL, para quem tem a permissão correspondente (a checagem é feita pelo componente `RequirePermissao`).

| Tela | Rota | Permissão |
| --- | --- | --- |
| Solicitações (aprovar/recusar reservas pendentes) | `/solicitacoes` | `aprovar` |
| Gerenciar salas | `/administracao/salas` | `gerenciar_salas` |
| Blocos didáticos | `/administracao/blocos` | `gerenciar_salas` |
| Grade fixa do semestre | `/administracao/grade-fixa` | `gerenciar_grade_fixa` |
| Usuários e papéis | `/administracao/usuarios` | `gerenciar_usuarios` |
| Calendário (feriados, recessos e outras exceções) | `/administracao/calendario` | `gerenciar_calendario` |
| Auditoria (histórico das ações no sistema) | `/administracao/auditoria` | `ver_auditoria` |

Na gestão de usuários dá para criar, editar papel e permissões, e desativar usuários (informando o motivo). A recusa e o cancelamento de reservas também pedem motivo, que fica registrado.

## Como o front fala com o backend

Toda a comunicação passa por [src/lib/api.js](src/lib/api.js). Escolhi usar o `fetch` nativo em vez do axios de propósito: um dos pontos que comparo no TCC é o tamanho do bundle, e o `fetch` já resolve tudo o que preciso.

- O token é guardado no `localStorage` (chave `sags:token`) e enviado no header `Authorization: Token <token>`.
- Erros do DRF (`{campo: ["erro"]}`, `{detail: "erro"}`) são convertidos em um `ApiError` com uma mensagem legível para mostrar na tela.
- Os recursos ficam agrupados em objetos: `auth`, `usuariosApi`, `permissoesApi`, `blocosApi`, `salasApi`, `horariosApi`, `excecoesCalendarioApi`, `reservasApi` e `auditoriaApi`.

O estado global fica em três contextos em [src/context/](src/context): `AuthContext` (usuário e permissões), `ToastContext` (avisos na tela) e `UiContext`.

## Stack

- React 19 + Vite
- React Router (rotas protegidas por permissão)
- vite-plugin-pwa (manifest + service worker, com atualização automática)
- jsPDF + jspdf-autotable para exportar PDFs
- lucide-react para os ícones
- CSS puro com variáveis de tema (`src/styles/tokens.css`), sem framework de UI
- oxlint para lint

## Estrutura do projeto

```
src/
  components/
    admin/        → layout e seletor de seção da área administrativa
    layout/       → AppShell, TopNav, MobileNav, UserMenu, RequirePermissao e navConfig.js (menu)
    ui/           → componentes reutilizáveis (ex.: ConfirmDialog)
  context/        → AuthContext, ToastContext, UiContext
  lib/            → api.js (cliente da API), exportGradePdf.js, pdfTema.js, tempoUtil.js
  pages/          → uma tela por arquivo, cada uma com seu .css
  styles/         → tokens.css (paleta, tipografia, espaçamento) e global.css
public/           → ícones do PWA, favicon e fontes Poppins
```

O menu principal (abas no topo no desktop, navegação própria no mobile) e as seções administrativas são definidos em [src/components/layout/navConfig.js](src/components/layout/navConfig.js), filtrados pelas permissões do usuário.

## PWA

O app tem manifest e service worker (configurados no [vite.config.js](vite.config.js)), então pode ser instalado no celular ou no computador. O service worker só é gerado na build de produção, então para testar a instalação use `npm run build` e `npm run preview`. O layout foi pensado para funcionar bem no celular.

## Visual

- Cores principais: laranja `#FF6F0E` (tema do PWA) e fundo claro `#F1F1F1`, seguindo a identidade da UFCAT. A paleta completa está em `src/styles/tokens.css`.
- Tipografia: Poppins, servida localmente a partir de `public/fonts`.
