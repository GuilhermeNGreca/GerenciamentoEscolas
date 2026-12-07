/**
 * Popula o banco LOCAL com dados fictícios da "Escola Ginga".
 * Pode ser rodado várias vezes: apaga e recria os dados da escola de exemplo.
 *
 * Uso: pnpm db:seed
 */
import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import { eq, inArray, sql } from 'drizzle-orm';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { authUsers } from 'drizzle-orm/supabase';
import postgres from 'postgres';

import { obterDatabaseUrl } from './env';
import * as schema from './schema';

dayjs.extend(utc);
dayjs.extend(timezone);

const FUSO = 'America/Sao_Paulo';

// IDs fixos para o seed ser repetível e para os logins de teste.
const IDS_SEED = {
  escola: '6a000000-0000-4000-8000-000000000001',
  usuarioDono: '6a000000-0000-4000-8000-0000000000d1',
  usuarioProfessora: '6a000000-0000-4000-8000-0000000000a1',
  usuarioProfessor: '6a000000-0000-4000-8000-0000000000a2',
  usuarioResponsavel: '6a000000-0000-4000-8000-0000000000b1',
} as const;

/** Celular da responsável de teste do portal (DDD 35), sem o DDI. */
const TELEFONE_PORTAL = '35912340001';

const EMAILS_SEED = {
  dono: 'dono@escolaginga.test',
  professora: 'juliana@escolaginga.test',
  professor: 'rafael@escolaginga.test',
} as const;

type Db = PostgresJsDatabase<typeof schema>;
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

