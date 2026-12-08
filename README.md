# Gestão de Escolas

SaaS para **escolas e professores de atividades físicas** (dança, ginástica, pilates, futebol,
beach tennis, corrida, artes marciais) de cidades pequenas e médias. Substitui o WhatsApp e as
planilhas na gestão de alunos, turmas, mensalidades e leads.

| Público           | Onde                                | O que faz                                     |
| ----------------- | ----------------------------------- | --------------------------------------------- |
| Dono/gestor       | `/painel` (web app instalável)      | Alunos, turmas, cobranças, leads, indicadores |
| Professor         | `/painel` (acesso restrito)         | Vê as próprias turmas                         |
| Aluno/responsável | `/portal` (link, sem instalar nada) | Mensalidades, horários e avisos               |
| Público em geral  | `/` e `/e/[slug]`                   | Landing page e mini-site da escola            |

As regras permanentes do projeto (stack, estilo, segurança, LGPD) estão em
[`CLAUDE.md`](./CLAUDE.md). Leia antes de contribuir.

**Stack:** Next.js 16 (App Router) · TypeScript strict · Mantine 9 + CSS Modules · Zod ·
Supabase (PostgreSQL + Auth) · Drizzle ORM · Serwist (PWA) · Vitest · Playwright.

## Pré-requisitos

