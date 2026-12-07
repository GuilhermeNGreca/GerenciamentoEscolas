# Gestão de Escolas

SaaS para escolas e professores de atividades físicas. As regras do projeto estão em
[`CLAUDE.md`](./CLAUDE.md).

> Este README será completado na Etapa 9 (passo a passo do zero, comandos, estrutura).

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

Logins de teste criados pelo `pnpm db:seed`:

| Quem                         | Área   | Login                      |
| ---------------------------- | ------ | -------------------------- |
| Carla Mendes (dona)          | Painel | `dono@escolaginga.test`    |
| Juliana Prado (professora)   | Painel | `juliana@escolaginga.test` |
| Rafael Moura (professor)     | Painel | `rafael@escolaginga.test`  |
| Patrícia Silva (responsável) | Portal | celular `(35) 91234-0001`  |

### Como o código do portal é entregue (e onde plugar o WhatsApp)

1. O portal chama `supabase.auth.signInWithOtp({ phone })`.
2. O Supabase Auth gera o código e chama o hook **Send SMS** configurado em
   `supabase/config.jsonc` (`auth.hook.send_sms`), que aponta para
   `src/app/api/webhooks/auth/enviar-sms/route.ts`.
3. A rota valida a assinatura do webhook (`SUPABASE_AUTH_SEND_SMS_HOOK_SECRET`) e chama
   `enviarCodigo()` de **`src/lib/auth/enviarCodigo.ts`**.
4. Hoje, em desenvolvimento, o canal é o terminal.

**Para enviar por WhatsApp:** em `src/lib/auth/enviarCodigo.ts`, crie um `CanalDeCodigo` que use o
provedor de `src/lib/whatsapp` (API oficial da Meta, com template de autenticação aprovado) e
devolva-o em `obterCanalDeCodigo()`. Em produção, configure o mesmo hook no painel do Supabase
apontando para a URL pública do app.

> O `supabase/config.jsonc` habilita o Twilio com valores fictícios só porque a CLI do Supabase
> desliga o login por telefone quando nenhum provedor de SMS está habilitado. Com o hook ativo, o
> Twilio nunca é chamado.

Segredos locais: copie `.env.example` → `.env.local` e `supabase/.env.example` → `supabase/.env`,
usando o mesmo valor de `SUPABASE_AUTH_SEND_SMS_HOOK_SECRET` nos dois (gere com
`node -e "console.log('v1,whsec_' + require('crypto').randomBytes(32).toString('base64'))"`).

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
