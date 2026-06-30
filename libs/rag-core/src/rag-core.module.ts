import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DocChunkOrmEntity, DocumentoOrmEntity } from '@licitamais/database';
import { LlmModule } from '@licitamais/llm';
import { QdrantHybridStore } from './qdrant.store';
import { RagIndexerService } from './rag-indexer.service';

@Module({
  imports: [
    LlmModule,
    TypeOrmModule.forFeature([DocumentoOrmEntity, DocChunkOrmEntity]),
  ],
  providers: [QdrantHybridStore, RagIndexerService],
  exports: [QdrantHybridStore, RagIndexerService],
})
export class RagCoreModule {}
