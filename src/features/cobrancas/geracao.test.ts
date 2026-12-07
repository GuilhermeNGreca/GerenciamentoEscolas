import { describe, expect, it } from 'vitest';

import {
  cobrancaDaCompetencia,
  cobrancasAGerar,
  competenciaDoMes,
  type MatriculaParaCobrar,
} from './geracao';

const base: MatriculaParaCobrar = {
  id: 'm1',
  alunoId: 'a1',
  turmaNome: 'Ballet Infantil',
  status: 'ativa',
  diaVencimento: 10,
  descontoCentavos: 1500,
  dataInicio: '2026-03-01',
  dataFim: null,
  plano: { periodicidade: 'mensal', valorCentavos: 15000 },
};

describe('cobrancaDaCompetencia', () => {
  it('gera a mensalidade com desconto, dia de vencimento e descrição', () => {
    expect(cobrancaDaCompetencia(base, '2026-12-01')).toEqual({
      matriculaId: 'm1',
      alunoId: 'a1',
      descricao: 'Mensalidade Ballet Infantil 12/2026',
      valorCentavos: 13500,
      vencimento: '2026-12-10',
      competencia: '2026-12-01',
    });
  });

  it('não gera para matrícula pausada ou cancelada', () => {
    expect(cobrancaDaCompetencia({ ...base, status: 'pausada' }, '2026-12-01')).toBeNull();
    expect(cobrancaDaCompetencia({ ...base, status: 'cancelada' }, '2026-12-01')).toBeNull();
  });

  it('respeita início e fim da matrícula', () => {
    expect(cobrancaDaCompetencia(base, '2026-02-01')).toBeNull();
    expect(cobrancaDaCompetencia({ ...base, dataFim: '2026-11-20' }, '2026-12-01')).toBeNull();
    expect(cobrancaDaCompetencia({ ...base, dataFim: '2026-12-05' }, '2026-12-01')).not.toBeNull();
  });

  it('no primeiro mês, cobra cheio e vence no início se começou depois do dia de vencimento', () => {
    const tarde = { ...base, dataInicio: '2026-12-18' };
    expect(cobrancaDaCompetencia(tarde, '2026-12-01')).toMatchObject({
      vencimento: '2026-12-18',
      valorCentavos: 13500,
    });
    expect(cobrancaDaCompetencia(tarde, '2027-01-01')?.vencimento).toBe('2027-01-10');
    expect(
      cobrancaDaCompetencia({ ...base, dataInicio: '2026-12-05' }, '2026-12-01')?.vencimento,
    ).toBe('2026-12-10');
  });

  it('planos trimestral, semestral e anual cobram no ciclo a partir do mês de início', () => {
    const trimestral = {
      ...base,
      plano: { periodicidade: 'trimestral' as const, valorCentavos: 33000 },
    };
    expect(cobrancaDaCompetencia(trimestral, '2026-03-01')?.descricao).toBe(
      'Trimestre Ballet Infantil 03/2026',
    );
    expect(cobrancaDaCompetencia(trimestral, '2026-04-01')).toBeNull();
    expect(cobrancaDaCompetencia(trimestral, '2026-06-01')).not.toBeNull();
    const anual = { ...base, plano: { periodicidade: 'anual' as const, valorCentavos: 100000 } };
    expect(cobrancaDaCompetencia(anual, '2027-03-01')).not.toBeNull();
    expect(cobrancaDaCompetencia(anual, '2026-09-01')).toBeNull();
  });

  it('pacote é cobrado uma vez, no mês de início', () => {
    const pacote = { ...base, plano: { periodicidade: 'pacote' as const, valorCentavos: 20000 } };
    expect(cobrancaDaCompetencia(pacote, '2026-03-01')?.descricao).toBe(
      'Pacote de aulas Ballet Infantil 03/2026',
    );
    expect(cobrancaDaCompetencia(pacote, '2026-04-01')).toBeNull();
  });

  it('desconto maior que o plano não gera valor negativo', () => {
    expect(
      cobrancaDaCompetencia({ ...base, descontoCentavos: 20000 }, '2026-12-01')?.valorCentavos,
    ).toBe(0);
  });
});

describe('cobrancasAGerar', () => {
  it('pula matrículas que já têm cobrança no mês', () => {
    const outra = { ...base, id: 'm2' };
    const geradas = cobrancasAGerar([base, outra], '2026-12-01', new Set(['m1']));
    expect(geradas.map((c) => c.matriculaId)).toEqual(['m2']);
  });
});

describe('competenciaDoMes', () => {
  it('converte o mês e recusa formatos inválidos', () => {
    expect(competenciaDoMes('2026-12')).toBe('2026-12-01');
    expect(() => competenciaDoMes('2026-13')).toThrow();
    expect(() => competenciaDoMes('dez/2026')).toThrow();
  });
});
