import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OutboxEventOrmEntity } from '@licitamais/database';
import { OutboxDispatcherService } from './outbox-dispatcher.service';

@Module({
  imports: [TypeOrmModule.forFeature([OutboxEventOrmEntity])],
  providers: [OutboxDispatcherService],
  exports: [OutboxDispatcherService],
})
export class EventsModule {}
