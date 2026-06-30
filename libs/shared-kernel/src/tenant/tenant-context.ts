import { AsyncLocalStorage } from 'async_hooks';

export interface TenantContextData {
  tenantId: string;
  userId?: string;
  role?: string;
}

export const tenantStorage = new AsyncLocalStorage<TenantContextData>();

export class TenantContext {
  static run<T>(data: TenantContextData, fn: () => T): T {
    return tenantStorage.run(data, fn);
  }

  static get(): TenantContextData | undefined {
    return tenantStorage.getStore();
  }

  static getTenantId(): string | undefined {
    return tenantStorage.getStore()?.tenantId;
  }

  static requireTenantId(): string {
    const id = TenantContext.getTenantId();
    if (!id) throw new Error('Tenant context não definido');
    return id;
  }
}
