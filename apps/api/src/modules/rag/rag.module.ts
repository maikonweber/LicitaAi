import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DocChunkOrmEntity, DocumentoOrmEntity } from '@licitamais/database';
import { RagController } from './interface/rag.controller';
import { RagService } from './application/rag.service';
import { ChunkingService } from './application/chunking.service';
import { QdrantVectorStore } from './infrastructure/qdrant.vector-store';
import { VECTOR_STORE } from './domain/vector-store';

@Module({
  imports: [TypeOrmModule.forFeature([DocumentoOrmEntity, DocChunkOrmEntity])],
  controllers: [RagController],
  providers: [
    RagService,
    ChunkingService,
    { provide: VECTOR_STORE, useClass: QdrantVectorStore },
  ],
  exports: [RagService, VECTOR_STORE],
})
export class RagModule {}
