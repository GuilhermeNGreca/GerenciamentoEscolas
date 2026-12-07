CREATE TYPE "public"."metodo_pagamento" AS ENUM('pix', 'boleto', 'cartao', 'dinheiro');--> statement-breakpoint
CREATE TYPE "public"."papel_membro" AS ENUM('dono', 'gestor', 'professor');--> statement-breakpoint
CREATE TYPE "public"."periodicidade_plano" AS ENUM('mensal', 'trimestral', 'semestral', 'anual', 'pacote');--> statement-breakpoint
CREATE TYPE "public"."status_cobranca" AS ENUM('pendente', 'paga', 'atrasada', 'cancelada');--> statement-breakpoint
CREATE TYPE "public"."status_lead" AS ENUM('novo', 'contatado', 'aula_experimental', 'matriculado', 'perdido');--> statement-breakpoint
CREATE TYPE "public"."status_matricula" AS ENUM('ativa', 'pausada', 'cancelada');--> statement-breakpoint
CREATE TABLE "avisos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"arquivado_em" timestamp with time zone,
	"escola_id" uuid NOT NULL,
	"turma_id" uuid,
	"titulo" text NOT NULL,
	"mensagem" text NOT NULL,
	"enviado_por" uuid
);
--> statement-breakpoint
CREATE TABLE "leads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"arquivado_em" timestamp with time zone,
	"escola_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"telefone" text,
	"modalidade_interesse" text,
	"origem" text,
	"status" "status_lead" DEFAULT 'novo' NOT NULL,
	"data_aula_experimental" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "presencas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"arquivado_em" timestamp with time zone,
	"escola_id" uuid NOT NULL,
	"turma_id" uuid NOT NULL,
	"aluno_id" uuid NOT NULL,
	"data" date NOT NULL,
	"presente" boolean NOT NULL,
	"registrado_por" uuid,
	CONSTRAINT "presencas_turma_id_aluno_id_data_key" UNIQUE("turma_id","aluno_id","data")
);
--> statement-breakpoint
CREATE TABLE "escolas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"arquivado_em" timestamp with time zone,
	"nome" text NOT NULL,
	"slug" text NOT NULL,
	"telefone" text,
	"cidade" text,
	"uf" char(2),
	"logo_url" text,
	CONSTRAINT "escolas_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "membros_escola" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"arquivado_em" timestamp with time zone,
	"escola_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"papel" "papel_membro" NOT NULL,
	"nome" text NOT NULL,
	CONSTRAINT "membros_escola_escola_id_id_key" UNIQUE("escola_id","id"),
	CONSTRAINT "membros_escola_escola_id_user_id_key" UNIQUE("escola_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "cobrancas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"arquivado_em" timestamp with time zone,
	"escola_id" uuid NOT NULL,
	"matricula_id" uuid NOT NULL,
	"aluno_id" uuid NOT NULL,
	"descricao" text NOT NULL,
	"valor_centavos" integer NOT NULL,
	"vencimento" date NOT NULL,
	"status" "status_cobranca" DEFAULT 'pendente' NOT NULL,
	"pago_em" timestamp with time zone,
	"metodo" "metodo_pagamento",
	"id_externo" text,
	CONSTRAINT "cobrancas_id_externo_unique" UNIQUE("id_externo"),
	CONSTRAINT "cobrancas_valor_centavos_check" CHECK ("cobrancas"."valor_centavos" >= 0),
	CONSTRAINT "cobrancas_pago_em_check" CHECK ("cobrancas"."status" <> 'paga' or "cobrancas"."pago_em" is not null)
);
--> statement-breakpoint
CREATE TABLE "matriculas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"arquivado_em" timestamp with time zone,
	"escola_id" uuid NOT NULL,
	"aluno_id" uuid NOT NULL,
	"turma_id" uuid NOT NULL,
	"plano_id" uuid NOT NULL,
	"dia_vencimento" smallint NOT NULL,
	"desconto_centavos" integer DEFAULT 0 NOT NULL,
	"status" "status_matricula" DEFAULT 'ativa' NOT NULL,
	"data_inicio" date NOT NULL,
	"data_fim" date,
	CONSTRAINT "matriculas_escola_id_id_key" UNIQUE("escola_id","id"),
	CONSTRAINT "matriculas_dia_vencimento_check" CHECK ("matriculas"."dia_vencimento" between 1 and 28),
	CONSTRAINT "matriculas_desconto_centavos_check" CHECK ("matriculas"."desconto_centavos" >= 0),
	CONSTRAINT "matriculas_datas_check" CHECK ("matriculas"."data_fim" is null or "matriculas"."data_fim" >= "matriculas"."data_inicio")
);
--> statement-breakpoint
CREATE TABLE "planos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"arquivado_em" timestamp with time zone,
	"escola_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"valor_centavos" integer NOT NULL,
	"periodicidade" "periodicidade_plano" NOT NULL,
	"quantidade_aulas" integer,
	CONSTRAINT "planos_escola_id_id_key" UNIQUE("escola_id","id"),
	CONSTRAINT "planos_valor_centavos_check" CHECK ("planos"."valor_centavos" >= 0),
	CONSTRAINT "planos_quantidade_aulas_check" CHECK ("planos"."quantidade_aulas" is null or "planos"."quantidade_aulas" > 0)
);
--> statement-breakpoint
CREATE TABLE "modalidades" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"arquivado_em" timestamp with time zone,
	"escola_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"descricao" text,
	CONSTRAINT "modalidades_escola_id_id_key" UNIQUE("escola_id","id")
);
--> statement-breakpoint
CREATE TABLE "niveis" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"arquivado_em" timestamp with time zone,
	"escola_id" uuid NOT NULL,
	"modalidade_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"ordem" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "niveis_escola_id_id_key" UNIQUE("escola_id","id")
);
--> statement-breakpoint
CREATE TABLE "alunos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"arquivado_em" timestamp with time zone,
	"escola_id" uuid NOT NULL,
	"responsavel_id" uuid,
	"user_id" uuid,
	"nome" text NOT NULL,
	"data_nascimento" date,
	"telefone" text,
	"observacoes_saude" text,
	"nivel_id" uuid,
	CONSTRAINT "alunos_escola_id_id_key" UNIQUE("escola_id","id")
);
--> statement-breakpoint
CREATE TABLE "responsaveis" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"arquivado_em" timestamp with time zone,
	"escola_id" uuid NOT NULL,
	"user_id" uuid,
	"nome" text NOT NULL,
	"telefone" text,
	"email" text,
	"cpf" text,
	CONSTRAINT "responsaveis_escola_id_id_key" UNIQUE("escola_id","id")
);
--> statement-breakpoint
CREATE TABLE "horarios_turma" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"arquivado_em" timestamp with time zone,
	"escola_id" uuid NOT NULL,
	"turma_id" uuid NOT NULL,
	"dia_semana" smallint NOT NULL,
	"hora_inicio" time NOT NULL,
	"hora_fim" time NOT NULL,
	CONSTRAINT "horarios_turma_dia_semana_check" CHECK ("horarios_turma"."dia_semana" between 0 and 6),
	CONSTRAINT "horarios_turma_horas_check" CHECK ("horarios_turma"."hora_fim" > "horarios_turma"."hora_inicio")
);
--> statement-breakpoint
CREATE TABLE "turmas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"arquivado_em" timestamp with time zone,
	"escola_id" uuid NOT NULL,
	"modalidade_id" uuid NOT NULL,
	"professor_id" uuid,
	"nome" text NOT NULL,
	"capacidade" integer,
	"faixa_etaria_min" integer,
	"faixa_etaria_max" integer,
	"ativa" boolean DEFAULT true NOT NULL,
	CONSTRAINT "turmas_escola_id_id_key" UNIQUE("escola_id","id"),
	CONSTRAINT "turmas_capacidade_check" CHECK ("turmas"."capacidade" is null or "turmas"."capacidade" > 0),
	CONSTRAINT "turmas_faixa_etaria_check" CHECK ("turmas"."faixa_etaria_min" is null or "turmas"."faixa_etaria_max" is null or "turmas"."faixa_etaria_min" <= "turmas"."faixa_etaria_max")
);
--> statement-breakpoint
ALTER TABLE "avisos" ADD CONSTRAINT "avisos_escola_id_escolas_id_fk" FOREIGN KEY ("escola_id") REFERENCES "public"."escolas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "avisos" ADD CONSTRAINT "avisos_turma_fk" FOREIGN KEY ("escola_id","turma_id") REFERENCES "public"."turmas"("escola_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "avisos" ADD CONSTRAINT "avisos_enviado_por_fk" FOREIGN KEY ("escola_id","enviado_por") REFERENCES "public"."membros_escola"("escola_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_escola_id_escolas_id_fk" FOREIGN KEY ("escola_id") REFERENCES "public"."escolas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presencas" ADD CONSTRAINT "presencas_escola_id_escolas_id_fk" FOREIGN KEY ("escola_id") REFERENCES "public"."escolas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presencas" ADD CONSTRAINT "presencas_turma_fk" FOREIGN KEY ("escola_id","turma_id") REFERENCES "public"."turmas"("escola_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presencas" ADD CONSTRAINT "presencas_aluno_fk" FOREIGN KEY ("escola_id","aluno_id") REFERENCES "public"."alunos"("escola_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presencas" ADD CONSTRAINT "presencas_registrado_por_fk" FOREIGN KEY ("escola_id","registrado_por") REFERENCES "public"."membros_escola"("escola_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "membros_escola" ADD CONSTRAINT "membros_escola_escola_id_escolas_id_fk" FOREIGN KEY ("escola_id") REFERENCES "public"."escolas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "membros_escola" ADD CONSTRAINT "membros_escola_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cobrancas" ADD CONSTRAINT "cobrancas_escola_id_escolas_id_fk" FOREIGN KEY ("escola_id") REFERENCES "public"."escolas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cobrancas" ADD CONSTRAINT "cobrancas_matricula_fk" FOREIGN KEY ("escola_id","matricula_id") REFERENCES "public"."matriculas"("escola_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cobrancas" ADD CONSTRAINT "cobrancas_aluno_fk" FOREIGN KEY ("escola_id","aluno_id") REFERENCES "public"."alunos"("escola_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matriculas" ADD CONSTRAINT "matriculas_escola_id_escolas_id_fk" FOREIGN KEY ("escola_id") REFERENCES "public"."escolas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matriculas" ADD CONSTRAINT "matriculas_aluno_fk" FOREIGN KEY ("escola_id","aluno_id") REFERENCES "public"."alunos"("escola_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matriculas" ADD CONSTRAINT "matriculas_turma_fk" FOREIGN KEY ("escola_id","turma_id") REFERENCES "public"."turmas"("escola_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matriculas" ADD CONSTRAINT "matriculas_plano_fk" FOREIGN KEY ("escola_id","plano_id") REFERENCES "public"."planos"("escola_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planos" ADD CONSTRAINT "planos_escola_id_escolas_id_fk" FOREIGN KEY ("escola_id") REFERENCES "public"."escolas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "modalidades" ADD CONSTRAINT "modalidades_escola_id_escolas_id_fk" FOREIGN KEY ("escola_id") REFERENCES "public"."escolas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "niveis" ADD CONSTRAINT "niveis_escola_id_escolas_id_fk" FOREIGN KEY ("escola_id") REFERENCES "public"."escolas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "niveis" ADD CONSTRAINT "niveis_modalidade_fk" FOREIGN KEY ("escola_id","modalidade_id") REFERENCES "public"."modalidades"("escola_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alunos" ADD CONSTRAINT "alunos_escola_id_escolas_id_fk" FOREIGN KEY ("escola_id") REFERENCES "public"."escolas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alunos" ADD CONSTRAINT "alunos_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alunos" ADD CONSTRAINT "alunos_responsavel_fk" FOREIGN KEY ("escola_id","responsavel_id") REFERENCES "public"."responsaveis"("escola_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alunos" ADD CONSTRAINT "alunos_nivel_fk" FOREIGN KEY ("escola_id","nivel_id") REFERENCES "public"."niveis"("escola_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "responsaveis" ADD CONSTRAINT "responsaveis_escola_id_escolas_id_fk" FOREIGN KEY ("escola_id") REFERENCES "public"."escolas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "responsaveis" ADD CONSTRAINT "responsaveis_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "horarios_turma" ADD CONSTRAINT "horarios_turma_escola_id_escolas_id_fk" FOREIGN KEY ("escola_id") REFERENCES "public"."escolas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "horarios_turma" ADD CONSTRAINT "horarios_turma_turma_fk" FOREIGN KEY ("escola_id","turma_id") REFERENCES "public"."turmas"("escola_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turmas" ADD CONSTRAINT "turmas_escola_id_escolas_id_fk" FOREIGN KEY ("escola_id") REFERENCES "public"."escolas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turmas" ADD CONSTRAINT "turmas_modalidade_fk" FOREIGN KEY ("escola_id","modalidade_id") REFERENCES "public"."modalidades"("escola_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turmas" ADD CONSTRAINT "turmas_professor_fk" FOREIGN KEY ("escola_id","professor_id") REFERENCES "public"."membros_escola"("escola_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "avisos_escola_id_idx" ON "avisos" USING btree ("escola_id");--> statement-breakpoint
CREATE INDEX "avisos_turma_id_idx" ON "avisos" USING btree ("turma_id");--> statement-breakpoint
CREATE INDEX "leads_escola_id_status_idx" ON "leads" USING btree ("escola_id","status");--> statement-breakpoint
CREATE INDEX "presencas_escola_id_idx" ON "presencas" USING btree ("escola_id");--> statement-breakpoint
CREATE INDEX "presencas_aluno_id_idx" ON "presencas" USING btree ("aluno_id");--> statement-breakpoint
CREATE INDEX "membros_escola_user_id_idx" ON "membros_escola" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "cobrancas_escola_id_status_vencimento_idx" ON "cobrancas" USING btree ("escola_id","status","vencimento");--> statement-breakpoint
CREATE INDEX "cobrancas_matricula_id_idx" ON "cobrancas" USING btree ("matricula_id");--> statement-breakpoint
CREATE INDEX "cobrancas_aluno_id_idx" ON "cobrancas" USING btree ("aluno_id");--> statement-breakpoint
CREATE INDEX "matriculas_aluno_id_idx" ON "matriculas" USING btree ("aluno_id");--> statement-breakpoint
CREATE INDEX "matriculas_turma_id_idx" ON "matriculas" USING btree ("turma_id");--> statement-breakpoint
CREATE INDEX "matriculas_plano_id_idx" ON "matriculas" USING btree ("plano_id");--> statement-breakpoint
CREATE INDEX "niveis_modalidade_id_idx" ON "niveis" USING btree ("modalidade_id");--> statement-breakpoint
CREATE INDEX "alunos_responsavel_id_idx" ON "alunos" USING btree ("responsavel_id");--> statement-breakpoint
CREATE INDEX "alunos_user_id_idx" ON "alunos" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "responsaveis_user_id_idx" ON "responsaveis" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "horarios_turma_escola_id_idx" ON "horarios_turma" USING btree ("escola_id");--> statement-breakpoint
CREATE INDEX "horarios_turma_turma_id_idx" ON "horarios_turma" USING btree ("turma_id");--> statement-breakpoint
CREATE INDEX "turmas_modalidade_id_idx" ON "turmas" USING btree ("modalidade_id");--> statement-breakpoint
CREATE INDEX "turmas_professor_id_idx" ON "turmas" USING btree ("professor_id");