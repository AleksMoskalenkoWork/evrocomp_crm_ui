export type PaymentMethod = 'Готівка' | 'Картка' | 'Безготівковий';

export type SaleStatus = 'Нове' | 'Оплачено' | 'Виконано' | 'Архів';

export type ServiceStatus =
  | 'Прийнято'
  | 'Діагностика'
  | 'В роботі'
  | 'Готово'
  | 'Видано'
  | 'Архів';

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  warrantyMonths: number;
  description: string;
}

export interface SaleItem {
  productId: string;
  productName: string;
  sku: string;
  qty: number;
  price: number;
  warrantyMonths: number;
}

export interface SaleOrder {
  id: string;
  number: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  paymentMethod: PaymentMethod;
  status: SaleStatus;
  items: SaleItem[];
  discount: number;
  total: number;
  notes: string;
}

export interface ServiceOrder {
  id: string;
  number: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  deviceType: string;
  deviceModel: string;
  serialNumber: string;
  issueDescription: string;
  diagnostics: string;
  workDone: string;
  estimatedCost: number;
  status: ServiceStatus;
  technician: string;
}

export const PRODUCT_CATEGORIES = [
  'Ноутбуки',
  'Комплектуючі',
  'Монітори',
  'Периферія',
  'Мережеве обладнання',
  'Кабелі та адаптери',
  'Інше',
] as const;

export const DEVICE_TYPES = [
  'Ноутбук',
  'Стаціонарний ПК',
  'Монітор',
  'Принтер / БФП',
  'Смартфон / Планшет',
  'Мережеве обладнання',
  'Інше',
] as const;

export const PAYMENT_METHODS: PaymentMethod[] = ['Готівка', 'Картка', 'Безготівковий'];

export const ACTIVE_SALE_STATUSES: SaleStatus[] = ['Нове', 'Оплачено', 'Виконано'];

export const ACTIVE_SERVICE_STATUSES: ServiceStatus[] = [
  'Прийнято',
  'Діагностика',
  'В роботі',
  'Готово',
  'Видано',
];
