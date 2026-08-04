import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Env } from '@licitamais/config';

export interface PncpArquivoDto {
  id: string;
  nome: string;
  tipo?: string;
  status?: string;
  url?: string;
  dataPublicacao?: string;
  fonte: 'pncp' | 'upload';
}

interface PncpArquivoRaw {
  uri?: string;
  url?: string;
  titulo?: string;
  tipoDocumentoNome?: string;
  sequencialDocumento?: number;
  statusAtivo?: boolean;
  dataPublicacaoPncp?: string;
}

@Injectable()
export class PncpArquivosService {
  private readonly logger = new Logger(PncpArquivosService.name);

  constructor(private readonly config: ConfigService<Env, true>) {}

  async listForCompra(input: {
    cnpj?: string;
    ano?: number;
    sequencial?: number;
    pncpId?: string;
    cached?: PncpArquivoRaw[];
  }): Promise<PncpArquivoDto[]> {
    const refs = resolveCompraRefs(input);
    if (refs) {
      try {
        const remote = await this.fetchRemote(refs.cnpj, refs.ano, refs.sequencial);
        if (remote.length) return remote;
      } catch (err) {
        this.logger.warn(
          `PNCP arquivos ${refs.cnpj}/${refs.ano}/${refs.sequencial}: ${(err as Error).message}`,
        );
      }
    }

    const mapRefs = refs
      ? { ...refs, base: this.pncpApiBase() }
      : undefined;
    return (input.cached ?? []).map((a, i) => this.mapRaw(a, i, mapRefs));
  }

  private pncpApiBase(): string {
    // Official download/list host uses /pncp-api (not /api/pncp) in production.
    const configured =
      process.env.PNCP_API_URL?.trim() ||
      this.config.get('PNCP_BASE_URL')?.replace(/\/consulta\/?$/, '/pncp');
    if (configured) return configured.replace(/\/$/, '');
    return 'https://pncp.gov.br/pncp-api';
  }

  private async fetchRemote(
    cnpj: string,
    ano: number,
    sequencial: number,
  ): Promise<PncpArquivoDto[]> {
    const base = this.pncpApiBase();
    const url = `${base}/v1/orgaos/${cnpj}/compras/${ano}/${sequencial}/arquivos`;
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'LicitaMais/1.0 (+https://licitacao.muttercorp.com.br)',
      },
      signal: AbortSignal.timeout(20000),
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const json = (await res.json()) as PncpArquivoRaw[] | { data?: PncpArquivoRaw[] };
    const items = Array.isArray(json) ? json : (json.data ?? []);
    return items.map((a, i) => this.mapRaw(a, i, { cnpj, ano, sequencial, base }));
  }

  private mapRaw(
    a: PncpArquivoRaw,
    index: number,
    refs?: { cnpj: string; ano: number; sequencial: number; base: string },
  ): PncpArquivoDto {
    const seq = a.sequencialDocumento ?? index + 1;
    const base = refs?.base ?? this.pncpApiBase();
    let url = a.url ?? a.uri;

    if (url?.startsWith('/')) {
      url = `${base}${url}`;
    }

    if (!url && refs) {
      url = `${base}/v1/orgaos/${refs.cnpj}/compras/${refs.ano}/${refs.sequencial}/arquivos/${seq}`;
    }

    return {
      id: `pncp-${seq}`,
      nome: a.titulo ?? `Documento ${seq}`,
      tipo: a.tipoDocumentoNome,
      status: a.statusAtivo === false ? 'INATIVO' : 'PNCP',
      url,
      dataPublicacao: a.dataPublicacaoPncp,
      fonte: 'pncp',
    };
  }
}

export function resolveCompraRefs(input: {
  cnpj?: string;
  ano?: number;
  sequencial?: number;
  pncpId?: string;
}): { cnpj: string; ano: number; sequencial: number } | null {
  if (input.cnpj && input.ano && input.sequencial) {
    return {
      cnpj: input.cnpj.replace(/\D/g, ''),
      ano: input.ano,
      sequencial: input.sequencial,
    };
  }

  const m = input.pncpId?.match(/^(\d{14})-1-(\d+)\/(\d{4})$/);
  if (!m) return null;
  return {
    cnpj: m[1],
    sequencial: Number(m[2]),
    ano: Number(m[3]),
  };
}
