import { Page } from '@playwright/test';

export const CRM_STORAGE_KEY = 'evrocomp_crm_data_v1';
export const AUTH_STORAGE_KEY = 'evrocomp_crm_user';

export interface SeedProduct {
  readonly id: string;
  readonly sku: string;
  readonly name: string;
  readonly category: string;
  readonly costPrice?: number;
  readonly price: number;
  readonly stock: number;
  readonly warrantyMonths: number;
  readonly description: string;
}

export interface SeedCrmState {
  readonly products: readonly SeedProduct[];
  readonly sales: readonly Record<string, unknown>[];
  readonly services: readonly Record<string, unknown>[];
}

export async function seedCrmState(page: Page, state: SeedCrmState): Promise<void> {
  await page.addInitScript(
    ({ key, payload }) => {
      localStorage.setItem(key, JSON.stringify(payload));
    },
    { key: CRM_STORAGE_KEY, payload: state },
  );
}

export async function clearCrmStorage(page: Page): Promise<void> {
  await page.addInitScript(
    ({ dataKey, authKey }) => {
      localStorage.removeItem(dataKey);
      localStorage.removeItem(authKey);
    },
    { dataKey: CRM_STORAGE_KEY, authKey: AUTH_STORAGE_KEY },
  );
}
