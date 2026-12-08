CREATE TYPE "public"."forma_de_emissao" AS ENUM('pix', 'boleto');--> statement-breakpoint
CREATE TYPE "public"."tipo_lembrete" AS ENUM('antes', 'no_dia', 'depois');--> statement-breakpoint
CREATE TABLE "lembretes_cobranca" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"arquivado_em" timestamp with time zone,
	"escola_id" uuid NOT NULL,
	"cobranca_id" uuid NOT NULL,
	"tipo" "tipo_lembrete" NOT NULL,
	"enviado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"id_mensagem" text,
	CONSTRAINT "lembretes_cobranca_cobranca_id_tipo_key" UNIQUE("cobranca_id","tipo")
);
--> statement-breakpoint
ALTER TABLE "cobrancas" ADD COLUMN "forma_emitida" "forma_de_emissao";--> statement-breakpoint
ALTER TABLE "cobrancas" ADD COLUMN "pix_copia_e_cola" text;--> statement-breakpoint
ALTER TABLE "cobrancas" ADD COLUMN "boleto_url" text;--> statement-breakpoint
ALTER TABLE "cobrancas" ADD COLUMN "boleto_linha_digitavel" text;--> statement-breakpoint
ALTER TABLE "cobrancas" ADD COLUMN "emitida_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "responsaveis" ADD COLUMN "cliente_id_externo" text;--> statement-breakpoint
ALTER TABLE "lembretes_cobranca" ADD CONSTRAINT "lembretes_cobranca_escola_id_escolas_id_fk" FOREIGN KEY ("escola_id") REFERENCES "public"."escolas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cobrancas" ADD CONSTRAINT "cobrancas_escola_id_id_key" UNIQUE("escola_id","id");--> statement-breakpoint
ALTER TABLE "lembretes_cobranca" ADD CONSTRAINT "lembretes_cobranca_cobranca_fk" FOREIGN KEY ("escola_id","cobranca_id") REFERENCES "public"."cobrancas"("escola_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lembretes_cobranca_escola_id_idx" ON "lembretes_cobranca" USING btree ("escola_id");
--> statement-breakpoint
-- Escrito à mão: lembretes só para a gestão (dono e gestor) da escola.
alter table public.lembretes_cobranca enable row level security;
--> statement-breakpoint
create policy lembretes_cobranca_select on public.lembretes_cobranca for select to authenticated
  using (public.eh_gestor_da_escola(escola_id));
--> statement-breakpoint
create policy lembretes_cobranca_insert on public.lembretes_cobranca for insert to authenticated
  with check (public.eh_gestor_da_escola(escola_id));
--> statement-breakpoint
create policy lembretes_cobranca_delete on public.lembretes_cobranca for delete to authenticated
  using (public.eh_gestor_da_escola(escola_id));
--> statement-breakpoint
create trigger definir_atualizado_em before update on public.lembretes_cobranca
  for each row execute function public.definir_atualizado_em();
