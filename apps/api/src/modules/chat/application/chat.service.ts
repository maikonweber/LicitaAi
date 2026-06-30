import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ChatMessageOrmEntity, ChatSessionOrmEntity } from '@licitamais/database';
import { LLM_GATEWAY, LlmGateway } from '@licitamais/llm';
import { AiUsageService } from '../../llm/application/ai-usage.service';
import { QuotaService } from '../../billing/application/quota.service';
import { RagService } from '../../rag/application/rag.service';

export interface ChatAnswer {
  answer: string;
  citations: { documentId: string; page?: number; trecho: string }[];
}

export interface ChatStreamEvent {
  type: 'token' | 'citations' | 'done' | 'error';
  data: unknown;
}

@Injectable()
export class ChatService {
  constructor(
    @InjectRepository(ChatSessionOrmEntity) private readonly sessions: Repository<ChatSessionOrmEntity>,
    @InjectRepository(ChatMessageOrmEntity) private readonly messages: Repository<ChatMessageOrmEntity>,
    @Inject(LLM_GATEWAY) private readonly llm: LlmGateway,
    private readonly rag: RagService,
    private readonly aiUsage: AiUsageService,
    private readonly quota: QuotaService,
  ) {}

  async createSession(input: {
    tenantId: string;
    userId: string;
    licitacaoId?: string;
    title?: string;
  }): Promise<ChatSessionOrmEntity> {
    return this.sessions.save(
      this.sessions.create({
        tenantId: input.tenantId,
        userId: input.userId,
        licitacaoId: input.licitacaoId,
        title: input.title ?? 'Nova conversa',
      }),
    );
  }

  async listMessages(tenantId: string, sessionId: string) {
    const session = await this.sessions.findOne({ where: { id: sessionId, tenantId } });
    if (!session) throw new NotFoundException('Sessão não encontrada');
    return this.messages.find({ where: { sessionId }, order: { createdAt: 'ASC' } });
  }

  async ask(input: {
    tenantId: string;
    sessionId: string;
    question: string;
  }): Promise<ChatAnswer> {
    const session = await this.sessions.findOne({
      where: { id: input.sessionId, tenantId: input.tenantId },
    });
    if (!session) throw new NotFoundException('Sessão não encontrada');

    await this.quota.assertAiQuota(input.tenantId);

    await this.messages.save(
      this.messages.create({ sessionId: session.id, role: 'user', content: input.question }),
    );

    const retrieved = await this.rag.search({
      tenantId: input.tenantId,
      query: input.question,
      licitacaoId: session.licitacaoId,
      topK: 8,
    });

    const contexto = retrieved
      .map((r, i) => `[${i + 1}] (doc:${r.documentId}${r.page ? ` p.${r.page}` : ''})\n${r.content}`)
      .join('\n\n');

    const history = await this.messages.find({
      where: { sessionId: session.id },
      order: { createdAt: 'DESC' },
      take: 6,
    });
    const historyMessages = history
      .reverse()
      .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));

    const completion = await this.llm.complete({
      messages: [
        {
          role: 'system',
          content:
            'Você é um assistente especialista em licitações públicas brasileiras. ' +
            'Responda SOMENTE com base no CONTEXTO fornecido (trechos de editais). ' +
            'Cite as fontes usando os números entre colchetes [n]. ' +
            'Se a informação não estiver no contexto, diga claramente que não foi encontrada no edital. ' +
            'Responda em português do Brasil, de forma objetiva.',
        },
        ...historyMessages,
        {
          role: 'user',
          content: `CONTEXTO:\n${contexto || '(nenhum trecho encontrado)'}\n\nPERGUNTA: ${input.question}`,
        },
      ],
    });

    await this.aiUsage.record({
      tenantId: input.tenantId,
      feature: 'chat',
      model: completion.model,
      tokensIn: completion.tokensIn,
      tokensOut: completion.tokensOut,
      costUsd: completion.costUsd,
    });

    const citations = retrieved.slice(0, 3).map((r) => ({
      documentId: r.documentId,
      page: r.page,
      trecho: r.content.slice(0, 240),
    }));

    await this.messages.save(
      this.messages.create({
        sessionId: session.id,
        role: 'assistant',
        content: completion.content,
        citations,
        tokensIn: completion.tokensIn,
        tokensOut: completion.tokensOut,
        costUsd: String(completion.costUsd),
      }),
    );

    return { answer: completion.content, citations };
  }

  async *askStream(input: {
    tenantId: string;
    sessionId: string;
    question: string;
  }): AsyncGenerator<ChatStreamEvent> {
    const session = await this.sessions.findOne({
      where: { id: input.sessionId, tenantId: input.tenantId },
    });
    if (!session) {
      yield { type: 'error', data: { message: 'Sessão não encontrada' } };
      return;
    }

    try {
      await this.quota.assertAiQuota(input.tenantId);

      await this.messages.save(
        this.messages.create({ sessionId: session.id, role: 'user', content: input.question }),
      );

      const retrieved = await this.rag.search({
        tenantId: input.tenantId,
        query: input.question,
        licitacaoId: session.licitacaoId,
        topK: 8,
      });

      const contexto = retrieved
        .map((r, i) => `[${i + 1}] (doc:${r.documentId}${r.page ? ` p.${r.page}` : ''})\n${r.content}`)
        .join('\n\n');

      const history = await this.messages.find({
        where: { sessionId: session.id },
        order: { createdAt: 'DESC' },
        take: 6,
      });
      const historyMessages = history
        .reverse()
        .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));

      const citations = retrieved.slice(0, 3).map((r) => ({
        documentId: r.documentId,
        page: r.page,
        trecho: r.content.slice(0, 240),
      }));

      yield { type: 'citations', data: citations };

      let fullAnswer = '';
      let usage = { model: '', tokensIn: 0, tokensOut: 0, costUsd: 0 };

      for await (const chunk of this.llm.stream({
        messages: [
          {
            role: 'system',
            content:
              'Você é um assistente especialista em licitações públicas brasileiras. ' +
              'Responda SOMENTE com base no CONTEXTO fornecido (trechos de editais). ' +
              'Cite as fontes usando os números entre colchetes [n]. ' +
              'Se a informação não estiver no contexto, diga claramente que não foi encontrada no edital. ' +
              'Responda em português do Brasil, de forma objetiva.',
          },
          ...historyMessages,
          {
            role: 'user',
            content: `CONTEXTO:\n${contexto || '(nenhum trecho encontrado)'}\n\nPERGUNTA: ${input.question}`,
          },
        ],
      })) {
        if (chunk.delta) {
          fullAnswer += chunk.delta;
          yield { type: 'token', data: { delta: chunk.delta } };
        }
        if (chunk.done) {
          usage = {
            model: chunk.model ?? '',
            tokensIn: chunk.tokensIn ?? 0,
            tokensOut: chunk.tokensOut ?? 0,
            costUsd: chunk.costUsd ?? 0,
          };
        }
      }

      await this.aiUsage.record({
        tenantId: input.tenantId,
        feature: 'chat',
        model: usage.model,
        tokensIn: usage.tokensIn,
        tokensOut: usage.tokensOut,
        costUsd: usage.costUsd,
      });

      await this.messages.save(
        this.messages.create({
          sessionId: session.id,
          role: 'assistant',
          content: fullAnswer,
          citations,
          tokensIn: usage.tokensIn,
          tokensOut: usage.tokensOut,
          costUsd: String(usage.costUsd),
        }),
      );

      yield { type: 'done', data: { answer: fullAnswer } };
    } catch (e) {
      yield { type: 'error', data: { message: (e as Error).message } };
    }
  }
}
