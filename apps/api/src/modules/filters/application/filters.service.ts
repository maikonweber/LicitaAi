import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FilterOrmEntity } from '@licitamais/database';

@Injectable()
export class FiltersService {
  constructor(
    @InjectRepository(FilterOrmEntity) private readonly filters: Repository<FilterOrmEntity>,
  ) {}

  list(tenantId: string, userId: string) {
    return this.filters.find({
      where: { tenantId, userId },
      order: { createdAt: 'DESC' },
    });
  }

  async getById(tenantId: string, userId: string, id: string) {
    const filter = await this.filters.findOne({ where: { id, tenantId, userId } });
    if (!filter) throw new NotFoundException('Filtro não encontrado');
    return filter;
  }

  create(tenantId: string, userId: string, input: { name: string; criteria: Record<string, unknown> }) {
    return this.filters.save(
      this.filters.create({
        tenantId,
        userId,
        name: input.name,
        criteria: input.criteria,
      }),
    );
  }

  async update(
    tenantId: string,
    userId: string,
    id: string,
    input: Partial<{ name: string; criteria: Record<string, unknown> }>,
  ) {
    const filter = await this.getById(tenantId, userId, id);
    Object.assign(filter, input);
    return this.filters.save(filter);
  }

  async remove(tenantId: string, userId: string, id: string) {
    const filter = await this.getById(tenantId, userId, id);
    await this.filters.remove(filter);
    return { success: true };
  }
}