/** Gerador pseudoaleatório determinístico (mulberry32), para o seed ser sempre igual. */
function criarAleatorio(semente: number) {
  let estado = semente;
  return () => {
    estado = (estado + 0x6d2b79f5) | 0;
    let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const aleatorio = criarAleatorio(2026);
const inteiroEntre = (min: number, max: number) => min + Math.floor(aleatorio() * (max - min + 1));

function escolher<T>(lista: readonly T[]): T {
  const item = lista[Math.floor(aleatorio() * lista.length)];
  if (item === undefined) {
    throw new Error('Lista vazia');
  }
  return item;
}

/** CPF fictício com dígitos verificadores válidos. */
function gerarCpf(): string {
  const base = Array.from({ length: 9 }, () => inteiroEntre(0, 9));
  const digito = (numeros: number[]) => {
    const soma = numeros.reduce((acc, n, i) => acc + n * (numeros.length + 1 - i), 0);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  const d1 = digito(base);
  const d2 = digito([...base, d1]);
  return [...base, d1, d2].join('');
}

/** Celular fictício com DDD 35 (sul de Minas). */
function gerarCelular(): string {
  return `359${inteiroEntre(8000, 9999)}${inteiroEntre(1000, 9999)}`;
}

function garantirBancoLocal(url: string) {
  const host = new URL(url).hostname;
  if (!['localhost', '127.0.0.1', '::1'].includes(host)) {
    throw new Error('O seed só pode rodar no banco local (localhost).');
  }
}

async function limparDadosDaEscola(tx: Tx) {
  const escolaId = IDS_SEED.escola;
  // Ordem: tabelas filhas antes das mães. Apagar é aceitável aqui por ser só dado fictício local.
  await tx.delete(schema.presencas).where(eq(schema.presencas.escolaId, escolaId));
  await tx.delete(schema.cobrancas).where(eq(schema.cobrancas.escolaId, escolaId));
  await tx.delete(schema.matriculas).where(eq(schema.matriculas.escolaId, escolaId));
  await tx.delete(schema.avisos).where(eq(schema.avisos.escolaId, escolaId));
  await tx.delete(schema.leads).where(eq(schema.leads.escolaId, escolaId));
  await tx.delete(schema.alunos).where(eq(schema.alunos.escolaId, escolaId));
  await tx.delete(schema.responsaveis).where(eq(schema.responsaveis.escolaId, escolaId));
  await tx.delete(schema.planos).where(eq(schema.planos.escolaId, escolaId));
  await tx.delete(schema.horariosTurma).where(eq(schema.horariosTurma.escolaId, escolaId));
  await tx.delete(schema.turmas).where(eq(schema.turmas.escolaId, escolaId));
  await tx.delete(schema.niveis).where(eq(schema.niveis.escolaId, escolaId));
  await tx.delete(schema.modalidades).where(eq(schema.modalidades.escolaId, escolaId));
  await tx.delete(schema.membrosEscola).where(eq(schema.membrosEscola.escolaId, escolaId));
  await tx.delete(schema.escolas).where(eq(schema.escolas.id, escolaId));
  const usuarios = [
    IDS_SEED.usuarioDono,
    IDS_SEED.usuarioProfessora,
    IDS_SEED.usuarioProfessor,
    IDS_SEED.usuarioResponsavel,
  ];
  // auth.identities é apagada em cascata.
  await tx.delete(authUsers).where(inArray(authUsers.id, usuarios));
}

/** Cria um usuário confirmado no Supabase Auth (login por e-mail). */
async function criarUsuarioAuth(tx: Tx, id: string, email: string) {
  await tx.execute(sql`
    insert into auth.users (
      instance_id, id, aud, role, email, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', ${id}, 'authenticated', 'authenticated', ${email}, now(),
      '{"provider":"email","providers":["email"]}', '{}', now(), now(),
      '', '', '', ''
    )
  `);
  await tx.execute(sql`
    insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      ${id}, ${id},
      jsonb_build_object('sub', ${id}::text, 'email', ${email}::text, 'email_verified', true),
      'email', now(), now(), now()
    )
  `);
}

/** Cria um usuário confirmado no Supabase Auth com login por telefone (portal). */
async function criarUsuarioAuthTelefone(tx: Tx, id: string, telefoneComDdi: string) {
  await tx.execute(sql`
    insert into auth.users (
      instance_id, id, aud, role, phone, phone_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', ${id}, 'authenticated', 'authenticated', ${telefoneComDdi}, now(),
      '{"provider":"phone","providers":["phone"]}', '{}', now(), now(),
      '', '', '', ''
    )
  `);
  await tx.execute(sql`
    insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      ${id}, ${id},
      jsonb_build_object('sub', ${id}::text, 'phone', ${telefoneComDdi}::text, 'phone_verified', true),
      'phone', now(), now(), now()
    )
  `);
}

async function popular(tx: Tx) {
  const escolaId = IDS_SEED.escola;
  const hoje = dayjs().tz(FUSO).startOf('day');

  await tx.insert(schema.escolas).values({
    id: escolaId,
    nome: 'Escola Ginga',
    slug: 'escola-ginga',
    telefone: '35999990000',
    cidade: 'Pouso Alegre',
    uf: 'MG',
  });

  // Equipe
  await criarUsuarioAuth(tx, IDS_SEED.usuarioDono, EMAILS_SEED.dono);
  await criarUsuarioAuth(tx, IDS_SEED.usuarioProfessora, EMAILS_SEED.professora);
  await criarUsuarioAuth(tx, IDS_SEED.usuarioProfessor, EMAILS_SEED.professor);

  const [dono, juliana, rafael] = await tx
    .insert(schema.membrosEscola)
    .values([
      { escolaId, userId: IDS_SEED.usuarioDono, papel: 'dono', nome: 'Carla Mendes' },
      { escolaId, userId: IDS_SEED.usuarioProfessora, papel: 'professor', nome: 'Juliana Prado' },
      { escolaId, userId: IDS_SEED.usuarioProfessor, papel: 'professor', nome: 'Rafael Moura' },
    ])
    .returning();
  if (!dono || !juliana || !rafael) throw new Error('Falha ao criar a equipe');

  // Modalidades e níveis
  const [ballet, jazz, futebol] = await tx
    .insert(schema.modalidades)
    .values([
      { escolaId, nome: 'Ballet', descricao: 'Ballet clássico para crianças e adolescentes.' },
      { escolaId, nome: 'Jazz', descricao: 'Jazz dance para jovens e adultos.' },
      { escolaId, nome: 'Futebol', descricao: 'Escolinha de futebol por categoria de idade.' },
    ])
    .returning();
  if (!ballet || !jazz || !futebol) throw new Error('Falha ao criar as modalidades');

  const niveis = await tx
    .insert(schema.niveis)
    .values([
      { escolaId, modalidadeId: ballet.id, nome: 'Baby Class', ordem: 1 },
      { escolaId, modalidadeId: ballet.id, nome: 'Iniciante', ordem: 2 },
      { escolaId, modalidadeId: ballet.id, nome: 'Intermediário', ordem: 3 },
      { escolaId, modalidadeId: jazz.id, nome: 'Iniciante', ordem: 1 },
      { escolaId, modalidadeId: jazz.id, nome: 'Avançado', ordem: 2 },
      { escolaId, modalidadeId: futebol.id, nome: 'Sub-9', ordem: 1 },
      { escolaId, modalidadeId: futebol.id, nome: 'Sub-13', ordem: 2 },
    ])
    .returning();
  const nivel = (modalidadeId: string, nome: string) =>
    niveis.find((n) => n.modalidadeId === modalidadeId && n.nome === nome)?.id ?? null;

  // Turmas e horários
  const definicoesTurmas = [
    {
      nome: 'Ballet Infantil',
      modalidade: ballet,
      professor: juliana,
      faixa: [5, 8],
      nivel: nivel(ballet.id, 'Iniciante'),
      horarios: [
        [1, '15:00', '16:00'],
        [3, '15:00', '16:00'],
      ],
    },
    {
      nome: 'Ballet Juvenil',
      modalidade: ballet,
      professor: juliana,
      faixa: [9, 14],
      nivel: nivel(ballet.id, 'Intermediário'),
      horarios: [
        [2, '16:30', '17:30'],
        [4, '16:30', '17:30'],
      ],
    },
    {
      nome: 'Jazz Adulto',
      modalidade: jazz,
      professor: juliana,
      faixa: [16, 60],
      nivel: nivel(jazz.id, 'Iniciante'),
      horarios: [
        [2, '19:30', '20:30'],
        [4, '19:30', '20:30'],
      ],
    },
    {
      nome: 'Futebol Sub-9',
      modalidade: futebol,
      professor: rafael,
      faixa: [6, 9],
      nivel: nivel(futebol.id, 'Sub-9'),
      horarios: [
        [1, '17:00', '18:00'],
        [3, '17:00', '18:00'],
      ],
    },
    {
      nome: 'Futebol Sub-13',
      modalidade: futebol,
      professor: rafael,
      faixa: [10, 13],
      nivel: nivel(futebol.id, 'Sub-13'),
      horarios: [
        [2, '18:00', '19:00'],
        [6, '09:00', '10:30'],
      ],
    },
  ] as const;

  const turmas = await tx
    .insert(schema.turmas)
    .values(
      definicoesTurmas.map((d) => ({
        escolaId,
        modalidadeId: d.modalidade.id,
        professorId: d.professor.id,
        nome: d.nome,
        capacidade: 15,
        faixaEtariaMin: d.faixa[0],
        faixaEtariaMax: d.faixa[1],
      })),
    )
    .returning();

  await tx.insert(schema.horariosTurma).values(
    definicoesTurmas.flatMap((d, i) =>
      d.horarios.map(([diaSemana, horaInicio, horaFim]) => ({
        escolaId,
        turmaId: turmas[i]!.id,
        diaSemana,
        horaInicio,
        horaFim,
      })),
    ),
  );

  // Planos (valores em centavos)
  const [planoBallet, planoJazz, planoFutebol, planoTrimestral] = await tx
    .insert(schema.planos)
    .values([
      { escolaId, nome: 'Ballet mensal', valorCentavos: 15000, periodicidade: 'mensal' },
      { escolaId, nome: 'Jazz mensal', valorCentavos: 17000, periodicidade: 'mensal' },
      { escolaId, nome: 'Futebol mensal', valorCentavos: 12000, periodicidade: 'mensal' },
      { escolaId, nome: 'Futebol trimestral', valorCentavos: 33000, periodicidade: 'trimestral' },
      {
        escolaId,
        nome: 'Pacote 8 aulas avulsas',
        valorCentavos: 20000,
        periodicidade: 'pacote',
        quantidadeAulas: 8,
      },
    ])
    .returning();
  if (!planoBallet || !planoJazz || !planoFutebol || !planoTrimestral) {
    throw new Error('Falha ao criar os planos');
  }
  const planoDaTurma = [planoBallet, planoBallet, planoJazz, planoFutebol, planoFutebol];

  // Responsáveis e alunos
  const sobrenomes = [
    'Silva',
    'Souza',
    'Oliveira',
    'Santos',
    'Pereira',
    'Lima',
    'Carvalho',
    'Ribeiro',
    'Almeida',
    'Costa',
    'Gomes',
    'Martins',
    'Rocha',
    'Barbosa',
  ] as const;
  const nomesResponsaveis = [
    'Patrícia',
    'Fernanda',
    'Marcos',
    'Aline',
    'Rodrigo',
    'Camila',
    'Eduardo',
    'Juliana',
    'André',
    'Vanessa',
    'Leandro',
    'Renata',
    'Daniela',
    'Fábio',
  ] as const;
  const nomesMeninas = [
    'Ana Clara',
    'Maria Eduarda',
    'Sofia',
    'Helena',
    'Valentina',
    'Laura',
    'Alice',
    'Manuela',
    'Beatriz',
    'Lívia',
    'Isadora',
    'Cecília',
  ] as const;
  const nomesMeninos = [
    'João Pedro',
    'Lucas',
    'Gabriel',
    'Enzo',
    'Miguel',
    'Arthur',
    'Davi',
    'Theo',
    'Rafael',
    'Pedro Henrique',
  ] as const;
  const adultos = ['Mariana Teixeira', 'Bruna Cardoso', 'Tatiane Freitas'] as const;
  const observacoesSaude = [
    null,
    null,
    null,
    null,
    'Asma leve; tem bombinha na mochila.',
    'Alergia a amendoim.',
    null,
    'Usa óculos durante a aula.',
  ] as const;

  await criarUsuarioAuthTelefone(tx, IDS_SEED.usuarioResponsavel, `55${TELEFONE_PORTAL}`);
  const responsaveis = await tx
    .insert(schema.responsaveis)
    .values(
      sobrenomes.map((sobrenome, i) => {
        const nome = `${nomesResponsaveis[i]} ${sobrenome}`;
        // A primeira responsável (Patrícia Silva) é o login de teste do portal.
        const ehLoginPortal = i === 0;
        return {
          escolaId,
          nome,
          userId: ehLoginPortal ? IDS_SEED.usuarioResponsavel : null,
          telefone: ehLoginPortal ? TELEFONE_PORTAL : gerarCelular(),
          email: `${nomesResponsaveis[i]!.normalize('NFD')
            .replace(/\p{Diacritic}/gu, '')
            .toLowerCase()}.${sobrenome.toLowerCase()}@exemplo.test`,
          cpf: gerarCpf(),
        };
      }),
    )
    .returning();

  // [nome, idade, índice da turma]
  const criancas: Array<[string, number, number]> = [];
  let menina = 0;
  let menino = 0;
  for (let i = 0; i < 22; i++) {
    const turmaIndice = [0, 1, 3, 4][i % 4]!;
    const ehBallet = turmaIndice <= 1;
    const primeiroNome =
      ehBallet || i % 3 === 0
        ? nomesMeninas[menina++ % nomesMeninas.length]!
        : nomesMeninos[menino++ % nomesMeninos.length]!;
    const turmaDef = definicoesTurmas[turmaIndice]!;
    criancas.push([primeiroNome, inteiroEntre(turmaDef.faixa[0], turmaDef.faixa[1]), turmaIndice]);
  }

  const alunosValores = [
    // 22 crianças com responsável (alguns irmãos dividem o responsável)
    ...criancas.map(([primeiroNome, idade, turmaIndice], i) => {
      const responsavel = responsaveis[i % responsaveis.length]!;
      const sobrenome = responsavel.nome.split(' ').at(-1);
      return {
        escolaId,
        responsavelId: responsavel.id,
        nome: `${primeiroNome} ${sobrenome}`,
        dataNascimento: hoje
          .subtract(idade, 'year')
          .subtract(inteiroEntre(0, 300), 'day')
          .format('YYYY-MM-DD'),
        observacoesSaude: escolher(observacoesSaude),
        nivelId: definicoesTurmas[turmaIndice]!.nivel,
        turmaIndice,
      };
    }),
    // 3 adultos no Jazz, sem responsável
    ...adultos.map((nome) => ({
      escolaId,
      responsavelId: null,
      nome,
      telefone: gerarCelular(),
      dataNascimento: hoje.subtract(inteiroEntre(20, 45), 'year').format('YYYY-MM-DD'),
      observacoesSaude: null,
      nivelId: definicoesTurmas[2].nivel,
      turmaIndice: 2,
    })),
  ];

  const alunos = await tx
    .insert(schema.alunos)
    .values(alunosValores.map(({ turmaIndice: _turmaIndice, ...aluno }) => aluno))
    .returning();

  // Matrículas: uma por aluno; algumas pausadas/canceladas para dar variedade.
  const matriculas = await tx
    .insert(schema.matriculas)
    .values(
      alunos.map((aluno, i) => {
        const turmaIndice = alunosValores[i]!.turmaIndice;
        const status = i === 7 ? 'pausada' : i === 15 ? 'cancelada' : 'ativa';
        return {
          escolaId,
          alunoId: aluno.id,
          turmaId: turmas[turmaIndice]!.id,
          planoId: planoDaTurma[turmaIndice]!.id,
          diaVencimento: escolher([5, 10, 15] as const),
          descontoCentavos: i % 6 === 0 ? 1500 : 0,
          status,
          dataInicio: hoje
            .subtract(inteiroEntre(4, 18), 'month')
            .startOf('month')
            .format('YYYY-MM-DD'),
          dataFim:
            status === 'cancelada'
              ? hoje.subtract(1, 'month').endOf('month').format('YYYY-MM-DD')
              : null,
        } as const;
      }),
    )
    .returning();

  // Cobranças dos 3 últimos meses (incluindo o atual)
  const metodos = ['pix', 'pix', 'pix', 'boleto', 'cartao', 'dinheiro'] as const;
  const cobrancasValores = matriculas.flatMap((matricula, i) => {
    const plano = planoDaTurma[alunosValores[i]!.turmaIndice]!;
    // Pausada: só a cobrança de antes da pausa. Cancelada: não tem a do mês atual.
    const meses =
      matricula.status === 'pausada' ? [2] : matricula.status === 'cancelada' ? [2, 1] : [2, 1, 0];
    return meses.map((mesesAtras) => {
      const mes = hoje.subtract(mesesAtras, 'month');
      const vencimento = mes.date(matricula.diaVencimento);
      const venceu = vencimento.isBefore(hoje, 'day');
      // Cerca de 1 em 5 alunos atrasa; no mês atual, só quem já passou do vencimento.
      const inadimplente = i % 5 === 1 && mesesAtras <= 1;
      const pagou =
        !inadimplente &&
        (mesesAtras > 0 || (venceu && aleatorio() < 0.85) || (!venceu && aleatorio() < 0.3));
      const status = pagou ? 'paga' : venceu ? 'atrasada' : 'pendente';
      const pagoEm = pagou
        ? vencimento
            .subtract(inteiroEntre(0, 4), 'day')
            .hour(inteiroEntre(8, 20))
            .minute(inteiroEntre(0, 59))
        : null;
      return {
        escolaId,
        matriculaId: matricula.id,
        alunoId: matricula.alunoId,
        descricao: `Mensalidade ${plano.nome.replace(' mensal', '')} ${mes.format('MM/YYYY')}`,
        valorCentavos: plano.valorCentavos - matricula.descontoCentavos,
        vencimento: vencimento.format('YYYY-MM-DD'),
        competencia: mes.startOf('month').format('YYYY-MM-DD'),
        status,
        pagoEm: pagoEm && pagoEm.isAfter(dayjs()) ? dayjs().toDate() : (pagoEm?.toDate() ?? null),
        metodo: pagou ? escolher(metodos) : null,
      } as const;
    });
  });
  await tx.insert(schema.cobrancas).values(cobrancasValores);

  // Presenças das últimas 4 semanas, nos dias de aula de cada turma
  const presencasValores: (typeof schema.presencas.$inferInsert)[] = [];
  for (const [turmaIndice, turma] of turmas.entries()) {
    const dias = definicoesTurmas[turmaIndice]!.horarios.map(([dia]) => dia);
    const professor = definicoesTurmas[turmaIndice]!.professor;
    const matriculados = matriculas.filter((m) => m.turmaId === turma.id && m.status === 'ativa');
    for (let d = 28; d >= 1; d--) {
      const data = hoje.subtract(d, 'day');
      if (!(dias as readonly number[]).includes(data.day())) continue;
      for (const matricula of matriculados) {
        presencasValores.push({
          escolaId,
          turmaId: turma.id,
          alunoId: matricula.alunoId,
          data: data.format('YYYY-MM-DD'),
          presente: aleatorio() < 0.85,
          registradoPor: professor.id,
        });
      }
    }
  }
  if (presencasValores.length > 0) {
    await tx.insert(schema.presencas).values(presencasValores);
  }

  // Leads
  const inicioDoMes = hoje.startOf('month');
  type LeadSeed = {
    nome: string;
    interesse: string;
    origem: string;
    status: (typeof schema.statusLead.enumValues)[number];
    dias: number;
    aula?: number;
  };
  const leadsSeed: LeadSeed[] = [
    { nome: 'Luciana Araújo', interesse: 'Ballet', origem: 'Instagram', status: 'novo', dias: 1 },
    {
      nome: 'Carlos Henrique Dias',
      interesse: 'Futebol',
      origem: 'Indicação',
      status: 'novo',
      dias: 2,
    },
    {
      nome: 'Priscila Moreira',
      interesse: 'Jazz',
      origem: 'Mini-site',
      status: 'contatado',
      dias: 4,
    },
    {
      nome: 'Rogério Batista',
      interesse: 'Futebol',
      origem: 'WhatsApp',
      status: 'aula_experimental',
      dias: 3,
      aula: 2,
    },
    {
      nome: 'Simone Castro',
      interesse: 'Ballet',
      origem: 'Mini-site',
      status: 'aula_experimental',
      dias: 5,
      aula: -2,
    },
    {
      nome: 'Thaís Monteiro',
      interesse: 'Jazz',
      origem: 'Instagram',
      status: 'matriculado',
      dias: 6,
    },
    {
      nome: 'Gustavo Nogueira',
      interesse: 'Futebol',
      origem: 'Panfleto',
      status: 'perdido',
      dias: 40,
    },
    {
      nome: 'Elaine Pires',
      interesse: 'Ballet',
      origem: 'Indicação',
      status: 'contatado',
      dias: 35,
    },
  ];
  await tx.insert(schema.leads).values(
    leadsSeed.map(({ nome, interesse, origem, status, dias, aula }) => {
      // Leads recentes ficam dentro do mês atual, mesmo quando o seed roda no começo do mês.
      const dataCriacao = hoje.subtract(dias, 'day');
      const criado = dias < 30 && dataCriacao.isBefore(inicioDoMes) ? inicioDoMes : dataCriacao;
      return {
        escolaId,
        nome,
        telefone: gerarCelular(),
        modalidadeInteresse: interesse,
        origem,
        status,
        dataAulaExperimental: aula === undefined ? null : hoje.add(aula, 'day').hour(17).toDate(),
        criadoEm: criado.hour(10).toDate(),
      };
    }),
  );

  // Avisos
  await tx.insert(schema.avisos).values([
    {
      escolaId,
      titulo: 'Recesso de fim de ano',
      mensagem: 'Não teremos aulas entre 22/12 e 05/01. Boas festas a todos!',
      enviadoPor: dono.id,
    },
    {
      escolaId,
      turmaId: turmas[0]!.id,
      titulo: 'Ensaio para a apresentação',
      mensagem: 'No próximo sábado teremos ensaio geral às 9h. Venham de coque e collant.',
      enviadoPor: juliana.id,
    },
    {
      escolaId,
      turmaId: turmas[4]!.id,
      titulo: 'Amistoso no sábado',
      mensagem: 'Teremos amistoso contra a Escolinha do Centro. Chegar às 8h30 com o uniforme.',
      enviadoPor: rafael.id,
    },
  ]);

  return {
    alunos: alunos.length,
    turmas: turmas.length,
    matriculas: matriculas.length,
    cobrancas: cobrancasValores.length,
    presencas: presencasValores.length,
  };
}

async function main() {
  const url = obterDatabaseUrl();
  garantirBancoLocal(url);
  const conexao = postgres(url, { prepare: false, max: 1, onnotice: () => {} });
  const db = drizzle(conexao, { schema });
  try {
    const resumo = await db.transaction(async (tx) => {
      await limparDadosDaEscola(tx);
      return popular(tx);
    });
    console.log('Seed concluído:', resumo);
    console.log(`Logins do painel (e-mail): ${Object.values(EMAILS_SEED).join(', ')}`);
    console.log(`Login do portal (celular da responsável Patrícia Silva): ${TELEFONE_PORTAL}`);
  } finally {
    await conexao.end();
  }
}

main().catch((erro: unknown) => {
  console.error('Falha no seed:', erro instanceof Error ? erro.message : erro);
  process.exit(1);
});
