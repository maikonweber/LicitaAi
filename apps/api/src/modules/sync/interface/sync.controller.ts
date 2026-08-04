import { Controller, Post, UseGuards } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Queue } from 'bullmq';
import { Role } from '@licitamais/shared-kernel';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { Roles } from '../../../common/decorators/auth.decorators';
import { QUEUE_SYNC_LICITACOES } from '../../queue/queue.module';

@ApiTags('Sync')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('admin/sync')
export class SyncController {
  constructor(
    @InjectQueue(QUEUE_SYNC_LICITACOES) private readonly syncQueue: Queue,
  ) {}

  @Post('licitacoes')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Enfileira sync PNCP de licitações (keywords ativas)' })
  async enqueueLicitacoes() {
    const job = await this.syncQueue.add(
      'sync',
      { triggeredBy: 'admin' },
      { removeOnComplete: 100, removeOnFail: 50 },
    );
    return { queued: true, jobId: job.id };
  }
}
