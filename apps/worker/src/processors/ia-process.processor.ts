import { Inject, Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { LLM_GATEWAY, LlmGateway } from '@licitamais/llm';
import { QUEUE_IA } from '../queues/queue.constants';

@Processor(QUEUE_IA)
export class IaProcessProcessor extends WorkerHost {
  private readonly logger = new Logger(IaProcessProcessor.name);

  constructor(@Inject(LLM_GATEWAY) private readonly llm: LlmGateway) {
    super();
  }

  async process(job: Job) {
    const eventType = String(job.data?.eventType ?? job.name);
    this.logger.log(`IA process job=${job.id} event=${eventType}`);

    const prompt = [
      {
        role: 'system' as const,
        content:
          'Você é um assistente de licitações públicas brasileiras. Resuma o evento em JSON {"summary": string, "risk": "low"|"medium"|"high"}.',
      },
      {
        role: 'user' as const,
        content: JSON.stringify(job.data ?? {}).slice(0, 8000),
      },
    ];

    try {
      const result = await this.llm.complete({
        messages: prompt,
        temperature: 0.2,
        maxTokens: 600,
      });
      return {
        ok: true,
        model: result.model,
        content: result.content,
        tokensIn: result.tokensIn,
        tokensOut: result.tokensOut,
      };
    } catch (e) {
      this.logger.warn(`IA job degraded: ${(e as Error).message}`);
      return { ok: false, error: (e as Error).message };
    }
  }
}
