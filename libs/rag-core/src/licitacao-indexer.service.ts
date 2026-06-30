import { Inject, Injectable, Logger } from '@nestjs/common';
import { LLM_GATEWAY, LlmGateway } from '@licitamais/llm';
import { LicitacaoVectorStore } from './licitacao-vector.store';

@Injectable()
export class LicitacaoIndexerService {
  private readonly logger = new Logger(LicitacaoIndexerService.name);

  constructor(
    private readonly vectorStore: LicitacaoVectorStore,
    @Inject(LLM_GATEWAY) private readonly llm: LlmGateway,
  ) {}

  async indexLicitacao(input: {
    id: string;
    objeto: string;
    uf?: string;
    valorEstimado?: number;
  }): Promise<void> {
    try {
      await this.vectorStore.ensureCollection();
      const [embedding] = await this.llm.embed({ input: [input.objeto] });
      await this.vectorStore.upsert({
        id: input.id,
        dense: embedding,
        payload: {
          licitacao_id: input.id,
          objeto: input.objeto,
          uf: input.uf,
          valor_estimado: input.valorEstimado,
        },
      });
    } catch (e) {
      this.logger.warn(`Falha ao indexar licitação ${input.id}: ${(e as Error).message}`);
    }
  }

  async semanticSearch(query: string, topK = 20, uf?: string[]) {
    const [embedding] = await this.llm.embed({ input: [query] });
    return this.vectorStore.search(embedding, topK, uf);
  }
}
