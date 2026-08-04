import { readFileSync } from 'fs';
import { Logger } from '@nestjs/common';

export interface PncpLicitacaoRaw {
  numeroControlePNCP?: string;
  numeroCompra?: string;
  anoCompra?: number;
  sequencialCompra?: number;
  processo?: string;
  objetoCompra?: string;
  valorTotalEstimado?: number;
  dataPublicacaoPncp?: string;
  dataAberturaProposta?: string;
  dataEncerramentoProposta?: string;
  modalidadeNome?: string;
  situacaoCompraNome?: string;
  modoDisputaNome?: string;
  tipoInstrumentoConvocatorioNome?: string;
  srp?: boolean;
  usuarioNome?: string;
  informacaoComplementar?: string;
  linkSistemaOrigem?: string;
  linkProcessoEletronico?: string;
  amparoLegal?: { codigo?: number; nome?: string; descricao?: string };
  unidadeOrgao?: {
    ufSigla?: string;
    ufNome?: string;
    municipioNome?: string;
    nomeUnidade?: string;
    codigoIbge?: string;
  };
  orgaoEntidade?: {
    razaoSocial?: string;
    cnpj?: string;
    poderId?: string;
    esferaId?: string;
  };
  [key: string]: unknown;
}

export interface PncpFetchParams {
  dataInicial: string; // YYYYMMDD
  dataFinal: string; // YYYYMMDD
  codigoModalidadeContratacao: number;
  pagina?: number;
  tamanhoPagina?: number;
  uf?: string;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export class PncpClient {
  private readonly logger = new Logger(PncpClient.name);
  private failures = 0;
  private circuitOpenUntil = 0;

  constructor(private readonly baseUrl: string) {}

  async fetchLicitacoes(params: PncpFetchParams): Promise<{ data: PncpLicitacaoRaw[]; totalPages?: number }> {
    if (Date.now() < this.circuitOpenUntil) {
      throw new Error('Circuit breaker aberto para PNCP');
    }

    const pagina = params.pagina ?? 1;
    const tamanhoPagina = Math.max(params.tamanhoPagina ?? 50, 10);

    const url = new URL(`${this.baseUrl}/v1/contratacoes/publicacao`);
    url.searchParams.set('dataInicial', params.dataInicial);
    url.searchParams.set('dataFinal', params.dataFinal);
    url.searchParams.set(
      'codigoModalidadeContratacao',
      String(params.codigoModalidadeContratacao),
    );
    url.searchParams.set('pagina', String(pagina));
    url.searchParams.set('tamanhoPagina', String(tamanhoPagina));
    if (params.uf) {
      url.searchParams.set('uf', params.uf.toUpperCase());
    }

    const maxAttempts = 4;
    let lastErr: Error | undefined;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const res = await fetch(url.toString(), {
          headers: {
            Accept: 'application/json',
            'User-Agent': 'LicitaMais/1.0 (+https://licitacao.muttercorp.com.br)',
          },
          signal: AbortSignal.timeout(60000),
        });

        if (res.status === 429 || res.status === 503) {
          const backoff = Math.min(60_000, 8_000 * attempt);
          this.logger.warn(`PNCP ${res.status} — retry ${attempt}/${maxAttempts} em ${backoff}ms`);
          await sleep(backoff);
          lastErr = new Error(`PNCP ${res.status}: Too Many Requests`);
          continue;
        }

        if (!res.ok) {
          const body = await res.text().catch(() => '');
          throw new Error(`PNCP ${res.status}: ${res.statusText} ${body.slice(0, 200)}`);
        }

        this.failures = 0;
        const json = (await res.json()) as
          | PncpLicitacaoRaw[]
          | { data?: PncpLicitacaoRaw[]; totalPaginas?: number; pages?: number };

        if (Array.isArray(json)) {
          return { data: json };
        }

        return {
          data: json.data ?? [],
          totalPages: json.totalPaginas ?? json.pages,
        };
      } catch (err) {
        lastErr = err as Error;
        const isAbort = lastErr.name === 'TimeoutError' || /aborted|timeout/i.test(lastErr.message);
        if (isAbort && attempt < maxAttempts) {
          const backoff = 5_000 * attempt;
          this.logger.warn(`PNCP timeout — retry ${attempt}/${maxAttempts} em ${backoff}ms`);
          await sleep(backoff);
          continue;
        }
        this.failures += 1;
        if (this.failures >= 8) {
          this.circuitOpenUntil = Date.now() + 90_000;
          this.logger.warn('Circuit breaker PNCP aberto por 90s');
        }
        throw lastErr;
      }
    }

    this.failures += 1;
    throw lastErr ?? new Error('PNCP: falha após retries');
  }

  /** Paginate all pages for a modality (+ optional UF). */
  async fetchAllLicitacoes(
    params: Omit<PncpFetchParams, 'pagina'>,
    maxPages = 20,
  ): Promise<PncpLicitacaoRaw[]> {
    const fixturePath = process.env.PNCP_FIXTURE_FILE?.trim();
    if (fixturePath) {
      // Ops escape hatch when PNCP is unavailable (504/429). Deduped by processor.
      this.logger.warn(`PNCP_FIXTURE_FILE ativo — lendo ${fixturePath}`);
      const raw = JSON.parse(readFileSync(fixturePath, 'utf8')) as
        | PncpLicitacaoRaw[]
        | { data?: PncpLicitacaoRaw[] };
      return Array.isArray(raw) ? raw : (raw.data ?? []);
    }

    const all: PncpLicitacaoRaw[] = [];
    let page = 1;

    while (page <= maxPages) {
      const { data, totalPages } = await this.fetchLicitacoes({ ...params, pagina: page });
      if (!data.length) break;
      all.push(...data);
      if (totalPages != null && page >= totalPages) break;
      if (data.length < (params.tamanhoPagina ?? 50)) break;
      page += 1;
      await sleep(800); // soft rate limit between pages
    }

    return all;
  }
}

export function formatPncpDate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}
