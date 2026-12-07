# CLAUDE.md — Regras permanentes do projeto

Este arquivo descreve as regras do projeto. Leia-o inteiro antes de qualquer tarefa e siga-o em todas as sessões.

## 1. Sobre o produto

SaaS vertical para **escolas e professores de atividades físicas** (dança, ginástica artística, pilates, futebol, beach tennis, corrida, artes marciais) de cidades pequenas e médias do Brasil. Hoje essas escolas gerenciam tudo por WhatsApp e planilhas.

O produto tem três públicos:

| Público | Onde acessa | O que faz |
|---|---|---|
| Dono/gestor da escola | `/painel` (web app instalável, PWA) no computador e no celular | Alunos, turmas, cobranças, leads, relatórios |
| Professor | `/painel` com permissões restritas, principalmente no celular | Vê as suas turmas e faz a chamada |
| Aluno/responsável | `/portal`, acessado por link, **sem instalar app** | Vê o cadastro, as mensalidades, os horários e os avisos |

Há também as páginas públicas: a landing page do produto (`/`) e o mini-site de cada escola (`/e/[slug]`) para captar leads (aula experimental).

O produto começa **genérico** (serve para qualquer modalidade). As diferenças entre nichos são resolvidas com **configuração**, nunca com código duplicado.

## 2. Stack obrigatória

Não troque nenhuma destas tecnologias sem perguntar antes.

- **Linguagem:** TypeScript em modo `strict`. Proibido usar `any` (use `unknown` e faça a validação).
- **Framework:** Next.js com App Router e pasta `src/`.
- **Gerenciador de pacotes:** pnpm.
- **Interface:** Mantine (`@mantine/core`, `@mantine/hooks`, `@mantine/form`, `@mantine/dates`, `@mantine/notifications`) + **CSS Modules**.
- **Ícones:** `@tabler/icons-react`.
- **Datas:** dayjs com locale `pt-br`.
- **Validação:** Zod (os schemas são compartilhados entre formulário e servidor).
- **Banco:** Supabase (PostgreSQL) + **Drizzle ORM** para schema e migrações.
- **Autenticação:** Supabase Auth (via `@supabase/ssr`).
- **PWA:** manifesto + service worker (Serwist) com escopo em `/painel`.
- **Testes:** Vitest (unitários) + Playwright (fluxos ponta a ponta).
- **Qualidade:** ESLint + Prettier.

### Proibido

- **Tailwind CSS**, styled-components, Emotion ou qualquer CSS-in-JS em tempo de execução.
- Bibliotecas de UI além do Mantine (shadcn, MUI, Chakra, Ant Design etc.).
- APIs não oficiais de WhatsApp.
- Guardar senhas, tokens ou chaves no código. Tudo vai em `.env.local`, e o `.env.example` vai ao repositório só com os nomes das variáveis.

## 3. Regras de estilo (CSS)

1. Priorize as **props do Mantine** (`p="md"`, `c="dimmed"`, `radius="md"`, `color="green"`).
2. Quando as props não bastarem, crie um **CSS Module** ao lado do componente, com o mesmo nome: `AlunosTable.tsx` → `AlunosTable.module.css`.
3. Importe sempre como `import classes from './Componente.module.css'` e aplique com `className={classes.nomeDaClasse}`.
4. Nomes de classes em **camelCase** (`.cardHeader`, nunca `.card-header`).
5. Use as variáveis do Mantine no CSS (`var(--mantine-spacing-md)`, `var(--mantine-color-teal-6)`) em vez de valores fixos.
6. Cores, fontes e raios ficam **apenas** em `src/theme/theme.ts`.
7. CSS global só em `src/theme/global.css`, e apenas para resets mínimos.
8. Toda tela deve funcionar bem a partir de **360px de largura** (mobile first).

## 4. Estrutura de pastas

```
src/
├── app/
│   ├── (site)/                → páginas públicas (landing, mini-site /e/[slug])
│   ├── portal/                → área do aluno/responsável
│   ├── painel/                → área do dono/professor (PWA)
│   ├── api/                   → route handlers (webhooks)
│   └── layout.tsx             → MantineProvider + tema
├── components/
│   ├── ui/                    → componentes genéricos reutilizáveis
│   └── layout/                → PainelShell, PortalShell, SiteHeader
├── features/                  → um módulo por domínio
│   └── <dominio>/
│       ├── components/        → componentes do domínio
│       ├── actions.ts         → server actions (mutações)
│       ├── queries.ts         → consultas (somente leitura)
│       └── schema.ts          → schemas Zod
├── db/
│   ├── schema/                → um arquivo Drizzle por tabela ou grupo
│   ├── migrations/            → geradas pelo drizzle-kit
│   ├── seed.ts
│   └── client.ts
├── lib/
│   ├── supabase/              → clients de servidor, navegador e middleware
│   ├── auth/                  → helpers de sessão e permissão
│   ├── pagamentos/            → interface do provedor de pagamentos
│   ├── whatsapp/              → interface de envio de mensagens
│   └── format.ts              → moeda, data, telefone, CPF
└── theme/
    ├── theme.ts
    └── global.css
```

