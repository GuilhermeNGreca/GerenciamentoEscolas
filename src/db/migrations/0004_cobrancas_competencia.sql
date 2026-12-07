ALTER TABLE "cobrancas" ADD COLUMN "competencia" date;--> statement-breakpoint
-- Cobranças já existentes: a competência é o mês do vencimento.
UPDATE "cobrancas" SET "competencia" = date_trunc('month', "vencimento")::date;--> statement-breakpoint
ALTER TABLE "cobrancas" ALTER COLUMN "competencia" SET NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "cobrancas_matricula_competencia_idx" ON "cobrancas" USING btree ("matricula_id","competencia") WHERE "cobrancas"."status" <> 'cancelada';--> statement-breakpoint
ALTER TABLE "cobrancas" ADD CONSTRAINT "cobrancas_competencia_check" CHECK (extract(day from "cobrancas"."competencia") = 1);
