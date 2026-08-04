/** Worker roles (MutterClips-style). BullMQ rejects `:` in queue names. */
export const WORKER_ROLES = [
  'sync',
  'docs',
  'ia',
  'rag',
  'alerts',
  'outbox',
] as const;

export type WorkerRole = (typeof WORKER_ROLES)[number];

export const QUEUE_PREFIX = 'lm';

export function roleQueue(role: WorkerRole): string {
  return `${QUEUE_PREFIX}-${role}`;
}

export function roleRetryQueue(role: WorkerRole): string {
  return `${QUEUE_PREFIX}-${role}-retry`;
}

export function roleDlqQueue(role: WorkerRole): string {
  return `${QUEUE_PREFIX}-${role}-dlq`;
}

/** Legacy / logical job names kept for scheduler compatibility. */
export const QUEUE_SYNC_LICITACOES = roleQueue('sync');
export const QUEUE_SYNC_DOCUMENTOS = roleQueue('docs');
export const QUEUE_SYNC_CONTRATOS = `${QUEUE_PREFIX}-sync-contratos`;
export const QUEUE_SYNC_PCA = `${QUEUE_PREFIX}-sync-pca`;
export const QUEUE_OUTBOX = roleQueue('outbox');
export const QUEUE_IA = roleQueue('ia');
export const QUEUE_RAG = roleQueue('rag');
export const QUEUE_ALERTS = roleQueue('alerts');

export function parseWorkerRoles(raw?: string): WorkerRole[] | 'none' | 'all' {
  const value = (raw ?? '*').trim().toLowerCase();
  if (!value || value === 'none' || value === 'api') return 'none';
  if (value === '*' || value === 'all') return 'all';
  const roles = value
    .split(',')
    .map((s) => s.trim())
    .filter((s): s is WorkerRole => (WORKER_ROLES as readonly string[]).includes(s));
  return roles.length ? roles : 'none';
}

export function roleEnabled(
  configured: WorkerRole[] | 'none' | 'all',
  role: WorkerRole,
): boolean {
  if (configured === 'none') return false;
  if (configured === 'all') return true;
  return configured.includes(role);
}
