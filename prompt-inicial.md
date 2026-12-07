# Prompt inicial — Fundação do projeto

> Leia primeiro o arquivo `CLAUDE.md` na raiz desta pasta. As regras dele valem para tudo o que está abaixo. Se algo aqui parecer conflitar com o `CLAUDE.md`, pare e me pergunte.

## Contexto

Vamos criar a **fundação** de um SaaS para escolas de atividades físicas (dança, ginástica, pilates, futebol, beach tennis, corrida, artes marciais). Nesta primeira fase **não** vamos construir todas as funcionalidades. O objetivo é deixar uma base sólida, organizada, segura e rodando localmente, para depois evoluir tela por tela.

Esta pasta (onde você está agora) é a raiz do projeto. Ela contém apenas `CLAUDE.md` e este arquivo. **Crie o projeto aqui mesmo, não numa subpasta.**

## Regras desta execução

1. **Comece SEM escrever nenhum código.** Primeiro:
   - confirme que leu o `CLAUDE.md`;
   - verifique as versões instaladas de Node.js (precisa ser LTS ≥ 20), pnpm, Git, Docker e Supabase CLI, e me diga se falta algo;
   - apresente o plano das etapas abaixo em tópicos curtos;
   - **espere eu responder "pode seguir"**.
2. Execute **uma etapa por vez**. Ao fim de cada uma:
   - rode `pnpm lint` e `pnpm typecheck` (e os testes, quando existirem) e corrija tudo;
   - faça um commit;
   - me mostre o resumo (o que fez, arquivos principais, como testar);
   - **espere a minha confirmação antes da próxima etapa.**
3. Se um comando falhar, **não tente contornar com gambiarras**. Explique o erro e proponha a correção.
4. Não instale nada fora da stack do `CLAUDE.md` sem perguntar.
5. Não crie funcionalidades que não estão pedidas aqui.

---

## Etapa 1 — Criação do projeto e configuração base

1. Inicialize o Git (se ainda não houver repositório) com um `.gitignore` adequado para Next.js, incluindo `.env*.local`.
2. Crie o projeto Next.js nesta pasta com: TypeScript, App Router, pasta `src/`, ESLint, alias de import `@/*`, **sem Tailwind**, usando pnpm.
   - Como a pasta não está vazia (tem `CLAUDE.md` e `prompt-inicial.md`), garanta que esses dois arquivos **não sejam apagados nem sobrescritos**. Se o comando de criação não permitir pasta com arquivos, crie numa pasta temporária e mova o conteúdo, e me avise antes de fazer isso.
3. Remova os arquivos de exemplo do template (estilos, SVGs e conteúdo da página inicial padrão).
4. Configure:
   - `tsconfig.json` com `strict: true` e `noUncheckedIndexedAccess: true`;
   - Prettier (aspas simples, ponto e vírgula, `printWidth` 100) integrado ao ESLint;
   - scripts no `package.json`: `dev`, `build`, `start`, `lint`, `typecheck` (`tsc --noEmit`), `format`, `test`, `test:e2e`, `db:generate`, `db:migrate`, `db:seed`, `db:studio`.
5. Crie o `.env.example` com as variáveis (somente os nomes e um comentário explicando cada uma):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (somente servidor)
   - `DATABASE_URL` (usada pelo Drizzle)
   - `NEXT_PUBLIC_APP_URL`

**Critério de pronto:** `pnpm dev` abre uma página em branco sem erros; `pnpm lint` e `pnpm typecheck` passam.

---

## Etapa 2 — Mantine, tema e estrutura de pastas

1. Instale Mantine (`@mantine/core`, `@mantine/hooks`, `@mantine/form`, `@mantine/dates`, `@mantine/notifications`), `dayjs`, `@tabler/icons-react`, e o PostCSS recomendado pelo Mantine (`postcss-preset-mantine`, `postcss-simple-vars`), configurando o `postcss.config` conforme a documentação oficial do Mantine para Next.js App Router.
2. Crie `src/theme/theme.ts` com `createTheme`:
   - `primaryColor: 'teal'`;
   - fonte Inter carregada via `next/font/google`;
   - `defaultRadius: 'md'`;
   - breakpoints padrão do Mantine.
3. Crie `src/theme/global.css` com um reset mínimo.
4. Configure `src/app/layout.tsx`:
   - `lang="pt-BR"`;
   - `ColorSchemeScript` + `MantineProvider` com o tema;
   - `Notifications` do Mantine;
   - `DatesProvider` com locale `pt-br` (importe `dayjs/locale/pt-br`);
   - metadados básicos (título e descrição em português).
