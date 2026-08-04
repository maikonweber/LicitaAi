export const ALERT_CHANNELS = ['EMAIL', 'DISCORD', 'WHATSAPP', 'TELEGRAM', 'PUSH'] as const;

export type AlertChannel = (typeof ALERT_CHANNELS)[number];

const DISCORD_WEBHOOK_RE =
  /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/i;

export function isDiscordWebhookUrl(url: string): boolean {
  return DISCORD_WEBHOOK_RE.test(url.trim());
}
