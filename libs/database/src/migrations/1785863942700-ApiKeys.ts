import { MigrationInterface, QueryRunner } from 'typeorm';

export class ApiKeys1785863942700 implements MigrationInterface {
  name = 'ApiKeys1785863942700';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "licitamais"."api_keys" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "tenant_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "name" character varying(80) NOT NULL,
        "key_prefix" character varying(16) NOT NULL,
        "key_hash" text NOT NULL,
        "scopes" jsonb NOT NULL DEFAULT '["mcp"]',
        "last_used_at" TIMESTAMP WITH TIME ZONE,
        "expires_at" TIMESTAMP WITH TIME ZONE,
        "revoked_at" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_api_keys_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_api_keys_key_prefix" UNIQUE ("key_prefix"),
        CONSTRAINT "FK_api_keys_tenant" FOREIGN KEY ("tenant_id") REFERENCES "licitamais"."tenants"("id") ON DELETE NO ACTION ON UPDATE NO ACTION,
        CONSTRAINT "FK_api_keys_user" FOREIGN KEY ("user_id") REFERENCES "licitamais"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_api_keys_tenant_id" ON "licitamais"."api_keys" ("tenant_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_api_keys_user_id" ON "licitamais"."api_keys" ("user_id")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "licitamais"."IDX_api_keys_user_id"`);
    await queryRunner.query(`DROP INDEX "licitamais"."IDX_api_keys_tenant_id"`);
    await queryRunner.query(`DROP TABLE "licitamais"."api_keys"`);
  }
}