5. Crie **toda a estrutura de pastas** da seção 4 do `CLAUDE.md`. Pastas que ficarem vazias recebem um `.gitkeep`.
6. Crie `src/lib/format.ts` com funções testadas:
   - `formatarMoeda(centavos: number): string` → `15000` vira `R$ 150,00`;
   - `formatarData(iso: string): string` → `DD/MM/AAAA` no fuso `America/Sao_Paulo`;
   - `formatarTelefone(numero: string): string` → `(11) 98765-4321`;
   - `formatarCpf(cpf: string): string` → `123.456.789-00`.
7. Configure o **Vitest** e escreva testes unitários para todas as funções de `format.ts`.

**Critério de pronto:** um componente Mantine de teste renderiza corretamente; os testes de `format.ts` passam.

---

## Etapa 3 — Layouts e rotas (sem dados reais ainda)

Crie as rotas abaixo com conteúdo de exemplo (placeholder) e layouts reais:

1. **`src/components/layout/PainelShell.tsx`** (client component):
   - `AppShell` do Mantine com header (56px) e navbar lateral (220px);
   - no celular a navbar vira gaveta, aberta por um `Burger`;
   - links: Início (`/painel`), Alunos (`/painel/alunos`), Turmas (`/painel/turmas`), Financeiro (`/painel/financeiro`), Leads (`/painel/leads`), Avisos (`/painel/avisos`), Configurações (`/painel/configuracoes`), cada um com ícone Tabler;
   - link ativo destacado conforme a rota atual (`usePathname`);
   - estilos extras num `PainelShell.module.css`, seguindo as regras de CSS do `CLAUDE.md`.
2. **`src/app/painel/layout.tsx`** usa o `PainelShell`.
3. **`src/app/painel/page.tsx`**: tela inicial com 4 cards de indicadores (Alunos ativos, Recebido no mês, Em atraso, Novos leads) usando dados fictícios e um componente reutilizável `src/components/ui/StatCard.tsx` (+ `StatCard.module.css`).
4. **`src/app/painel/alunos/page.tsx`**: tabela de alunos com dados fictícios, num componente `src/features/alunos/components/AlunosTable.tsx` com:
   - busca por nome (estado local);
   - colunas Nome, Turma, Vencimento, Status;
   - `Badge` de status: Em dia (verde), Em atraso (vermelho), A vencer (amarelo);
   - no celular, a tabela deve continuar legível (role horizontalmente ou vire uma lista de cards).
5. Páginas placeholder simples para as outras rotas do painel.
6. **`src/components/layout/PortalShell.tsx`** + `src/app/portal/layout.tsx`: layout simples e mobile first para o aluno/responsável (header com o nome da escola e navegação inferior com Início, Mensalidades, Horários e Avisos).
7. Páginas placeholder: `/portal`, `/portal/entrar`, `/portal/mensalidades`, `/portal/horarios`, `/portal/avisos`.
8. **`src/app/(site)/page.tsx`**: landing page simples (título, subtítulo, botão "Quero testar") e **`src/app/(site)/e/[slug]/page.tsx`**: mini-site placeholder da escola, mostrando o slug.

**Critério de pronto:** todas as rotas abrem sem erro, o menu funciona no desktop e no celular (teste em 360px de largura) e não há nenhum `any`.

---

## Etapa 4 — Supabase local, Drizzle e modelo de dados

