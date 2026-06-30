import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';
import {
  InviteOrmEntity,
  MembershipOrmEntity,
  SubscriptionOrmEntity,
  TenantOrmEntity,
} from '@licitamais/database';
import { NotFoundError } from '@licitamais/shared-kernel';
import { QuotaService } from '../../billing/application/quota.service';

@Injectable()
export class TenantService {
  constructor(
    @InjectRepository(TenantOrmEntity) private readonly tenants: Repository<TenantOrmEntity>,
    @InjectRepository(MembershipOrmEntity) private readonly memberships: Repository<MembershipOrmEntity>,
    @InjectRepository(InviteOrmEntity) private readonly invites: Repository<InviteOrmEntity>,
    @InjectRepository(SubscriptionOrmEntity) private readonly subscriptions: Repository<SubscriptionOrmEntity>,
    private readonly quota: QuotaService,
  ) {}

  async getMyTenant(tenantId: string) {
    const tenant = await this.tenants.findOne({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundError('Tenant', tenantId);

    const subscription = await this.subscriptions.findOne({
      where: { tenantId },
      order: { createdAt: 'DESC' },
    });

    return { ...tenant, subscription };
  }

  async listMembers(tenantId: string) {
    return this.memberships.find({
      where: { tenantId },
      relations: ['user'],
    });
  }

  async inviteUser(tenantId: string, email: string, role: string) {
    await this.quota.assertSeatQuota(tenantId);
    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const invite = this.invites.create({
      tenantId,
      email: email.toLowerCase(),
      role,
      tokenHash,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });
    await this.invites.save(invite);

    return { inviteId: invite.id, token }; // token enviado por e-mail em produção
  }
}
