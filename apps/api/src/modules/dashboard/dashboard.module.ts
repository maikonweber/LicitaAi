import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  AlertRuleOrmEntity,
  AiUsageOrmEntity,
  DocumentoOrmEntity,
  LicitacaoOrmEntity,
  ResumoIaOrmEntity,
} from '@licitamais/database';
import { DashboardController } from './interface/dashboard.controller';
import { DashboardService } from './application/dashboard.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      LicitacaoOrmEntity,
      DocumentoOrmEntity,
      AlertRuleOrmEntity,
      AiUsageOrmEntity,
      ResumoIaOrmEntity,
    ]),
  ],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