1. Inicialize o Supabase local (`supabase init` e `supabase start`, que exige o Docker rodando). Mostre as URLs e chaves locais e me diga como preencher o `.env.local`. **Não crie nem altere nada em projeto remoto.**
2. Configure o Drizzle (`drizzle.config.ts`, `src/db/client.ts`) apontando para `DATABASE_URL`.
3. Crie o schema em `src/db/schema/`, seguindo **rigorosamente** a seção 6 do `CLAUDE.md` (uuid, `escola_id`, `criado_em`, `atualizado_em`, `arquivado_em`, dinheiro em centavos, `timestamptz`).

   Tabelas:

   | Tabela | Campos principais |
   |---|---|
   | `escolas` | nome, slug (único), telefone, cidade, uf, logo_url |
   | `membros_escola` | escola_id, user_id (auth.users), papel (`dono` \| `gestor` \| `professor`), nome |
   | `modalidades` | escola_id, nome (ex.: "Ballet", "Futebol"), descricao |
   | `niveis` | escola_id, modalidade_id, nome, ordem (faixas, níveis, categorias) |
   | `turmas` | escola_id, modalidade_id, professor_id (membros_escola), nome, capacidade, faixa_etaria_min, faixa_etaria_max, ativa |
   | `horarios_turma` | escola_id, turma_id, dia_semana (0–6), hora_inicio, hora_fim |
   | `responsaveis` | escola_id, user_id (opcional), nome, telefone, email, cpf |
   | `alunos` | escola_id, responsavel_id (opcional), user_id (opcional), nome, data_nascimento, telefone, observacoes_saude, nivel_id (opcional) |
   | `planos` | escola_id, nome, valor_centavos, periodicidade (`mensal` \| `trimestral` \| `semestral` \| `anual` \| `pacote`), quantidade_aulas (opcional) |
   | `matriculas` | escola_id, aluno_id, turma_id, plano_id, dia_vencimento (1–28), desconto_centavos, status (`ativa` \| `pausada` \| `cancelada`), data_inicio, data_fim |
   | `cobrancas` | escola_id, matricula_id, aluno_id, descricao, valor_centavos, vencimento (date), status (`pendente` \| `paga` \| `atrasada` \| `cancelada`), pago_em, metodo (`pix` \| `boleto` \| `cartao` \| `dinheiro`), id_externo (provedor de pagamento) |
   | `presencas` | escola_id, turma_id, aluno_id, data, presente (boolean), registrado_por |
   | `leads` | escola_id, nome, telefone, modalidade_interesse, origem, status (`novo` \| `contatado` \| `aula_experimental` \| `matriculado` \| `perdido`), data_aula_experimental |
   | `avisos` | escola_id, turma_id (opcional = aviso para a escola toda), titulo, mensagem, enviado_por |

   - Use enums do Postgres para os campos de status e papel.
   - Crie índices em `escola_id` e nas chaves estrangeiras mais consultadas.
   - Crie as relações do Drizzle (`relations`) para facilitar as consultas.
4. Gere e aplique as migrações **no banco local**.
5. Crie uma migração SQL separada com o **RLS ativado em todas as tabelas** e as policies descritas na seção 6 do `CLAUDE.md`. Crie funções SQL auxiliares (ex.: `eh_membro_da_escola(escola_id)`, `papel_na_escola(escola_id)`) para não repetir lógica nas policies.
6. Crie `src/db/seed.ts` com dados fictícios realistas em português: 1 escola ("Escola Ginga", slug `escola-ginga`), 1 dono, 2 professores, 3 modalidades, 5 turmas com horários, 25 alunos, planos, matrículas, cobranças de 3 meses (com algumas atrasadas), presenças e leads.
7. Escreva um teste (ou script de verificação) provando que **o usuário de uma escola não consegue ler dados de outra escola** (crie uma segunda escola no teste para isso).

**Critério de pronto:** migrações aplicadas, seed roda sem erro, o teste de isolamento entre escolas passa e o `pnpm db:studio` mostra os dados.

---

## Etapa 5 — Autenticação

1. Configure o `@supabase/ssr` com clients separados em `src/lib/supabase/` (servidor, navegador e middleware).
2. Crie o `middleware.ts`:
   - `/painel/**` exige usuário logado **e** vínculo em `membros_escola`; se não houver, redireciona para `/painel/entrar`;
   - `/portal/**` (exceto `/portal/entrar`) exige usuário logado vinculado a um `responsavel` ou `aluno`; se não houver, redireciona para `/portal/entrar`.
3. **Login do painel** (`/painel/entrar`): e-mail + código de uso único (OTP por e-mail do Supabase). No ambiente local, os e-mails aparecem no Inbucket/Mailpit do Supabase. Me mostre onde vê-los.
4. **Login do portal** (`/portal/entrar`): o usuário informa o **telefone** e recebe um código.
   - Crie a interface `src/lib/auth/enviarCodigo.ts`, preparada para enviar o código **por WhatsApp** no futuro.
   - **Por enquanto**, em desenvolvimento, implemente com o OTP por e-mail do Supabase ou um modo de desenvolvimento que mostra o código no terminal. Deixe claro no código e no README onde trocar pela integração do WhatsApp.
