import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DocumentoOrmEntity } from '@licitamais/database';
import { StorageModule } from '@licitamais/storage';
import { RagCoreModule } from '@licitamais/rag-core';
import { RagController } from './interface/rag.controller';
import { RagService } from './application/rag.service';

@Module({
  imports: [
    RagCoreModule,
    StorageModule,
    TypeOrmModule.forFeature([DocumentoOrmEntity]),
  ],
  controllers: [RagController],
  providers: [RagService],
  exports: [RagService],
})
export class RagModule {}
