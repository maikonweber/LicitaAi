import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CqrsModule } from '@nestjs/cqrs';
import {
  TenantOrmEntity,
  MembershipOrmEntity,
  InviteOrmEntity,
  SubscriptionOrmEntity,
  UserOrmEntity,
} from '@licitamais/database';
import { TenantController } from './interface/tenant.controller';
import { TenantService } from './application/tenant.service';
import { BillingModule } from '../billing/billing.module';

@Module({
  imports: [
    CqrsModule,
    BillingModule,
    TypeOrmModule.forFeature([
      TenantOrmEntity,
      MembershipOrmEntity,
      InviteOrmEntity,
      SubscriptionOrmEntity,
      UserOrmEntity,
    ]),
  ],
  controllers: [TenantController],
  providers: [TenantService],
  exports: [TenantService],
})
export class TenantModule {}