5. Crie `src/lib/auth/sessao.ts` com helpers: `obterUsuarioAtual()`, `obterEscolaAtual()`, `exigirPapel(papeis)`.
6. Botão "Sair" no `PainelShell` e no `PortalShell`.
7. Ajuste o seed para que o dono fictício consiga logar no painel e um responsável fictício consiga logar no portal.

**Critério de pronto:** consigo logar como dono e ver o painel; consigo logar como responsável e ver o portal; acessar `/painel` deslogado redireciona para o login; um responsável **não** consegue abrir `/painel`.

---

## Etapa 6 — Painel e portal com dados reais

1. Substitua os dados fictícios das telas da Etapa 3 por consultas reais (via `features/*/queries.ts`, respeitando o RLS):
   - indicadores da tela inicial do painel (alunos ativos, total recebido no mês, total em atraso, leads novos no mês);
   - tabela de alunos com turma, próximo vencimento e status financeiro.
2. No portal, a página `/portal/mensalidades` lista as cobranças do aluno (ou dos filhos, quando for um responsável), com valor, vencimento e status. O botão "Pagar" fica desabilitado por enquanto, com a dica "Em breve: pagamento por Pix".
3. A página `/portal/horarios` mostra as turmas e os horários das matrículas ativas.

**Critério de pronto:** os números batem com o seed; um responsável só vê os dados dos próprios filhos.

---

## Etapa 7 — PWA do painel

1. Crie `public/manifest.webmanifest` com:
   - `name`: "Painel da Escola" e `short_name`: "Painel";
   - `start_url` e `scope`: `/painel`;
   - `display`: `standalone`;
   - `theme_color` e `background_color` coerentes com o tema;
   - ícones 192×192 e 512×512 (gere ícones simples de placeholder em `public/icons/`), incluindo uma versão `maskable`.
2. Configure o service worker com **Serwist**, com cache básico dos assets estáticos. **Não** faça cache de páginas com dados pessoais nem das respostas de API.
3. Adicione os metadados de PWA (manifest, theme-color, apple-touch-icon) **apenas** no layout do `/painel`.
4. Explique no README como testar a instalação no Chrome do computador e no celular.

**Critério de pronto:** o Lighthouse reconhece o `/painel` como instalável, e o portal **não** pede instalação.

---

## Etapa 8 — Integrações preparadas (sem chamar APIs reais)

1. `src/lib/pagamentos/`:
   - interface `ProvedorPagamentos` com `criarCliente`, `criarCobranca` (Pix/boleto), `consultarCobranca` e `cancelarCobranca`;
   - implementação `provedorFake` que gera um Pix "copia e cola" de mentira e registra no console;
   - um arquivo vazio, comentado, para a futura implementação do Asaas.
2. `src/app/api/webhooks/pagamentos/route.ts`: estrutura do webhook que valida um token secreto e atualiza o status da `cobranca`. Por enquanto, testável só com o provedor fake.
3. `src/lib/whatsapp/`:
   - interface `ProvedorWhatsApp` com `enviarTexto` e `enviarTemplate`;
   - implementação fake que registra a mensagem no console.

**Critério de pronto:** testes unitários cobrem o provedor fake e o webhook atualiza a cobrança corretamente.

---

## Etapa 9 — Testes E2E e README

1. Configure o Playwright com 3 testes:
   - dono faz login e vê a lista de alunos;
   - responsável faz login e vê as mensalidades;
   - responsável tenta abrir `/painel` e é bloqueado.
2. Escreva o `README.md` em português com:
   - visão geral do projeto;
   - pré-requisitos;
   - passo a passo para rodar do zero (instalar, subir o Supabase local, preencher o `.env.local`, migrar, rodar o seed, rodar o projeto);
   - logins de teste do seed;
   - estrutura de pastas resumida;
   - comandos disponíveis;
   - onde plugar o Asaas e o WhatsApp no futuro.

**Critério de pronto:** um desenvolvedor que nunca viu o projeto consegue rodá-lo seguindo apenas o README.

---

## Ao final de todas as etapas

Me entregue um resumo com:
- o que foi construído;
- os pontos de atenção e as decisões técnicas que você tomou;
- uma sugestão das **próximas 5 funcionalidades** em ordem de prioridade (pensando em cobrança automática, cadastro de alunos e captação de leads).

**Lembre-se: comece apenas confirmando a leitura do `CLAUDE.md`, checando as ferramentas instaladas e apresentando o plano. Não escreva código antes de eu dizer "pode seguir".**