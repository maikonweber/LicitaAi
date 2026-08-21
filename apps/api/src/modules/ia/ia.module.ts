import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LicitacaoOrmEntity, ResumoIaOrmEntity } from '@licitamais/database';
import { LlmModule } from '../llm/llm.module';
import { BillingModule } from '../billing/billing.module';
import { AiResumosController, IaController } from './interface/ia.controller';
import { IaService } from './application/ia.service';

@Module({
  imports: [LlmModule, BillingModule, TypeOrmModule.forFeature([LicitacaoOrmEntity, ResumoIaOrmEntity])],
  controllers: [IaController, AiResumosController],
  providers: [IaService],
  exports: [IaService],
})
export class IaModule {}
