/**
 * Interface de envio de mensagens por WhatsApp. A implementação real deve usar SOMENTE a API
 * oficial da Meta (WhatsApp Cloud API). APIs não oficiais são proibidas no projeto.
 */

/** Telefone com DDI, só dígitos (ex.: 5535999990001). */
export type TelefoneWhatsApp = string;

export type MensagemDeTexto = {
  tipo: 'texto';
  para: TelefoneWhatsApp;
  texto: string;
};

/**
 * Mensagem de template aprovado pela Meta. É a única forma de iniciar conversa com quem não
 * escreveu para a escola nas últimas 24 h (lembretes de mensalidade, código de acesso etc.).
 */
export type MensagemDeTemplate = {
  tipo: 'template';
  para: TelefoneWhatsApp;
  template: string;
  idioma: 'pt_BR';
  parametros: string[];
};

export type MensagemWhatsApp = MensagemDeTexto | MensagemDeTemplate;

export type ResultadoEnvio = { idMensagem: string };

export interface ProvedorWhatsApp {
  readonly nome: string;
  enviar(mensagem: MensagemWhatsApp): Promise<ResultadoEnvio>;
}
