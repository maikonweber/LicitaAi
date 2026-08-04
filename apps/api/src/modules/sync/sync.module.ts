import { Module } from '@nestjs/common';
import { SyncController } from './interface/sync.controller';

@Module({
  controllers: [SyncController],
})
export class SyncModule {}
