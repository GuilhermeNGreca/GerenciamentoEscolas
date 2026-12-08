import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { DadosEscolaForm } from '@/features/escolas/components/DadosEscolaForm';
import { obterDadosDaEscola } from '@/features/escolas/configuracao';
import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';
import { formatarTelefone } from '@/lib/format';

export const metadata: Metadata = { title: 'Dados da escola' };

export default async function DadosDaEscolaPage() {
  const { escola } = await exigirPapel(['dono', 'gestor']);
  const dados = await consultarComoUsuario((tx) => obterDadosDaEscola(tx, escola.id));
  if (!dados) notFound();

  return (
    <DadosEscolaForm
      valoresIniciais={{
        nome: dados.nome,
        telefone: dados.telefone ? formatarTelefone(dados.telefone) : '',
        cidade: dados.cidade ?? '',
        uf: dados.uf,
      }}
      linkDoMiniSite={`${process.env.NEXT_PUBLIC_APP_URL ?? ''}/e/${dados.slug}`}
    />
  );
}