| Ferramenta                                                        | Versão usada | Observação                                                     |
| ----------------------------------------------------------------- | ------------ | -------------------------------------------------------------- |
| [Node.js](https://nodejs.org)                                     | 26 LTS       |                                                                |
| [pnpm](https://pnpm.io)                                           | 12           | `npm install -g pnpm` (o Node 26 não traz o corepack)          |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) | 4.x          | Precisa estar **aberto**: o Supabase local roda em contêineres |
| Git                                                               | 2.x          |                                                                |

A CLI do Supabase **não** precisa ser instalada: ela vem como dependência do projeto
(`pnpm exec supabase …`).

## Rodando do zero

### 1. Instalar as dependências

```bash
git clone <url-do-repositório> && cd ProjetoEscolas
pnpm install
```

### 2. Criar os segredos do Supabase local

O login do portal usa um hook assinado com um segredo. Gere um:

```bash
node -e "console.log('v1,whsec_' + require('crypto').randomBytes(32).toString('base64'))"
```

Copie `supabase/.env.example` para `supabase/.env` e cole o valor em
`SUPABASE_AUTH_SEND_SMS_HOOK_SECRET`. Faça isso **antes** de subir o Supabase, porque a CLI lê
esse arquivo ao iniciar.

### 3. Subir o Supabase local

```bash
pnpm exec supabase start
```

Na primeira vez, as imagens Docker são baixadas, o que leva alguns minutos. No fim, a CLI mostra
as URLs e as chaves. Para vê-las de novo: `pnpm exec supabase status`.

| Serviço                     | Endereço                                                  |
| --------------------------- | --------------------------------------------------------- |
| API                         | <http://127.0.0.1:54321>                                  |
| Banco (PostgreSQL)          | `postgresql://postgres:postgres@127.0.0.1:54322/postgres` |
| Studio (visualizar o banco) | <http://127.0.0.1:54323>                                  |
| Mailpit (e-mails enviados)  | <http://127.0.0.1:54324>                                  |

### 4. Preencher o `.env.local`

Copie `.env.example` para `.env.local` e preencha:

| Variável                                    | De onde vem                                                                                    |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`                  | `API_URL` do `supabase status` (`http://127.0.0.1:54321`)                                      |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`             | `ANON_KEY` do `supabase status`                                                                |
| `SUPABASE_SERVICE_ROLE_KEY`                 | `SERVICE_ROLE_KEY` do `supabase status` (só servidor)                                          |
| `DATABASE_URL`                              | `DB_URL` do `supabase status`                                                                  |
| `NEXT_PUBLIC_APP_URL`                       | `http://localhost:3000`                                                                        |
| `SUPABASE_AUTH_SEND_SMS_HOOK_SECRET`        | O **mesmo** valor do passo 2                                                                   |
| `PAGAMENTOS_PROVEDOR` / `WHATSAPP_PROVEDOR` | `fake`                                                                                         |
| `PAGAMENTOS_WEBHOOK_TOKEN`                  | Um valor aleatório: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |

> Dica: `pnpm exec supabase status -o env` imprime as variáveis prontas para copiar.

### 5. Criar as tabelas e as políticas de segurança (RLS)

```bash
pnpm db:migrate
```

As migrações ficam em `src/db/migrations/` e criam as 14 tabelas, os gatilhos de
`atualizado_em`, as políticas de RLS e as restrições de privilégio.

### 6. Popular com dados de exemplo

```bash
pnpm db:seed
```

Cria a **Escola Ginga** (Pouso Alegre/MG) com 25 alunos, 5 turmas, mensalidades, presenças, leads
e avisos. Só roda contra um banco local e pode ser repetido: ele apaga e recria os dados da escola
de exemplo.

### 7. Rodar o projeto

```bash
pnpm dev
```

Abra <http://localhost:3000>. Use a porta **3000**: o hook de SMS do Supabase local aponta para ela.

## Logins de teste

O login é sem senha, com um código de 6 números.

| Quem                         | Área                           | Login                      | Onde chega o código               |
| ---------------------------- | ------------------------------ | -------------------------- | --------------------------------- |
| Carla Mendes (dona)          | <http://localhost:3000/painel> | `dono@escolaginga.test`    | Mailpit: <http://127.0.0.1:54324> |
| Juliana Prado (professora)   | `/painel`                      | `juliana@escolaginga.test` | Mailpit                           |
| Rafael Moura (professor)     | `/painel`                      | `rafael@escolaginga.test`  | Mailpit                           |
| Patrícia Silva (responsável) | <http://localhost:3000/portal> | celular `(35) 91234-0001`  | Terminal do `pnpm dev`            |

No terminal, o código do portal aparece numa linha como
`[código de acesso] celular final 0001 → 123456`.

## Comandos

| Comando                             | O que faz                                                                                                   |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `pnpm dev`                          | Servidor de desenvolvimento em <http://localhost:3000>                                                      |
| `pnpm build` / `pnpm start`         | Build de produção e servidor de produção (necessário para testar o PWA)                                     |
| `pnpm lint`                         | ESLint                                                                                                      |
| `pnpm typecheck`                    | Gera os tipos das rotas e roda o TypeScript                                                                 |
| `pnpm format` / `pnpm format:check` | Prettier (formatar / só conferir)                                                                           |
| `pnpm test`                         | Testes unitários (Vitest), sem banco                                                                        |
| `pnpm test:db`                      | Testes contra o banco local: isolamento entre escolas (RLS), consultas e webhook. Rode `pnpm db:seed` antes |
| `pnpm test:e2e`                     | Testes ponta a ponta (Playwright). Veja abaixo                                                              |
| `pnpm db:generate`                  | Gera uma migração a partir de mudanças em `src/db/schema/`                                                  |
| `pnpm db:migrate`                   | Aplica as migrações pendentes                                                                               |
| `pnpm db:seed`                      | Recria os dados de exemplo                                                                                  |
| `pnpm db:studio`                    | Drizzle Studio para navegar no banco                                                                        |
| `pnpm exec supabase start` / `stop` | Sobe / para o Supabase local                                                                                |

### Testes ponta a ponta (Playwright)

Na primeira vez, baixe o navegador: `pnpm exec playwright install chromium`.

Precisam do Supabase local rodando e do seed aplicado. **Pare o seu `pnpm dev` antes**: o
Playwright sobe o próprio servidor na porta 3000 e lê dele o código de acesso do portal. Os testes
(em `e2e/`, numa tela de celular):

1. o dono faz login e vê a lista de alunos;
2. a responsável faz login e vê as mensalidades;
3. a responsável tenta abrir `/painel` e é bloqueada.
4. o dono cadastra um aluno com responsável novo, matricula, pausa e reativa, e esse responsável
   entra no portal e vê o horário do aluno (os dados criados são apagados no fim).
5. o dono cria uma turma com modalidade nova e horário (com aviso de conflito do professor),
   matricula um aluno nela e não consegue desativá-la com aluno matriculado;
6. o professor vê só as próprias turmas, sem editar, e não abre turma de outro professor.
7. o dono gera as mensalidades do mês seguinte, registra um pagamento em Pix e o responsável
   vê a mensalidade como paga no portal (as cobranças criadas são apagadas no fim).
8. um visitante pede aula experimental no mini-site (360px); o dono agenda a aula e converte
   o lead em aluno (lead, aluno, responsável e conta são apagados no fim).
9. o dono e o professor publicam avisos; a responsável vê só os das turmas dos filhos
   (os avisos criados são apagados no fim).
10. o professor faz a chamada de hoje no celular, marca uma falta e vê a frequência na ficha
    da turma (a chamada criada é apagada no fim).
11. o dono muda o WhatsApp da escola (confere no mini-site), cria um plano (confere na matrícula) e
    adiciona uma professora, que entra com o código do e-mail (tudo é desfeito no fim).
12. o responsável gera o Pix no portal, o dono simula o pagamento pelo provedor de teste e envia os
    lembretes de hoje (tudo é desfeito no fim).
13. uma escola nova se cadastra pela landing (código no e-mail), cai no painel com os primeiros
    passos e já tem plano e mini-site (a escola criada é apagada no fim).
14. o dono arquiva um aluno, encontra em "Ver arquivados", reativa e matricula de novo (o aluno
    do teste é criado e apagado pelo próprio teste).

Se algum falhar, o relatório fica em `playwright-report/` (`pnpm exec playwright show-report`).

## Homologação (servidor de testes publicado)

Uma cópia do sistema na internet, só para testes: Vercel (site) + Supabase (banco e login), nos
planos gratuitos. Com `AMBIENTE=homologacao`, pagamentos, WhatsApp e o código do portal continuam
simulados, e todas as telas mostram a faixa "Ambiente de testes". **Use só dados fictícios.**

Sem `AMBIENTE=homologacao`, um build de produção recusa os serviços simulados: eles nunca vão
para a produção por engano.

### 1. Supabase

1. Crie um projeto na região **South America (São Paulo)** e guarde a senha do banco.
2. **Project Settings → API Keys:** copie a URL do projeto, a chave pública (`anon` ou
   _publishable_) e a chave secreta (`service_role` ou _secret_).
3. **Connect:** copie duas strings de conexão, trocando `[YOUR-PASSWORD]` pela senha do banco:
   - _Transaction pooler_ (porta 6543): vai para a Vercel;
   - _Session pooler_ (porta 5432): para criar as tabelas a partir do seu computador.
4. **Authentication → URL Configuration:** _Site URL_ = `https://<projeto>.vercel.app` e, em
   _Redirect URLs_, `https://<projeto>.vercel.app/**`.
5. **E-mails de login:** no Supabase hospedado, os modelos de e-mail só podem ser editados com SMTP
   próprio. Sem ele, o e-mail padrão traz um **link**, não o código; por isso a homologação usa
   `LOGIN_POR_EMAIL=link`: a pessoa toca no link e entra, **no mesmo aparelho e navegador** em que
   pediu (o link volta para `/auth/confirmar`). Com SMTP próprio, cole nos modelos **Magic link** e
   **Confirm signup** o conteúdo de `supabase/templates/codigo-acesso.html` e tire o
   `LOGIN_POR_EMAIL` para voltar ao código de 6 números.
6. **Authentication → Hooks → Send SMS hook (HTTPS):** URL
   `https://<projeto>.vercel.app/api/webhooks/auth/enviar-sms`. Gere o segredo e guarde para a
   Vercel. Depois, em **Sign In / Providers**, ligue o **Phone**.
7. O e-mail gratuito do Supabase só chega aos e-mails da **equipe da organização** e tem limite
   baixo por hora. Para testar como professor, convide um segundo e-mail seu em
   **Organization → Team**.

### 2. Criar as tabelas no banco de homologação

Crie o arquivo `.env.homologacao` (fica fora do Git, como o `.env.local`) com a string do
_Session pooler_:

```
DATABASE_URL=postgresql://postgres.<ref>:<senha>@aws-0-sa-east-1.pooler.supabase.com:5432/postgres
```

e rode:

```bash
pnpm db:migrate:homologacao
```

Não rode o `pnpm db:seed` na homologação: comece pelo "Criar minha escola", com o seu e-mail.

### 3. Vercel

Importe o repositório do GitHub. Em **Settings → Environment Variables** (ambiente _Production_):

| Variável                             | Valor                                              |
| ------------------------------------ | -------------------------------------------------- |
| `AMBIENTE`                           | `homologacao`                                      |
| `NEXT_PUBLIC_APP_URL`                | `https://<projeto>.vercel.app`                     |
| `NEXT_PUBLIC_SUPABASE_URL`           | URL do projeto Supabase                            |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`      | chave pública (`anon` / _publishable_)             |
| `SUPABASE_SERVICE_ROLE_KEY`          | chave secreta (`service_role` / _secret_)          |
| `DATABASE_URL`                       | string do _Transaction pooler_ (porta 6543)        |
| `SUPABASE_AUTH_SEND_SMS_HOOK_SECRET` | segredo do hook (`v1,whsec_...`)                   |
| `LOGIN_POR_EMAIL`                    | `link` (ver o item 5 do Supabase)                  |
| `PAGAMENTOS_PROVEDOR`                | `fake`                                             |
| `PAGAMENTOS_WEBHOOK_TOKEN`           | texto aleatório longo                              |
| `WHATSAPP_PROVEDOR`                  | `fake`                                             |
| `ENABLE_EXPERIMENTAL_COREPACK`       | `1` (faz a Vercel usar o pnpm do `packageManager`) |

As funções rodam em `iad1` (Washington, `vercel.json`), perto do banco de homologação (`us-east-1`): as telas fazem várias consultas, então o servidor deve ficar na mesma região do banco. Na produção, banco e funções em São Paulo (`sa-east-1` e `gru1`). Mudou alguma variável? Faça um novo deploy
(**Deployments → Redeploy**), porque as `NEXT_PUBLIC_*` entram no build.

### 4. Onde ver o que é simulado

- **Código do portal (celular):** Vercel → **Logs**, linha `[código de acesso]`.
- **Lembretes de WhatsApp:** Vercel → **Logs**, linha `[whatsapp:fake]`.
- **Pix e boleto:** na tela; confirme com **Simular pagamento (teste)**.

## Estrutura de pastas

```
src/
├── app/
│   ├── (site)/              landing (/) e mini-site da escola (/e/[slug])
│   ├── painel/              área do dono/professor (PWA): entrar/ e (logado)/
│   ├── portal/              área do aluno/responsável: entrar/ e (logado)/
│   ├── api/webhooks/        hook de SMS do Supabase Auth e webhook de pagamentos
│   ├── serwist/ + sw.ts     service worker do PWA
│   └── layout.tsx           MantineProvider + tema
├── components/
│   ├── layout/              PainelShell, PortalShell
│   └── ui/                  componentes genéricos (StatCard, EmConstrucao)
├── features/<domínio>/      telas, consultas, ações e schemas de cada domínio
│                            (alunos, auth, cobrancas, escolas, indicadores, matriculas, turmas)
├── db/
│   ├── schema/              tabelas do Drizzle
│   ├── migrations/          SQL gerado e migrações de RLS/privilégios
│   ├── rls.ts               executarComRls: consultas com as permissões do usuário
│   └── seed.ts
├── lib/
│   ├── supabase/            clients de servidor, navegador e proxy
│   ├── auth/                sessão, permissões, envio do código de acesso
│   ├── pagamentos/          interface + provedor fake (Asaas no futuro)
│   ├── whatsapp/            interface + provedor fake (Meta no futuro)
│   └── format.ts, datas.ts  moeda, datas no fuso de São Paulo, telefone, CPF
├── theme/                   tema do Mantine e CSS global mínimo
└── proxy.ts                 protege /painel e /portal (o antigo middleware.ts)
e2e/                         testes Playwright
supabase/                    config.jsonc e template de e-mail do Supabase local
scripts/                     gerar-icones.mjs (ícones do PWA)
```

## Segurança dos dados

- Toda tabela de negócio tem `escola_id` e **RLS** ativado. As consultas das telas rodam com as
  permissões do usuário logado (`consultarComoUsuario` → `executarComRls`), então o banco
  bloqueia o acesso a outra escola mesmo que o código erre.
- O dono e o gestor veem a escola toda. O professor vê só as próprias turmas e os alunos delas. O
  responsável vê só os próprios dependentes, mensalidades e avisos.
- Não existe política de `DELETE`: registros de negócio são arquivados (`arquivado_em`).
- Dinheiro em centavos (`integer`). Datas em `timestamptz`, exibidas no fuso de São Paulo.
- LGPD: CPF, telefone e e-mail não aparecem em logs, URLs nem mensagens de erro (o log de
  argumentos de server actions do Next está desligado em `next.config.ts`).

## Onde plugar o Asaas e o WhatsApp

| Integração                     | Arquivo                                    | O que fazer                                                                                                     |
| ------------------------------ | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| Pagamentos (Asaas)             | `src/lib/pagamentos/asaas.ts`              | Implementar `ProvedorPagamentos` (o passo a passo está no arquivo) e registrar em `src/lib/pagamentos/index.ts` |
| Webhook do Asaas               | `src/app/api/webhooks/pagamentos/route.ts` | Já pronto: muda só o cabeçalho do token e a tradução dos eventos, que ficam no provedor                         |
| WhatsApp (API oficial da Meta) | `src/lib/whatsapp/index.ts`                | Criar `meta.ts` com `ProvedorWhatsApp` e registrar no `index.ts`                                                |
| Código de acesso por WhatsApp  | `src/lib/auth/enviarCodigo.ts`             | Trocar o canal do terminal pelo exemplo comentado no arquivo                                                    |

Os detalhes de cada integração estão nas seções abaixo.

## Autenticação

| Área               | Login                                          | Onde fica                            |
| ------------------ | ---------------------------------------------- | ------------------------------------ |
| Painel (`/painel`) | E-mail + código de 6 números (OTP do Supabase) | `features/auth`, `app/painel/entrar` |
| Portal (`/portal`) | Celular + código de 6 números                  | `features/auth`, `app/portal/entrar` |

- `src/proxy.ts` (no Next 16, o antigo `middleware.ts` se chama `proxy.ts`) protege as rotas:
  `/painel/**` exige vínculo em `membros_escola`; `/portal/**` exige vínculo com um responsável ou
  aluno. Os layouts das áreas logadas verificam de novo no servidor.
- Helpers de sessão: `src/lib/auth/sessao.ts` (`obterUsuarioAtual`, `obterEscolaAtual`,
  `exigirPapel`).

### Ambiente local

- **Painel:** o e-mail com o código chega no Mailpit: <http://127.0.0.1:54324>.
- **Portal:** o código aparece no terminal do `pnpm dev`, numa linha como
  `[código de acesso] celular final 0001 → 123456`.

Os logins de teste estão na seção [Logins de teste](#logins-de-teste).

### Como o código do portal é entregue (e onde plugar o WhatsApp)

1. O portal chama `supabase.auth.signInWithOtp({ phone })`.
2. O Supabase Auth gera o código e chama o hook **Send SMS** configurado em
   `supabase/config.jsonc` (`auth.hook.send_sms`), que aponta para
   `src/app/api/webhooks/auth/enviar-sms/route.ts`.
3. A rota valida a assinatura do webhook (`SUPABASE_AUTH_SEND_SMS_HOOK_SECRET`) e chama
   `enviarCodigo()` de **`src/lib/auth/enviarCodigo.ts`**.
4. Hoje, em desenvolvimento, o canal é o terminal.

**Para enviar por WhatsApp:** em `src/lib/auth/enviarCodigo.ts`, use o exemplo comentado de canal
que chama o `ProvedorWhatsApp` (API oficial da Meta, com template de autenticação aprovado) e
devolva-o em `obterCanalDeCodigo()`. Em produção, configure o mesmo hook no painel do Supabase
apontando para a URL pública do app.

> O `supabase/config.jsonc` habilita o Twilio com valores fictícios só porque a CLI do Supabase
> desliga o login por telefone quando nenhum provedor de SMS está habilitado. Com o hook ativo, o
> Twilio nunca é chamado.

Os segredos locais estão descritos em [Rodando do zero](#rodando-do-zero) (passos 2 e 4).

## PWA do painel

O `/painel` é um web app instalável. O portal e o site **não** oferecem instalação.

- Manifesto: `public/manifest.webmanifest` (escopo e `start_url` em `/painel`).
- Ícones: `public/icons/` (placeholders gerados por `node scripts/gerar-icones.mjs`).
- Service worker: `src/app/sw.ts`, compilado pelo Serwist e servido em `/serwist/sw.js`
  (`src/app/serwist/[path]/route.ts`). O escopo `/painel` é liberado pelo cabeçalho
  `Service-Worker-Allowed` no `next.config.ts`.
- Cache: só arquivos estáticos (JS, CSS, fontes, ícones). Páginas, dados das telas, server
  actions e `/api` nunca são guardados, porque têm dados pessoais.
- Os metadados de PWA (manifest, `theme-color`, `apple-touch-icon`) ficam só em
  `src/app/painel/layout.tsx`.

O service worker fica **desligado no `pnpm dev`** para não servir JavaScript antigo durante o
desenvolvimento. Para testar a instalação, use o build de produção:

```bash
pnpm build
pnpm start
```

### No Chrome do computador

1. Abra <http://localhost:3000/painel>.
2. Clique no ícone de instalar na barra de endereço (ou menu ⋮ → **Transmitir, salvar e
   compartilhar** → **Instalar página como app**).
3. Para conferir: DevTools (F12) → **Application** → **Manifest** (seção _Installability_ sem
   erros) e **Service workers** (escopo `http://localhost:3000/painel`).

> O Lighthouse removeu a categoria PWA na versão 12; a verificação de instalação agora fica na
> aba **Application** do DevTools.

### No celular

O navegador do celular só instala apps servidos por **HTTPS** (o `localhost` só vale no próprio
computador). Duas opções:

- **Android (Chrome), pelo cabo USB:** ative a depuração USB, abra `chrome://inspect/#devices` no
  computador, use **Port forwarding** de `3000` para `localhost:3000` e abra
  `http://localhost:3000/painel` no celular. Menu ⋮ → **Instalar app**.
- **Android ou iPhone, por um túnel HTTPS** (ex.: Cloudflare Tunnel ou ngrok apontando para a
  porta 3000): abra a URL `https://…/painel`. No Android, menu ⋮ → **Instalar app**; no iPhone
  (Safari), **Compartilhar** → **Adicionar à Tela de Início**.

## Integrações (pagamentos e WhatsApp)

As duas integrações ficam atrás de **interfaces**. Hoje só existem implementações **fake**, que
não chamam nenhuma API real e se recusam a rodar em produção.

### Pagamentos (`src/lib/pagamentos/`)

- `tipos.ts`: interface `ProvedorPagamentos` (criar cliente, criar/consultar/cancelar cobrança e
  traduzir o webhook). Valores sempre em **centavos**.
- `fake.ts`: guarda tudo em memória, gera um Pix "copia e cola" no formato BR Code com chave
  inexistente e tem `simularPagamento(idExterno)`, que devolve o corpo do webhook.
- `asaas.ts`: vazio, com o passo a passo para implementar o Asaas.
- `index.ts`: `obterProvedorPagamentos()`, escolhido por `PAGAMENTOS_PROVEDOR`.

**Webhook:** `POST /api/webhooks/pagamentos`, com o token `PAGAMENTOS_WEBHOOK_TOKEN` no cabeçalho
`x-webhook-token` (no Asaas será `asaas-access-token`). Ele localiza a cobrança pelo `id_externo`
e é idempotente: um reenvio responde `ja_processada` sem alterar nada.

| Evento                 | Muda a cobrança de → para                             |
| ---------------------- | ----------------------------------------------------- |
| `pagamento_confirmado` | pendente/atrasada → paga (grava `pago_em` e `metodo`) |
| `cobranca_vencida`     | pendente → atrasada                                   |
| `cobranca_cancelada`   | pendente/atrasada → cancelada                         |

Para testar à mão, com o `pnpm dev` rodando e uma cobrança com `id_externo = 'pay_fake_teste'`:

```bash
curl -X POST http://localhost:3000/api/webhooks/pagamentos \
  -H "x-webhook-token: <PAGAMENTOS_WEBHOOK_TOKEN do .env.local>" \
  -d '{"evento":"pagamento_confirmado","idExterno":"pay_fake_teste","pagoEm":"2026-12-08T13:00:00Z","metodo":"pix"}'
```

### WhatsApp (`src/lib/whatsapp/`)

- `tipos.ts`: interface `ProvedorWhatsApp` (mensagem de texto ou de template aprovado).
- `fake.ts`: não envia nada; registra no console só os 4 últimos dígitos do telefone.
- `index.ts`: `obterProvedorWhatsApp()`, com o passo a passo para plugar a **API oficial da Meta**.
  APIs não oficiais são proibidas no projeto.

O código de acesso do portal continua aparecendo no terminal (`src/lib/auth/enviarCodigo.ts`),
que tem o exemplo de canal que usa o `ProvedorWhatsApp` quando a Meta estiver configurada.
