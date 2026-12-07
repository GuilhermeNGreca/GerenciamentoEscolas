import { z } from 'zod';

import { verificarAssinaturaWebhook } from '@/lib/auth/assinaturaWebhook';
import { enviarCodigo } from '@/lib/auth/enviarCodigo';

/**
 * Hook "Send SMS" do Supabase Auth: recebe o código de login do portal e o entrega pelo canal
 * configurado em src/lib/auth/enviarCodigo.ts. Configurado em supabase/config.jsonc (auth.hook).
 */

const payloadSchema = z.object({
  user: z.object({ phone: z.string().min(10) }),
  sms: z.object({ otp: z.string().min(4) }),
});

// Formato de erro esperado pelos hooks HTTP do Supabase Auth.
function erro(status: number, mensagem: string) {
  return Response.json({ error: { http_code: status, message: mensagem } }, { status });
}

export async function POST(request: Request) {
  const segredo = process.env.SUPABASE_AUTH_SEND_SMS_HOOK_SECRET;
  if (!segredo) {
    return erro(500, 'Hook de envio de código não configurado.');
  }

  const corpo = await request.text();
  const assinaturaValida = verificarAssinaturaWebhook({
    id: request.headers.get('webhook-id'),
    timestamp: request.headers.get('webhook-timestamp'),
    assinatura: request.headers.get('webhook-signature'),
    corpo,
    segredo,
  });
  if (!assinaturaValida) {
    return erro(401, 'Assinatura inválida.');
  }

  let json: unknown;
  try {
    json = JSON.parse(corpo);
  } catch {
    return erro(400, 'Corpo inválido.');
  }
  const payload = payloadSchema.safeParse(json);
  if (!payload.success) {
    return erro(400, 'Corpo inválido.');
  }

  try {
    await enviarCodigo({ telefone: payload.data.user.phone, codigo: payload.data.sms.otp });
  } catch (falha) {
    console.error(
      'Falha ao enviar o código de acesso:',
      falha instanceof Error ? falha.message : '',
    );
    return erro(500, 'Não foi possível enviar o código.');
  }

  return Response.json({});
}