Tudo de um domínio (tela, regras, consultas, validação) fica junto em `features/<dominio>/`. As pastas de `app/` só montam as páginas e chamam o que está em `features/`.

## 5. Convenções de código

- **Idioma:** domínio do negócio em **português** (`aluno`, `turma`, `matricula`, `cobranca`, `listarAlunos`, `AlunosTable`). Termos técnicos de framework continuam em inglês (`page.tsx`, `layout.tsx`, `route.ts`).
- **Componentes:** PascalCase, um componente principal por arquivo.
- **Funções e variáveis:** camelCase. **Tabelas e colunas do banco:** snake_case no plural (`alunos`, `escola_id`).
- **Server Components por padrão.** Use `'use client'` só quando houver estado, eventos ou hooks do navegador.
- **Mutações** sempre via server actions em `features/<dominio>/actions.ts`, validando a entrada com Zod **no servidor**.
- **Toda a interface em português do Brasil** (textos, mensagens de erro, formatos de data `DD/MM/AAAA` e moeda `R$ 1.234,56`).
- Use **imports absolutos** com o alias `@/` (`@/features/alunos/queries`).
- Escreva comentários só quando explicarem uma decisão que não é óbvia.

## 6. Regras de dados e segurança (críticas)

1. **Multi-tenant:** toda tabela de negócio tem a coluna `escola_id` (uuid, not null, FK para `escolas`). Nenhuma consulta pode ignorar o `escola_id`.
2. **Row Level Security (RLS) ativado em TODAS as tabelas**, com policies explícitas:
   - membros da escola (dono, professor) só acessam dados da própria escola;
   - professor só acessa as turmas em que é professor e os alunos dessas turmas;
   - responsável/aluno só acessa o próprio cadastro, as próprias matrículas e cobranças, e os avisos das turmas dele.
3. **Dinheiro em centavos** (`integer`). Nunca use `float` para valores. Ex.: R$ 150,00 → `15000`.
4. **Datas** em `timestamptz` (UTC no banco). Exibição no fuso `America/Sao_Paulo`.
5. **Não apague registros de negócio:** use `arquivado_em timestamptz null` (soft delete).
6. Toda tabela tem `id uuid default gen_random_uuid()`, `criado_em` e `atualizado_em`.
7. Dados pessoais (CPF, telefone, ficha de saúde) seguem a **LGPD**: nunca aparecem em logs, URLs ou mensagens de erro.
8. A `service_role key` do Supabase só pode ser usada em código de servidor, **nunca** em código que vai para o navegador.

## 7. Integrações externas

Pagamentos (Asaas ou similar) e WhatsApp (API oficial da Meta) ficam atrás de **interfaces** em `src/lib/pagamentos/` e `src/lib/whatsapp/`. Enquanto não forem implementadas de verdade, use uma implementação **fake** que só registra no console em desenvolvimento. Nunca chame APIs reais sem pedido explícito.

## 8. Forma de trabalhar

- **Antes de cada etapa grande, apresente um plano curto e espere a minha aprovação.**
- Trabalhe em **passos pequenos e verificáveis**. Ao fim de cada etapa, rode `pnpm lint`, `pnpm typecheck` e os testes, e corrija os erros antes de seguir.
- **Nunca** rode comandos destrutivos (`rm -rf`, `drizzle-kit push` em banco remoto, `supabase db reset` em produção, `git push --force`) sem perguntar.
- **Pergunte antes** de instalar qualquer dependência que não esteja listada na seção 2.
- Se uma instrução for ambígua ou conflitar com este arquivo, **pare e pergunte**, sem supor nada.
- Use as versões estáveis mais recentes e consulte a documentação oficial quando a API de uma biblioteca tiver mudado.
- Faça um commit ao fim de cada etapa concluída, com mensagem clara em português (ex.: `feat(alunos): tabela de alunos com busca`).
- Ao terminar uma etapa, liste: o que foi feito, os arquivos criados ou alterados e como eu testo.