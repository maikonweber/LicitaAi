import { IQuery, IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { LICITACAO_REPO, LicitacaoDto, LicitacaoRepository } from '../../domain/repositories/licitacao.repository';
import { PncpArquivosService } from '../../infrastructure/pncp-arquivos.service';

export class ObterLicitacaoQuery implements IQuery {
  constructor(readonly id: string) {}
}

@QueryHandler(ObterLicitacaoQuery)
export class ObterLicitacaoHandler implements IQueryHandler<ObterLicitacaoQuery> {
  constructor(
    @Inject(LICITACAO_REPO) private readonly repo: LicitacaoRepository,
    private readonly pncpArquivos: PncpArquivosService,
  ) {}

  async execute(query: ObterLicitacaoQuery): Promise<LicitacaoDto> {
    const licitacao = await this.repo.findById(query.id);
    if (!licitacao) throw new NotFoundException('Licitação não encontrada');

    const raw = licitacao.raw ?? {};
    const orgao = (raw.orgaoEntidade ?? {}) as { cnpj?: string };
    const cached = Array.isArray(raw.arquivos) ? (raw.arquivos as never[]) : undefined;

    const pncpDocs = await this.pncpArquivos.listForCompra({
      cnpj: orgao.cnpj,
      ano: typeof raw.anoCompra === 'number' ? raw.anoCompra : Number(raw.anoCompra),
      sequencial:
        typeof raw.sequencialCompra === 'number'
          ? raw.sequencialCompra
          : Number(raw.sequencialCompra),
      pncpId: licitacao.pncpId,
      cached,
    });

    const localDocs = licitacao.documentos ?? [];
    const byPncpId = new Map(
      localDocs.filter((d) => d.pncpDocId).map((d) => [d.pncpDocId as string, d]),
    );
    const byName = new Map(
      localDocs
        .filter((d) => d.nome)
        .map((d) => [d.nome!.toLowerCase(), d]),
    );

    const mergedPncp = pncpDocs.map((p) => {
      const local = byPncpId.get(p.id) ?? byName.get(p.nome.toLowerCase());
      if (!local) {
        return { ...p, pncpDocId: p.id, hasStoredFile: false };
      }
      return {
        ...p,
        id: local.id,
        status: local.status ?? p.status,
        fonte: 'pncp' as const,
        pncpDocId: p.id,
        url: p.url,
        hasStoredFile: Boolean(local.hasStoredFile),
      };
    });

    const pncpKeys = new Set(mergedPncp.map((d) => d.pncpDocId ?? d.id));
    const pncpNames = new Set(mergedPncp.map((d) => d.nome.toLowerCase()));
    const extraUploads = localDocs.filter((d) => {
      if (d.pncpDocId && pncpKeys.has(d.pncpDocId)) return false;
      if (d.nome && pncpNames.has(d.nome.toLowerCase())) return false;
      return true;
    });

    const { raw: _raw, ...rest } = licitacao;
    return { ...rest, documentos: [...mergedPncp, ...extraUploads] };
  }
}
