import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DocChunkOrmEntity, DocumentoOrmEntity } from '@licitamais/database';
import { LlmModule } from '@licitamais/llm';
import { QdrantHybridStore } from './qdrant.store';
import { LicitacaoVectorStore } from './licitacao-vector.store';
import { RagIndexerService } from './rag-indexer.service';
import { LicitacaoIndexerService } from './licitacao-indexer.service';

@Module({
  imports: [
    LlmModule,
    TypeOrmModule.forFeature([DocumentoOrmEntity, DocChunkOrmEntity]),
  ],
  providers: [QdrantHybridStore, LicitacaoVectorStore, RagIndexerService, LicitacaoIndexerService],
  exports: [QdrantHybridStore, LicitacaoVectorStore, RagIndexerService, LicitacaoIndexerService],
})
export class RagCoreModule {}
