import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AlertRuleOrmEntity, TenantOrmEntity } from '@licitamais/database';
import { BillingModule } from '../billing/billing.module';
import { AlertsController } from './interface/alerts.controller';
import { AlertsService } from './application/alerts.service';

@Module({
  imports: [BillingModule, TypeOrmModule.forFeature([AlertRuleOrmEntity, TenantOrmEntity])],
  controllers: [AlertsController],
  providers: [AlertsService],
})
export class AlertsModule {}
