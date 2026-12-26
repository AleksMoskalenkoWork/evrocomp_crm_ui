import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CrmStoreService } from '../../core/crm-store.service';
import {
  ACTIVE_SALE_STATUSES,
  PAYMENT_METHODS,
  PaymentMethod,
  SaleItem,
  SaleOrder,
  SaleStatus,
} from '../../core/models';
import { PrintA5ModalComponent } from '../../shared/print-a5-modal.component';

@Component({
  selector: 'app-sales',
  imports: [ReactiveFormsModule, DatePipe, DecimalPipe, PrintA5ModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="no-print">
      <div class="page-header">
        <div>
          <h1 class="page-title">Продажі</h1>
          <p class="page-subtitle">Оформлення замовлень, контроль оплати та друк товарного чеку A5</p>
        </div>
        <button type="button" class="btn btn-primary" (click)="openCreateModal()">
          + Новий продаж
        </button>
      </div>

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-label">Активні продажі</div>
          <div class="stat-value primary">{{ activeSales().length }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Сума активних замовлень</div>
          <div class="stat-value success">{{ totalRevenue() | number: '1.0-0' }} грн</div>
        </div>
      </div>

      <div class="crm-card">
        <div class="toolbar">
          <input
            type="search"
            class="form-control toolbar-search"
            placeholder="Пошук за номером, клієнтом, телефоном або товаром..."
            aria-label="Пошук продажів"
            [value]="searchQuery()"
            (input)="onSearchInput($event)"
          >
        </div>

        @if (filteredSales().length === 0) {
          <div class="empty-state">
            Активних продажів не знайдено.
          </div>
        } @else {
          <div class="table-wrap">
            <table class="crm-table">
              <thead>
                <tr>
                  <th>№ / Дата</th>
                  <th>Клієнт</th>
                  <th>Товари</th>
                  <th>Оплата</th>
                  <th class="text-right">Сума</th>
                  <th>Статус</th>
                  <th class="text-right">Дії</th>
                </tr>
              </thead>
              <tbody>
                @for (order of filteredSales(); track order.id) {
                  <tr>
                    <td>
                      <div class="cell-primary">{{ order.number }}</div>
                      <div class="cell-muted">{{ order.createdAt | date: 'dd.MM.yyyy HH:mm' }}</div>
                    </td>
                    <td>
                      <div class="cell-primary">{{ order.customerName }}</div>
                      <div class="cell-muted">{{ order.customerPhone || '—' }}</div>
                    </td>
                    <td>
                      @for (item of order.items; track item.productId) {
                        <div class="cell-muted">
                          {{ item.productName }} &times; {{ item.qty }}
                        </div>
                      }
                    </td>
                    <td><span class="badge badge-neutral">{{ order.paymentMethod }}</span></td>
                    <td class="text-right cell-primary">
                      {{ order.total | number: '1.0-0' }} грн
                      @if (order.discount > 0) {
                        <div class="cell-muted">Знижка: -{{ order.discount | number: '1.0-0' }} грн</div>
                      }
                    </td>
                    <td>
                      <select
                        class="status-select"
                        [attr.aria-label]="'Статус замовлення ' + order.number"
                        [value]="order.status"
                        (change)="changeStatus(order.id, $event)"
                      >
                        @for (st of statuses; track st) {
                          <option [value]="st">{{ st }}</option>
                        }
                      </select>
                    </td>
                    <td class="text-right">
                      <div class="btn-group">
                        <button
                          type="button"
                          class="btn btn-primary btn-sm"
                          (click)="openPrint(order)"
                        >
                          Друк A5
                        </button>
                        <button
                          type="button"
                          class="btn btn-secondary btn-sm"
                          (click)="archiveOrder(order.id)"
                        >
                          В архів
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>
    </section>

    @if (isCreateModalOpen()) {
      <div
        class="modal-backdrop no-print"
        role="dialog"
        aria-modal="true"
        aria-label="Новий продаж"
        (click)="closeCreateModal()"
      >
        <form
          class="modal-panel modal-lg"
          [formGroup]="saleForm"
          (ngSubmit)="createSale()"
          (click)="$event.stopPropagation()"
        >
          <div class="modal-header">
            <h2 class="modal-title">Нове замовлення (Продаж)</h2>
            <button type="button" class="btn btn-secondary btn-sm" (click)="closeCreateModal()">
              Закрити
            </button>
          </div>

          <div class="modal-body">
            <div class="form-grid" style="margin-bottom: 1rem">
              <div class="form-field">
                <label for="sale-customer">ПІБ покупця / Компанія *</label>
                <input
                  id="sale-customer"
                  type="text"
                  class="form-control"
                  formControlName="customerName"
                  placeholder="Іван Петренко"
                >
              </div>
              <div class="form-field">
                <label for="sale-phone">Телефон</label>
                <input
                  id="sale-phone"
                  type="tel"
                  class="form-control"
                  formControlName="customerPhone"
                  placeholder="+380 67 000 00 00"
                >
              </div>
              <div class="form-field">
                <label for="sale-payment">Спосіб оплати</label>
                <select id="sale-payment" class="form-control" formControlName="paymentMethod">
                  @for (method of paymentMethods; track method) {
                    <option [value]="method">{{ method }}</option>
                  }
                </select>
              </div>
              <div class="form-field">
                <label for="sale-discount">Знижка (грн)</label>
                <input
                  id="sale-discount"
                  type="number"
                  min="0"
                  step="1"
                  class="form-control"
                  formControlName="discount"
                  (input)="onDiscountInput($event)"
                >
              </div>
            </div>

            <div class="crm-card" style="margin-bottom: 1rem">
              <div class="toolbar">
                <select
                  class="form-control toolbar-search"
                  aria-label="Оберіть товар з каталогу"
                  [value]="selectedProductId()"
                  (change)="onProductSelect($event)"
                >
                  <option value="">Оберіть товар з каталогу...</option>
                  @for (product of products(); track product.id) {
                    <option [value]="product.id">
                      {{ product.name }} — {{ product.price | number: '1.0-0' }} грн (залишок: {{ product.stock }})
                    </option>
                  }
                </select>
                <input
                  type="number"
                  min="1"
                  class="form-control"
                  style="width: 84px"
                  aria-label="Кількість"
                  [value]="selectedQty()"
                  (input)="onQtyInput($event)"
                >
                <button
                  type="button"
                  class="btn btn-secondary"
                  [disabled]="!selectedProductId()"
                  (click)="addCartItem()"
                >
                  + Додати
                </button>
              </div>

              @if (cartItems().length === 0) {
                <div class="empty-state" style="padding: 1.25rem">
                  Додайте хоча б один товар до замовлення.
                </div>
              } @else {
                <div class="table-wrap">
                  <table class="crm-table">
                    <thead>
                      <tr>
                        <th>Товар</th>
                        <th class="text-right">К-сть</th>
                        <th class="text-right">Ціна</th>
                        <th class="text-right">Сума</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (item of cartItems(); track item.productId) {
                        <tr>
                          <td>
                            <div class="cell-primary">{{ item.productName }}</div>
                            <div class="cell-muted">{{ item.sku }} · гарантія {{ item.warrantyMonths }} міс.</div>
                          </td>
                          <td class="text-right">{{ item.qty }}</td>
                          <td class="text-right">{{ item.price | number: '1.0-0' }} грн</td>
                          <td class="text-right cell-primary">
                            {{ item.qty * item.price | number: '1.0-0' }} грн
                          </td>
                          <td class="text-right">
                            <button
                              type="button"
                              class="btn btn-danger btn-sm"
                              (click)="removeCartItem(item.productId)"
                            >
                              Прибрати
                            </button>
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </div>

            <div class="form-field" style="margin-bottom: 0.75rem">
              <label for="sale-notes">Примітка до замовлення</label>
              <textarea
                id="sale-notes"
                rows="2"
                class="form-control"
                formControlName="notes"
                placeholder="Додаткові деталі доставки або чеку..."
              ></textarea>
            </div>

            <div style="text-align: right; font-size: 1.125rem; font-weight: 700">
              До сплати: {{ cartTotal() | number: '1.0-0' }} грн
            </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" (click)="closeCreateModal()">
              Скасувати
            </button>
            <button
              type="submit"
              class="btn btn-primary"
              [disabled]="saleForm.invalid || cartItems().length === 0"
            >
              Оформити продаж
            </button>
          </div>
        </form>
      </div>
    }

    @if (printingOrder(); as order) {
      <app-print-a5-modal [saleOrder]="order" (closed)="printingOrder.set(null)" />
    }
  `,
})
export class SalesComponent {
  private readonly store = inject(CrmStoreService);
  private readonly fb = inject(FormBuilder);

  protected readonly statuses = ACTIVE_SALE_STATUSES;
  protected readonly paymentMethods = PAYMENT_METHODS;
  protected readonly products = this.store.products;
  protected readonly activeSales = this.store.activeSales;

  protected readonly searchQuery = signal('');
  protected readonly isCreateModalOpen = signal(false);
  protected readonly printingOrder = signal<SaleOrder | null>(null);

  protected readonly selectedProductId = signal('');
  protected readonly selectedQty = signal(1);
  protected readonly discountValue = signal(0);
  protected readonly cartItems = signal<SaleItem[]>([]);

  protected readonly totalRevenue = computed(() =>
    this.activeSales().reduce((sum, order) => sum + order.total, 0),
  );

  protected readonly filteredSales = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    if (!query) return this.activeSales();
    return this.activeSales().filter(
      (order) =>
        order.number.toLowerCase().includes(query) ||
        order.customerName.toLowerCase().includes(query) ||
        order.customerPhone.toLowerCase().includes(query) ||
        order.items.some((item) => item.productName.toLowerCase().includes(query)),
    );
  });

  protected readonly cartSubtotal = computed(() =>
    this.cartItems().reduce((sum, item) => sum + item.qty * item.price, 0),
  );

  protected readonly cartTotal = computed(() =>
    Math.max(0, this.cartSubtotal() - Math.max(0, this.discountValue())),
  );

  protected readonly saleForm = this.fb.nonNullable.group({
    customerName: ['', Validators.required],
    customerPhone: [''],
    paymentMethod: ['Готівка' as PaymentMethod, Validators.required],
    discount: [0, [Validators.min(0)]],
    notes: [''],
  });

  protected onSearchInput(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
  }

  protected onProductSelect(event: Event): void {
    this.selectedProductId.set((event.target as HTMLSelectElement).value);
  }

  protected onQtyInput(event: Event): void {
    const parsed = Math.floor(Number((event.target as HTMLInputElement).value));
    this.selectedQty.set(parsed > 0 ? parsed : 1);
  }

  protected onDiscountInput(event: Event): void {
    const parsed = Number((event.target as HTMLInputElement).value);
    this.discountValue.set(parsed > 0 ? parsed : 0);
  }

  protected openCreateModal(): void {
    this.saleForm.reset({
      customerName: '',
      customerPhone: '',
      paymentMethod: 'Готівка',
      discount: 0,
      notes: '',
    });
    this.discountValue.set(0);
    this.selectedProductId.set('');
    this.selectedQty.set(1);
    this.cartItems.set([]);
    this.isCreateModalOpen.set(true);
  }

  protected closeCreateModal(): void {
    this.isCreateModalOpen.set(false);
  }

  protected addCartItem(): void {
    const product = this.products().find((p) => p.id === this.selectedProductId());
    if (!product) return;

    const qty = Math.max(1, this.selectedQty());
    this.cartItems.update((items) => {
      const existing = items.find((i) => i.productId === product.id);
      if (existing) {
        return items.map((i) =>
          i.productId === product.id ? { ...i, qty: i.qty + qty } : i,
        );
      }
      return [
        ...items,
        {
          productId: product.id,
          productName: product.name,
          sku: product.sku,
          qty,
          price: product.price,
          warrantyMonths: product.warrantyMonths,
        },
      ];
    });
    this.selectedProductId.set('');
    this.selectedQty.set(1);
  }

  protected removeCartItem(productId: string): void {
    this.cartItems.update((items) => items.filter((item) => item.productId !== productId));
  }

  protected createSale(): void {
    if (this.saleForm.invalid || this.cartItems().length === 0) {
      this.saleForm.markAllAsTouched();
      return;
    }

    const value = this.saleForm.getRawValue();
    const discount = Math.max(0, Number(value.discount) || 0);
    const created = this.store.addSale({
      customerName: value.customerName.trim(),
      customerPhone: value.customerPhone.trim(),
      paymentMethod: value.paymentMethod,
      status: 'Нове',
      items: this.cartItems(),
      discount,
      total: Math.max(0, this.cartSubtotal() - discount),
      notes: value.notes.trim(),
    });

    this.closeCreateModal();
    this.printingOrder.set(created);
  }

  protected changeStatus(id: string, event: Event): void {
    const status = (event.target as HTMLSelectElement).value as SaleStatus;
    this.store.updateSaleStatus(id, status);
  }

  protected archiveOrder(id: string): void {
    this.store.updateSaleStatus(id, 'Архів');
  }

  protected openPrint(order: SaleOrder): void {
    this.printingOrder.set(order);
  }
}
