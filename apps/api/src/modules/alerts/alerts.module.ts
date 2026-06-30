import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AlertRuleOrmEntity } from '@licitamais/database';
import { AlertsController } from './interface/alerts.controller';
import { AlertsService } from './application/alerts.service';

@Module({
  imports: [TypeOrmModule.forFeature([AlertRuleOrmEntity])],
  controllers: [AlertsController],
  providers: [AlertsService],
})
export class AlertsModule {}
