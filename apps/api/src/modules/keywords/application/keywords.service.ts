import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TenantKeywordOrmEntity } from '@licitamais/database';
import { Env } from '@licitamais/config';

function normalizeKeyword(keyword: string): string {
  return keyword
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

@Injectable()
export class KeywordsService {
  constructor(
    @InjectRepository(TenantKeywordOrmEntity)
    private readonly keywords: Repository<TenantKeywordOrmEntity>,
    private readonly config: ConfigService<Env, true>,
  ) {}

  private maxPerTenant(): number {
    return Number(process.env.KEYWORDS_MAX_PER_TENANT ?? 10);
  }

  list(tenantId: string) {
    return this.keywords.find({
      where: { tenantId },
      order: { createdAt: 'DESC' },
    });
  }

  /** Active keywords across all tenants — used by sync worker */
  listAllActive() {
    return this.keywords.find({
      where: { active: true },
      order: { createdAt: 'ASC' },
    });
  }

  async getById(tenantId: string, id: string) {
    const row = await this.keywords.findOne({ where: { id, tenantId } });
    if (!row) throw new NotFoundException('Palavra-chave não encontrada');
    return row;
  }

  async create(
    tenantId: string,
    userId: string,
    input: { keyword: string; uf?: string },
  ) {
    const keyword = input.keyword.trim();
    const keywordNormalized = normalizeKeyword(keyword);
    if (keywordNormalized.length < 2) {
      throw new BadRequestException('Palavra-chave inválida');
    }

    const uf = input.uf?.trim().toUpperCase() || null;
    const ufKey = uf ?? '';

    const activeCount = await this.keywords.count({
      where: { tenantId, active: true },
    });
    if (activeCount >= this.maxPerTenant()) {
      throw new BadRequestException(
        `Limite de ${this.maxPerTenant()} palavras-chave ativas por organização`,
      );
    }

    const existing = await this.keywords.findOne({
      where: { tenantId, keywordNormalized, ufKey },
    });
    if (existing) {
      throw new ConflictException('Palavra-chave já cadastrada');
    }

    return this.keywords.save(
      this.keywords.create({
        tenantId,
        userId,
        keyword,
        keywordNormalized,
        uf,
        ufKey,
        active: true,
      }),
    );
  }

  async update(
    tenantId: string,
    id: string,
    input: Partial<{ keyword: string; uf: string | null; active: boolean }>,
  ) {
    const row = await this.getById(tenantId, id);

    if (input.keyword != null) {
      const keyword = input.keyword.trim();
      const keywordNormalized = normalizeKeyword(keyword);
      if (keywordNormalized.length < 2) {
        throw new BadRequestException('Palavra-chave inválida');
      }
      row.keyword = keyword;
      row.keywordNormalized = keywordNormalized;
    }

    if (input.uf !== undefined) {
      const uf = input.uf?.trim().toUpperCase() || null;
      row.uf = uf;
      row.ufKey = uf ?? '';
    }

    if (input.active !== undefined) {
      if (input.active && !row.active) {
        const activeCount = await this.keywords.count({
          where: { tenantId, active: true },
        });
        if (activeCount >= this.maxPerTenant()) {
          throw new BadRequestException(
            `Limite de ${this.maxPerTenant()} palavras-chave ativas por organização`,
          );
        }
      }
      row.active = input.active;
    }

    try {
      return await this.keywords.save(row);
    } catch {
      throw new ConflictException('Palavra-chave já cadastrada');
    }
  }

  async remove(tenantId: string, id: string) {
    const row = await this.getById(tenantId, id);
    await this.keywords.remove(row);
    return { success: true };
  }
}
