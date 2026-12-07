ALTER TABLE "leads" ADD COLUMN "turma_interesse_id" uuid;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "observacoes" text;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "consentimento_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_turma_interesse_fk" FOREIGN KEY ("escola_id","turma_interesse_id") REFERENCES "public"."turmas"("escola_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "leads_escola_id_telefone_idx" ON "leads" USING btree ("escola_id","telefone");