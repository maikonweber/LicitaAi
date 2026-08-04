import { MigrationInterface, QueryRunner } from "typeorm";

export class InitialSchema1785863942609 implements MigrationInterface {
    name = 'InitialSchema1785863942609'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "licitamais"."users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "email" character varying(255) NOT NULL, "password_hash" text NOT NULL, "name" text, "email_verified_at" TIMESTAMP WITH TIME ZONE, "mfa_secret" text, "mfa_enabled" boolean NOT NULL DEFAULT false, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "licitamais"."memberships" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "user_id" uuid NOT NULL, "role" text NOT NULL, "status" text NOT NULL DEFAULT 'ACTIVE', CONSTRAINT "UQ_7496a942c4958ee034f803461e8" UNIQUE ("tenant_id", "user_id"), CONSTRAINT "PK_25d28bd932097a9e90495ede7b4" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "licitamais"."plans" ("id" text NOT NULL, "name" text NOT NULL, "limits" jsonb NOT NULL, "price_cents" integer NOT NULL DEFAULT '0', CONSTRAINT "PK_3720521a81c7c24fe9b7202ba61" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "licitamais"."subscriptions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "plan_id" text NOT NULL, "provider" text NOT NULL, "provider_ref" text, "status" text NOT NULL, "trial_ends_at" TIMESTAMP WITH TIME ZONE, "current_period_end" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_a87248d73155605cf782be9ee5e" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "licitamais"."tenants" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" text NOT NULL, "slug" text NOT NULL, "status" text NOT NULL DEFAULT 'TRIAL', "tier" text NOT NULL DEFAULT 'SHARED', "settings" jsonb NOT NULL DEFAULT '{}', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_2310ecc5cb8be427097154b18fc" UNIQUE ("slug"), CONSTRAINT "PK_53be67a04681c66b87ee27c9321" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "licitamais"."invites" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "email" character varying(255) NOT NULL, "role" text NOT NULL, "token_hash" text NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "accepted_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_aa52e96b44a714372f4dd31a0af" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "licitamais"."unidades" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "orgao_id" uuid NOT NULL, "codigo" text, "nome" text NOT NULL, "uf" character(2), "municipio" text, CONSTRAINT "PK_3e728a664b48bbd90a355065233" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "licitamais"."categorias" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "nome" text NOT NULL, CONSTRAINT "UQ_de8a2d8979f7820616e31dc1e15" UNIQUE ("nome"), CONSTRAINT "PK_3886a26251605c571c6b4f861fe" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "licitamais"."itens" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "licitacao_id" uuid NOT NULL, "numero" integer, "descricao" text, "quantidade" numeric(18,4), "unidade_medida" text, "valor_unitario" numeric(18,2), "cnae" text, CONSTRAINT "PK_b090d1e0e0721a15b3f9f0c6f0e" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "licitamais"."documentos" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "licitacao_id" uuid, "nome" text NOT NULL, "storage_key" text NOT NULL, "mime_type" text, "size_bytes" bigint, "pncp_doc_id" text, "status" text NOT NULL DEFAULT 'PENDING', "pages" integer, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_30b7ee230a352e7582842d1dc02" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_df0b9d8fa2a269d169f9690afa" ON "licitamais"."documentos" ("tenant_id", "status") `);
        await queryRunner.query(`CREATE TABLE "licitamais"."resumos_ia" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "licitacao_id" uuid NOT NULL, "objeto" text, "prazos" jsonb, "valor" jsonb, "exigencias" jsonb, "pontos_criticos" jsonb, "checklist" jsonb, "categorias" text array, "risco" text, "risco_justificativa" text, "model" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_5146d97170db0d6f7afafdf8ea1" UNIQUE ("tenant_id", "licitacao_id"), CONSTRAINT "PK_65e5e35c57ffdf9960930895f1b" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "licitamais"."licitacoes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "pncp_id" text NOT NULL, "content_hash" text NOT NULL, "orgao_id" uuid, "unidade_id" uuid, "categoria_id" uuid, "objeto" text NOT NULL, "modalidade" text, "situacao" text, "valor_estimado" numeric(18,2), "uf" character(2), "municipio" text, "data_publicacao" TIMESTAMP WITH TIME ZONE NOT NULL, "data_abertura" TIMESTAMP WITH TIME ZONE, "data_atualizacao" TIMESTAMP WITH TIME ZONE, "raw" jsonb, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_4351e4c757194a56926bf953de8" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_bed200a5da7a7558da3ef8ca67" ON "licitamais"."licitacoes" ("data_publicacao") `);
        await queryRunner.query(`CREATE INDEX "IDX_4c9dd33083aecb83de5ade28ef" ON "licitamais"."licitacoes" ("uf", "valor_estimado") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_d75cb1bcca4e419bfefcff9b00" ON "licitamais"."licitacoes" ("pncp_id") `);
        await queryRunner.query(`CREATE TABLE "licitamais"."orgaos" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "cnpj" text, "razao_social" text NOT NULL, "esfera" text, "poder" text, "uf" character(2), "municipio" text, CONSTRAINT "PK_747e65ab0b109b0c72f132f35a2" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "licitamais"."alert_rules" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "name" text NOT NULL, "criteria" jsonb NOT NULL, "channels" text array NOT NULL, "mode" text NOT NULL DEFAULT 'REALTIME', "active" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_ae580564f087ffab9d229225aec" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_7d476bd6a318518fdd435c49b0" ON "licitamais"."alert_rules" ("tenant_id") WHERE active = true`);
        await queryRunner.query(`CREATE TABLE "licitamais"."favorites" ("tenant_id" uuid NOT NULL, "user_id" uuid NOT NULL, "licitacao_id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_1d1d7e235e7ec629837cd53bdb9" PRIMARY KEY ("tenant_id", "user_id", "licitacao_id"))`);
        await queryRunner.query(`CREATE TABLE "licitamais"."filters" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "user_id" uuid NOT NULL, "name" text NOT NULL, "criteria" jsonb NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_0a3564db8ce9b0dcb991598944c" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_52179a4c54c9fa3ac8735f6ead" ON "licitamais"."filters" ("tenant_id", "user_id") `);
        await queryRunner.query(`CREATE TABLE "licitamais"."outbox_events" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid, "aggregate" text NOT NULL, "event_type" text NOT NULL, "payload" jsonb NOT NULL, "status" text NOT NULL DEFAULT 'PENDING', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "published_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_6689a16c00d09b8089f6237f1d2" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_ea401adb632ba4475103595c6a" ON "licitamais"."outbox_events" ("status", "created_at") WHERE status = 'PENDING'`);
        await queryRunner.query(`CREATE TABLE "licitamais"."audit_logs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "user_id" uuid, "action" text NOT NULL, "resource" text, "ip" inet, "metadata" jsonb, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_1bb179d048bbc581caa3b013439" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "licitamais"."doc_chunks" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "documento_id" uuid NOT NULL, "licitacao_id" uuid, "chunk_index" integer NOT NULL, "page" integer, "content" text NOT NULL, "qdrant_point_id" uuid NOT NULL, "token_count" integer, CONSTRAINT "PK_d6a8e23116a90eccfbdc1e5fc36" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_2825291fca947556e1b3394a5c" ON "licitamais"."doc_chunks" ("documento_id", "chunk_index") `);
        await queryRunner.query(`CREATE TABLE "licitamais"."chat_messages" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "session_id" uuid NOT NULL, "role" text NOT NULL, "content" text NOT NULL, "citations" jsonb, "tokens_in" integer, "tokens_out" integer, "cost_usd" numeric(10,6), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_40c55ee0e571e268b0d3cd37d10" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "licitamais"."chat_sessions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "user_id" uuid NOT NULL, "licitacao_id" uuid, "title" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_efc151a4aafa9a28b73dedc485f" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "licitamais"."ai_usage" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "feature" text NOT NULL, "model" text, "tokens_in" integer, "tokens_out" integer, "cost_usd" numeric(10,6), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_3dddab3a15520a9c3eba859195d" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_617bf5d2bf9b16fdecc904f05c" ON "licitamais"."ai_usage" ("tenant_id", "created_at") `);
        await queryRunner.query(`CREATE TABLE "licitamais"."invoices" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "subscription_id" uuid, "amount" numeric(12,2) NOT NULL, "currency" text NOT NULL DEFAULT 'BRL', "status" text NOT NULL, "provider_ref" text, "invoice_url" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_9127a7293dd58383738c5724292" UNIQUE ("provider_ref"), CONSTRAINT "PK_668cef7c22a427fd822cc1be3ce" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_701ba9039b36234c51b66a23b5" ON "licitamais"."invoices" ("tenant_id", "created_at") `);
        await queryRunner.query(`CREATE TABLE "licitamais"."webhook_events" ("id" text NOT NULL, "provider" text NOT NULL, "event_type" text NOT NULL, "processed_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_4cba37e6a0acb5e1fc49c34ebfd" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "licitamais"."memberships" ADD CONSTRAINT "FK_a9c14741084d57ac0ec0cb52af3" FOREIGN KEY ("tenant_id") REFERENCES "licitamais"."tenants"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "licitamais"."memberships" ADD CONSTRAINT "FK_7c1e2fdfed4f6838e0c05ae5051" FOREIGN KEY ("user_id") REFERENCES "licitamais"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "licitamais"."subscriptions" ADD CONSTRAINT "FK_f6ac03431c311ccb8bbd7d3af18" FOREIGN KEY ("tenant_id") REFERENCES "licitamais"."tenants"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "licitamais"."subscriptions" ADD CONSTRAINT "FK_e45fca5d912c3a2fab512ac25dc" FOREIGN KEY ("plan_id") REFERENCES "licitamais"."plans"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "licitamais"."invites" ADD CONSTRAINT "FK_a3ad8c552d7c4c5320758376c1b" FOREIGN KEY ("tenant_id") REFERENCES "licitamais"."tenants"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "licitamais"."unidades" ADD CONSTRAINT "FK_56f43eeda962b64f70b2902e018" FOREIGN KEY ("orgao_id") REFERENCES "licitamais"."orgaos"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "licitamais"."itens" ADD CONSTRAINT "FK_ddf716ff40db599c90fc7afce23" FOREIGN KEY ("licitacao_id") REFERENCES "licitamais"."licitacoes"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "licitamais"."documentos" ADD CONSTRAINT "FK_ecf612fa553b6611760c73ebedc" FOREIGN KEY ("licitacao_id") REFERENCES "licitamais"."licitacoes"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "licitamais"."resumos_ia" ADD CONSTRAINT "FK_1d69aa53eeef5057ca7ebc039e1" FOREIGN KEY ("licitacao_id") REFERENCES "licitamais"."licitacoes"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "licitamais"."licitacoes" ADD CONSTRAINT "FK_b053f02fbd1b22dbb599a168d97" FOREIGN KEY ("orgao_id") REFERENCES "licitamais"."orgaos"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "licitamais"."licitacoes" ADD CONSTRAINT "FK_8a6164b6850b877029351bc4fbb" FOREIGN KEY ("unidade_id") REFERENCES "licitamais"."unidades"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "licitamais"."licitacoes" ADD CONSTRAINT "FK_c4abcbe28cfd7e9574a3e7abcf5" FOREIGN KEY ("categoria_id") REFERENCES "licitamais"."categorias"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "licitamais"."chat_messages" ADD CONSTRAINT "FK_0672782561e44d43febcfba2984" FOREIGN KEY ("session_id") REFERENCES "licitamais"."chat_sessions"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "licitamais"."chat_messages" DROP CONSTRAINT "FK_0672782561e44d43febcfba2984"`);
        await queryRunner.query(`ALTER TABLE "licitamais"."licitacoes" DROP CONSTRAINT "FK_c4abcbe28cfd7e9574a3e7abcf5"`);
        await queryRunner.query(`ALTER TABLE "licitamais"."licitacoes" DROP CONSTRAINT "FK_8a6164b6850b877029351bc4fbb"`);
        await queryRunner.query(`ALTER TABLE "licitamais"."licitacoes" DROP CONSTRAINT "FK_b053f02fbd1b22dbb599a168d97"`);
        await queryRunner.query(`ALTER TABLE "licitamais"."resumos_ia" DROP CONSTRAINT "FK_1d69aa53eeef5057ca7ebc039e1"`);
        await queryRunner.query(`ALTER TABLE "licitamais"."documentos" DROP CONSTRAINT "FK_ecf612fa553b6611760c73ebedc"`);
        await queryRunner.query(`ALTER TABLE "licitamais"."itens" DROP CONSTRAINT "FK_ddf716ff40db599c90fc7afce23"`);
        await queryRunner.query(`ALTER TABLE "licitamais"."unidades" DROP CONSTRAINT "FK_56f43eeda962b64f70b2902e018"`);
        await queryRunner.query(`ALTER TABLE "licitamais"."invites" DROP CONSTRAINT "FK_a3ad8c552d7c4c5320758376c1b"`);
        await queryRunner.query(`ALTER TABLE "licitamais"."subscriptions" DROP CONSTRAINT "FK_e45fca5d912c3a2fab512ac25dc"`);
        await queryRunner.query(`ALTER TABLE "licitamais"."subscriptions" DROP CONSTRAINT "FK_f6ac03431c311ccb8bbd7d3af18"`);
        await queryRunner.query(`ALTER TABLE "licitamais"."memberships" DROP CONSTRAINT "FK_7c1e2fdfed4f6838e0c05ae5051"`);
        await queryRunner.query(`ALTER TABLE "licitamais"."memberships" DROP CONSTRAINT "FK_a9c14741084d57ac0ec0cb52af3"`);
        await queryRunner.query(`DROP TABLE "licitamais"."webhook_events"`);
        await queryRunner.query(`DROP INDEX "licitamais"."IDX_701ba9039b36234c51b66a23b5"`);
        await queryRunner.query(`DROP TABLE "licitamais"."invoices"`);
        await queryRunner.query(`DROP INDEX "licitamais"."IDX_617bf5d2bf9b16fdecc904f05c"`);
        await queryRunner.query(`DROP TABLE "licitamais"."ai_usage"`);
        await queryRunner.query(`DROP TABLE "licitamais"."chat_sessions"`);
        await queryRunner.query(`DROP TABLE "licitamais"."chat_messages"`);
        await queryRunner.query(`DROP INDEX "licitamais"."IDX_2825291fca947556e1b3394a5c"`);
        await queryRunner.query(`DROP TABLE "licitamais"."doc_chunks"`);
        await queryRunner.query(`DROP TABLE "licitamais"."audit_logs"`);
        await queryRunner.query(`DROP INDEX "licitamais"."IDX_ea401adb632ba4475103595c6a"`);
        await queryRunner.query(`DROP TABLE "licitamais"."outbox_events"`);
        await queryRunner.query(`DROP INDEX "licitamais"."IDX_52179a4c54c9fa3ac8735f6ead"`);
        await queryRunner.query(`DROP TABLE "licitamais"."filters"`);
        await queryRunner.query(`DROP TABLE "licitamais"."favorites"`);
        await queryRunner.query(`DROP INDEX "licitamais"."IDX_7d476bd6a318518fdd435c49b0"`);
        await queryRunner.query(`DROP TABLE "licitamais"."alert_rules"`);
        await queryRunner.query(`DROP TABLE "licitamais"."orgaos"`);
        await queryRunner.query(`DROP INDEX "licitamais"."IDX_d75cb1bcca4e419bfefcff9b00"`);
        await queryRunner.query(`DROP INDEX "licitamais"."IDX_4c9dd33083aecb83de5ade28ef"`);
        await queryRunner.query(`DROP INDEX "licitamais"."IDX_bed200a5da7a7558da3ef8ca67"`);
        await queryRunner.query(`DROP TABLE "licitamais"."licitacoes"`);
        await queryRunner.query(`DROP TABLE "licitamais"."resumos_ia"`);
        await queryRunner.query(`DROP INDEX "licitamais"."IDX_df0b9d8fa2a269d169f9690afa"`);
        await queryRunner.query(`DROP TABLE "licitamais"."documentos"`);
        await queryRunner.query(`DROP TABLE "licitamais"."itens"`);
        await queryRunner.query(`DROP TABLE "licitamais"."categorias"`);
        await queryRunner.query(`DROP TABLE "licitamais"."unidades"`);
        await queryRunner.query(`DROP TABLE "licitamais"."invites"`);
        await queryRunner.query(`DROP TABLE "licitamais"."tenants"`);
        await queryRunner.query(`DROP TABLE "licitamais"."subscriptions"`);
        await queryRunner.query(`DROP TABLE "licitamais"."plans"`);
        await queryRunner.query(`DROP TABLE "licitamais"."memberships"`);
        await queryRunner.query(`DROP TABLE "licitamais"."users"`);
    }

}
