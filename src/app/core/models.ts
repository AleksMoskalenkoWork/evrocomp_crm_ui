export const PRODUCT_CATEGORIES = [
  'Ноутбуки',
  'Комплектуючі',
  'Монітори',
  'Периферія',
  'Мережеве обладнання',
  'Кабелі та адаптери',
  'Інше',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const DEVICE_TYPES = [
  'Ноутбук',
  'Стаціонарний ПК',
  'Монітор',
  'Принтер / БФП',
  'Смартфон / Планшет',
  'Мережеве обладнання',
  'Інше',
] as const;

export type DeviceType = (typeof DEVICE_TYPES)[number];

export type PaymentMethod = 'Готівка' | 'Картка' | 'Безготівковий';

export type SaleStatus = 'Нове' | 'Оплачено' | 'Виконано' | 'Архів';
export type ActiveSaleStatus = Exclude<SaleStatus, 'Архів'>;

export type ServiceStatus =
  | 'Прийнято'
  | 'Діагностика'
  | 'В роботі'
  | 'Готово'
  | 'Видано'
  | 'Архів';
export type ActiveServiceStatus = Exclude<ServiceStatus, 'Архів'>;

export interface Product {
  readonly id: string;
  readonly sku: string;
  readonly name: string;
  readonly category: ProductCategory | '';
  readonly costPrice: number;
  readonly price: number;
  readonly stock: number;
  readonly warrantyMonths: number;
  readonly description: string;
}

export interface ProductMarkup {
  readonly amount: number;
  readonly percent: number | null;
}

export function calculateProductMarkup(costPrice: number, price: number): ProductMarkup {
  const amount = price - costPrice;
  const percent = costPrice > 0 ? (amount / costPrice) * 100 : null;
  return { amount, percent };
}

export interface SaleItem {
  readonly productId: string;
  readonly productName: string;
  readonly sku: string;
  readonly qty: number;
  readonly price: number;
  readonly warrantyMonths: number;
}

export interface SaleOrder {
  readonly id: string;
  readonly number: string;
  readonly createdAt: string;
  readonly customerName: string;
  readonly customerPhone: string;
  readonly paymentMethod: PaymentMethod;
  readonly status: SaleStatus;
  readonly previousStatus?: ActiveSaleStatus;
  readonly items: readonly SaleItem[];
  readonly discount: number;
  readonly total: number;
  readonly notes: string;
}

export interface ServiceOrder {
  readonly id: string;
  readonly number: string;
  readonly createdAt: string;
  readonly customerName: string;
  readonly customerPhone: string;
  readonly deviceType: DeviceType;
  readonly deviceModel: string;
  readonly serialNumber: string;
  readonly issueDescription: string;
  readonly diagnostics: string;
  readonly workDone: string;
  readonly estimatedCost: number;
  readonly status: ServiceStatus;
  readonly previousStatus?: ActiveServiceStatus;
  readonly technician: string;
}

export const PAYMENT_METHODS: readonly PaymentMethod[] = [
  'Готівка',
  'Картка',
  'Безготівковий',
] as const;

export const ACTIVE_SALE_STATUSES: readonly ActiveSaleStatus[] = [
  'Нове',
  'Оплачено',
  'Виконано',
] as const;

export const ALL_SALE_STATUSES: readonly SaleStatus[] = [
  ...ACTIVE_SALE_STATUSES,
  'Архів',
] as const;

export const ACTIVE_SERVICE_STATUSES: readonly ActiveServiceStatus[] = [
  'Прийнято',
  'Діагностика',
  'В роботі',
  'Готово',
  'Видано',
] as const;

export const ALL_SERVICE_STATUSES: readonly ServiceStatus[] = [
  ...ACTIVE_SERVICE_STATUSES,
  'Архів',
] as const;

export function isProductCategory(value: unknown): value is ProductCategory {
  return PRODUCT_CATEGORIES.some((item) => item === value);
}

export function isDeviceType(value: unknown): value is DeviceType {
  return DEVICE_TYPES.some((item) => item === value);
}

export function isPaymentMethod(value: unknown): value is PaymentMethod {
  return PAYMENT_METHODS.some((item) => item === value);
}

export function isActiveSaleStatus(value: unknown): value is ActiveSaleStatus {
  return ACTIVE_SALE_STATUSES.some((item) => item === value);
}

export function isSaleStatus(value: unknown): value is SaleStatus {
  return ALL_SALE_STATUSES.some((item) => item === value);
}

export function isActiveServiceStatus(value: unknown): value is ActiveServiceStatus {
  return ACTIVE_SERVICE_STATUSES.some((item) => item === value);
}

export function isServiceStatus(value: unknown): value is ServiceStatus {
  return ALL_SERVICE_STATUSES.some((item) => item === value);
}
