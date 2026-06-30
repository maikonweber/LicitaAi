import { Logger } from '@nestjs/common';

export interface PncpLicitacaoRaw {
  numeroControlePNCP?: string;
  objetoCompra?: string;
  valorTotalEstimado?: number;
  dataPublicacaoPncp?: string;
  [key: string]: unknown;
}

export class PncpClient {
  private readonly logger = new Logger(PncpClient.name);
  private failures = 0;
  private circuitOpenUntil = 0;

  constructor(private readonly baseUrl: string) {}

  async fetchLicitacoes(params: { pagina?: number; tamanhoPagina?: number } = {}) {
    if (Date.now() < this.circuitOpenUntil) {
      throw new Error('Circuit breaker aberto para PNCP');
    }

    const url = new URL(`${this.baseUrl}/v1/contratacoes/publicacao`);
    url.searchParams.set('pagina', String(params.pagina ?? 1));
    url.searchParams.set('tamanhoPagina', String(params.tamanhoPagina ?? 50));

    try {
      const res = await fetch(url.toString(), {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(15000),
      });

      if (!res.ok) {
        throw new Error(`PNCP ${res.status}: ${res.statusText}`);
      }

      this.failures = 0;
      return (await res.json()) as { data?: PncpLicitacaoRaw[] };
    } catch (err) {
      this.failures += 1;
      if (this.failures >= 5) {
        this.circuitOpenUntil = Date.now() + 60_000;
        this.logger.warn('Circuit breaker PNCP aberto por 60s');
      }
      throw err;
    }
  }
}
