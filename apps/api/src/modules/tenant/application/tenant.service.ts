import { BadRequestException, Injectable } from '@nestjs/common';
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
import { isDiscordWebhookUrl } from '../../alerts/domain/alert-channels';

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

    const settings = (tenant.settings ?? {}) as Record<string, unknown>;
    const discordWebhookUrl =
      typeof settings.discordWebhookUrl === 'string' ? settings.discordWebhookUrl : null;

    return {
      ...tenant,
      subscription,
      notificationChannels: {
        discordWebhookUrl,
        discordConfigured: Boolean(discordWebhookUrl),
      },
    };
  }

  async updateNotificationSettings(
    tenantId: string,
    input: { discordWebhookUrl?: string | null },
  ) {
    const tenant = await this.tenants.findOne({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundError('Tenant', tenantId);

    const settings = { ...(tenant.settings ?? {}) } as Record<string, unknown>;

    if (input.discordWebhookUrl !== undefined) {
      const raw = input.discordWebhookUrl?.trim() ?? '';
      if (!raw) {
        delete settings.discordWebhookUrl;
      } else if (!isDiscordWebhookUrl(raw)) {
        throw new BadRequestException(
          'URL de webhook Discord inválida. Use o formato https://discord.com/api/webhooks/...',
        );
      } else {
        settings.discordWebhookUrl = raw;
      }
    }

    tenant.settings = settings;
    await this.tenants.save(tenant);

    const discordWebhookUrl =
      typeof settings.discordWebhookUrl === 'string' ? settings.discordWebhookUrl : null;

    return {
      discordWebhookUrl,
      discordConfigured: Boolean(discordWebhookUrl),
    };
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
