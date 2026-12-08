import { and, eq, gte, inArray, isNull, lte } from 'drizzle-orm';

import type { TxRls } from '@/db/rls';
import { alunos, cobrancas, lembretesCobranca, responsaveis } from '@/db/schema';
import { somarDias } from '@/features/presencas/regras';
import { formatarData, formatarMoeda } from '@/lib/format';
import type { ProvedorWhatsApp } from '@/lib/whatsapp';

export type TipoLembrete = 'antes' | 'no_dia' | 'depois';

/** Janela de cada lembrete, em dias até o vencimento (negativo: dias de atraso). */
const JANELAS: Record<TipoLembrete, { de: number; ate: number }> = {
  antes: { de: 1, ate: 3 },
  no_dia: { de: 0, ate: 0 },
  depois: { de: -10, ate: -3 },
};

/** Template aprovado na Meta para cada lembrete. */
const TEMPLATES: Record<TipoLembrete, string> = {
  antes: 'lembrete_mensalidade_antes',
  no_dia: 'lembrete_mensalidade_hoje',
  depois: 'lembrete_mensalidade_atrasada',
};

function diasAte(vencimento: string, hoje: string): number {
  return Math.round((Date.parse(vencimento) - Date.parse(hoje)) / 86_400_000);
}

/**
 * Qual lembrete cabe hoje: de 1 a 3 dias antes do vencimento, no dia, ou de 3 a 10 dias depois.
 * As janelas cobrem os dias em que a escola não apertou o botão.
 */
export function tipoDeLembrete(vencimento: string, hoje: string): TipoLembrete | null {
  const dias = diasAte(vencimento, hoje);
  const tipo = (Object.keys(JANELAS) as TipoLembrete[]).find(
    (t) => dias >= JANELAS[t].de && dias <= JANELAS[t].ate,
  );
  return tipo ?? null;
}

export type LembretePendente = {
  cobrancaId: string;
  tipo: TipoLembrete;
  alunoNome: string;
  destinatarioNome: string;
  /** Celular com DDD (11 dígitos) ou null se não houver. */
  celular: string | null;
  valorCentavos: number;
  vencimento: string;
};

/** Mensalidades em aberto que pedem lembrete hoje e ainda não receberam esse lembrete. */
export async function listarLembretesPendentes(
  tx: TxRls,
  escolaId: string,
  hoje: string,
): Promise<LembretePendente[]> {
  const abertas = await tx
    .select({
      cobrancaId: cobrancas.id,
      vencimento: cobrancas.vencimento,
      valorCentavos: cobrancas.valorCentavos,
      alunoNome: alunos.nome,
      alunoTelefone: alunos.telefone,
      responsavelNome: responsaveis.nome,
      responsavelTelefone: responsaveis.telefone,
    })
    .from(cobrancas)
    .innerJoin(
      alunos,
      and(eq(alunos.escolaId, cobrancas.escolaId), eq(alunos.id, cobrancas.alunoId)),
    )
    .leftJoin(
      responsaveis,
      and(eq(responsaveis.escolaId, alunos.escolaId), eq(responsaveis.id, alunos.responsavelId)),
    )
    .where(
      and(
        eq(cobrancas.escolaId, escolaId),
        inArray(cobrancas.status, ['pendente', 'atrasada']),
        isNull(cobrancas.arquivadoEm),
        gte(cobrancas.vencimento, somarDias(hoje, JANELAS.depois.de)),
        lte(cobrancas.vencimento, somarDias(hoje, JANELAS.antes.ate)),
      ),
    )
    .orderBy(cobrancas.vencimento, alunos.nome);
  if (abertas.length === 0) return [];

  const enviados = await tx
    .select({ cobrancaId: lembretesCobranca.cobrancaId, tipo: lembretesCobranca.tipo })
    .from(lembretesCobranca)
    .where(
      and(
        eq(lembretesCobranca.escolaId, escolaId),
        inArray(
          lembretesCobranca.cobrancaId,
          abertas.map((c) => c.cobrancaId),
        ),
      ),
    );
  const jaEnviado = new Set(enviados.map((e) => `${e.cobrancaId}:${e.tipo}`));

  return abertas.flatMap((c) => {
    const tipo = tipoDeLembrete(c.vencimento, hoje);
    if (!tipo || jaEnviado.has(`${c.cobrancaId}:${tipo}`)) return [];
    // Quem paga é o responsável; sem responsável, o próprio aluno.
    const temResponsavel = c.responsavelNome !== null;
    return [
      {
        cobrancaId: c.cobrancaId,
        tipo,
        alunoNome: c.alunoNome,
        destinatarioNome: temResponsavel ? c.responsavelNome! : c.alunoNome,
        celular: temResponsavel ? c.responsavelTelefone : c.alunoTelefone,
        valorCentavos: c.valorCentavos,
        vencimento: c.vencimento,
      },
    ];
  });
}

export type ResultadoDosLembretes = {
  enviados: number;
  /** Alunos cujo pagador não tem celular cadastrado. */
  semCelular: string[];
  falhas: number;
};

/**
 * Envia os lembretes pendentes por WhatsApp (template aprovado) com o link do portal, onde o
 * responsável vê ou gera o Pix. Cada lembrete é registrado antes do envio, para não sair duas
 * vezes com dois cliques; se o envio falhar, o registro é desfeito e ele fica pendente.
 */
export async function enviarLembretes(
  tx: TxRls,
  escolaId: string,
  hoje: string,
  whatsapp: ProvedorWhatsApp,
  linkDoPortal: string,
): Promise<ResultadoDosLembretes> {
  const resultado: ResultadoDosLembretes = { enviados: 0, semCelular: [], falhas: 0 };
  for (const lembrete of await listarLembretesPendentes(tx, escolaId, hoje)) {
    if (!lembrete.celular) {
      resultado.semCelular.push(lembrete.alunoNome);
      continue;
    }
    const [registro] = await tx
      .insert(lembretesCobranca)
      .values({ escolaId, cobrancaId: lembrete.cobrancaId, tipo: lembrete.tipo })
      .onConflictDoNothing()
      .returning({ id: lembretesCobranca.id });
    if (!registro) continue;
    try {
      const { idMensagem } = await whatsapp.enviar({
        tipo: 'template',
        para: `55${lembrete.celular}`,
        template: TEMPLATES[lembrete.tipo],
        idioma: 'pt_BR',
        parametros: [
          lembrete.destinatarioNome.split(' ')[0]!,
          lembrete.alunoNome,
          formatarMoeda(lembrete.valorCentavos),
          formatarData(lembrete.vencimento),
          linkDoPortal,
        ],
      });
      await tx
        .update(lembretesCobranca)
        .set({ idMensagem })
        .where(eq(lembretesCobranca.id, registro.id));
      resultado.enviados++;
    } catch {
      await tx.delete(lembretesCobranca).where(eq(lembretesCobranca.id, registro.id));
      resultado.falhas++;
    }
  }
  return resultado;
}
