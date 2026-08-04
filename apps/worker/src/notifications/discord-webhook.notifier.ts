import { Injectable, Logger } from '@nestjs/common';

export interface DiscordAlertPayload {
  alertName: string;
  objeto: string;
  uf?: string;
  municipio?: string;
  valorEstimado?: number;
  pncpId?: string;
  licitacaoId: string;
}

@Injectable()
export class DiscordWebhookNotifier {
  private readonly logger = new Logger(DiscordWebhookNotifier.name);

  async sendAlert(webhookUrl: string, payload: DiscordAlertPayload): Promise<boolean> {
    const valor =
      payload.valorEstimado != null
        ? payload.valorEstimado.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
        : 'Não informado';

    const local = [payload.municipio, payload.uf].filter(Boolean).join(' / ') || '—';
    const content = [
      `**Novo alerta: ${payload.alertName}**`,
      payload.objeto.slice(0, 300),
      `📍 ${local}`,
      `💰 ${valor}`,
      payload.pncpId ? `PNCP: \`${payload.pncpId}\`` : null,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content,
          allowed_mentions: { parse: [] },
        }),
      });

      if (!res.ok) {
        const body = await res.text().catch(() => '');
        this.logger.warn(`Discord webhook falhou status=${res.status} body=${body.slice(0, 200)}`);
        return false;
      }

      return true;
    } catch (err) {
      this.logger.warn(`Discord webhook erro: ${(err as Error).message}`);
      return false;
    }
  }
}
