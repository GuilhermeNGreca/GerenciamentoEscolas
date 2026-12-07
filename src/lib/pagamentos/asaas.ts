/**
 * Implementação FUTURA do provedor Asaas (https://docs.asaas.com). Ainda vazia de propósito:
 * nenhuma API real é chamada sem pedido explícito.
 *
 * Para implementar:
 * 1. Criar `criarProvedorAsaas(): ProvedorPagamentos` (interface em ./tipos.ts).
 *    - criarCliente     → POST /v3/customers (nome, cpfCnpj, email, mobilePhone)
 *    - criarCobranca    → POST /v3/payments (billingType PIX ou BOLETO, value em REAIS,
 *                         dueDate, description, externalReference = referenciaInterna);
 *                         para Pix, buscar o "copia e cola" em GET /v3/payments/{id}/pixQrCode
 *    - consultarCobranca → GET /v3/payments/{id}
 *    - cancelarCobranca  → DELETE /v3/payments/{id}
 *    Atenção: o Asaas trabalha em reais (decimal); converta de/para centavos só aqui.
 * 2. webhook.cabecalhoDoToken = 'asaas-access-token'; em interpretarEvento, traduzir
 *    PAYMENT_RECEIVED/PAYMENT_CONFIRMED → pagamento_confirmado, PAYMENT_OVERDUE → cobranca_vencida,
 *    PAYMENT_DELETED → cobranca_cancelada (validando o corpo com Zod).
 * 3. Variáveis em .env.local (nunca no código): ASAAS_API_KEY e ASAAS_API_URL
 *    (sandbox: https://api-sandbox.asaas.com, produção: https://api.asaas.com).
 * 4. Registrar o provedor em ./index.ts (PAGAMENTOS_PROVEDOR=asaas).
 */
export {};
