import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import {
  MatAutocompleteModule,
  MatAutocompleteTrigger,
} from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import {
  MatDialogActions,
  MatDialogClose,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { CrmStoreService } from '../../core/crm-store.service';
import {
  PAYMENT_METHODS,
  PaymentMethod,
  Product,
  SaleItem,
  SaleOrder,
} from '../../core/models';
import { NotificationService } from '../../core/notification.service';

@Component({
  selector: 'app-sale-dialog',
  imports: [
    DecimalPipe,
    ReactiveFormsModule,
    MatAutocompleteModule,
    MatButtonModule,
    MatCardModule,
    MatDialogTitle,
    MatDialogContent,
    MatDialogActions,
    MatDialogClose,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatTableModule,
    MatTooltipModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .cart-card {
      margin: 0.75rem 0 1rem;
    }

    .qty-field {
      width: 96px;
    }

    .product-picker-actions {
      display: inline-flex;
      align-items: center;
    }

    .product-option {
      display: flex;
      flex-direction: column;
      padding: 0.2rem 0;
      line-height: 1.3;
    }

    .product-option-title {
      font-weight: 500;
      color: var(--mat-sys-on-surface);
    }

    .product-option-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
      font-size: 0.8125rem;
      color: var(--mat-sys-on-surface-variant);
    }

    .notes-field {
      width: 100%;
    }

    .qty-controls {
      display: inline-flex;
      align-items: center;
      justify-content: flex-end;
      gap: 0.15rem;
    }

    .qty-value {
      min-width: 1.75rem;
      text-align: center;
      font-weight: 600;
    }

    .sale-summary {
      margin-top: 0.75rem;
      margin-left: auto;
      max-width: 280px;
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      font-size: 0.925rem;
    }

    .sale-summary-row {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
      color: var(--mat-sys-on-surface-variant);
    }

    .sale-total {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
      font-size: 1.125rem;
      font-weight: 700;
      color: var(--mat-sys-on-surface);
      border-top: 1px solid var(--mat-sys-outline-variant);
      padding-top: 0.4rem;
      margin-top: 0.2rem;
    }
  `,
  template: `
    <h2 mat-dialog-title>Нове замовлення (Продаж)</h2>

    <form [formGroup]="saleForm" (ngSubmit)="createSale()">
      <mat-dialog-content>
        <div class="form-grid">
          <mat-form-field>
            <mat-label>ПІБ покупця / Компанія</mat-label>
            <input
              matInput
              type="text"
              formControlName="customerName"
              placeholder="Іван Петренко"
            >
          </mat-form-field>

          <mat-form-field>
            <mat-label>Телефон</mat-label>
            <input
              matInput
              type="tel"
              formControlName="customerPhone"
              placeholder="+380 67 000 00 00"
            >
          </mat-form-field>

          <mat-form-field>
            <mat-label>Спосіб оплати</mat-label>
            <mat-select formControlName="paymentMethod" required>
              @for (method of paymentMethods; track method) {
                <mat-option [value]="method">{{ method }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <mat-form-field>
            <mat-label>Знижка (грн)</mat-label>
            <input matInput type="number" min="0" step="1" formControlName="discount">
            @if (saleForm.controls.discount.hasError('min')) {
              <mat-error>Знижка не може бути відʼємною</mat-error>
            } @else if (saleForm.controls.discount.hasError('exceedsSubtotal')) {
              <mat-error>Знижка не може перевищувати суму товарів</mat-error>
            }
          </mat-form-field>
        </div>

        <mat-card appearance="outlined" class="cart-card">
          <div class="toolbar">
            <mat-form-field class="toolbar-search" subscriptSizing="dynamic" floatLabel="always">
              <mat-label>Оберіть товар з каталогу</mat-label>
              <mat-icon matPrefix aria-hidden="true">search</mat-icon>
              <input
                #productInput
                #productAutoTrigger="matAutocompleteTrigger"
                matInput
                type="text"
                placeholder="Назва, артикул або категорія..."
                [formControl]="productSearchControl"
                [matAutocomplete]="productAuto"
                (keydown.enter)="$event.preventDefault()"
              >
              <span matSuffix class="product-picker-actions">
                @if (hasProductInput()) {
                  <button
                    mat-icon-button
                    type="button"
                    aria-label="Очистити вибір товару"
                    (mousedown)="$event.preventDefault()"
                    (click)="clearProductSelection($event, productInput, productAutoTrigger)"
                  >
                    <mat-icon aria-hidden="true">close</mat-icon>
                  </button>
                }
                <button
                  mat-icon-button
                  type="button"
                  [attr.aria-label]="
                    productPanelOpen() ? 'Сховати список товарів' : 'Показати список товарів'
                  "
                  (mousedown)="$event.preventDefault()"
                  (click)="toggleProductPanel($event, productInput, productAutoTrigger)"
                >
                  <mat-icon aria-hidden="true">
                    {{ productPanelOpen() ? 'arrow_drop_up' : 'arrow_drop_down' }}
                  </mat-icon>
                </button>
              </span>
              <mat-autocomplete
                #productAuto="matAutocomplete"
                [displayWith]="displayProduct"
                autoActiveFirstOption
                (opened)="productPanelOpen.set(true)"
                (closed)="productPanelOpen.set(false)"
              >
                @for (product of filteredProducts(); track product.id) {
                  @let remaining = getRemainingStock(product);
                  <mat-option [value]="product" [disabled]="remaining <= 0">
                    <div class="product-option">
                      <span class="product-option-title">
                        {{ getProductDisplayName(product) }} — {{ product.price | number: '1.0-0' }} грн
                      </span>
                      <span class="product-option-meta">
                        @if (product.sku) {
                          <span>Арт.: {{ product.sku }} ·</span>
                        }
                        @if (remaining > 0) {
                          <span>доступно: {{ remaining }}</span>
                        } @else {
                          <span>немає в наявності</span>
                        }
                      </span>
                    </div>
                  </mat-option>
                } @empty {
                  <mat-option disabled>
                    @if (products().length === 0) {
                      У каталозі немає товарів
                    } @else {
                      Товарів за запитом «{{ productSearchQuery() }}» не знайдено
                    }
                  </mat-option>
                }
              </mat-autocomplete>
            </mat-form-field>

            <mat-form-field class="qty-field" subscriptSizing="dynamic">
              <mat-label>К-сть</mat-label>
              <input
                #qtyInput
                matInput
                type="number"
                min="1"
                step="1"
                [value]="selectedQty()"
                (input)="onQtyChange(qtyInput.value)"
              >
            </mat-form-field>

            <button
              matButton="tonal"
              type="button"
              [disabled]="!canAddSelectedItem()"
              (click)="addCartItem()"
            >
              <mat-icon aria-hidden="true">add_shopping_cart</mat-icon>
              Додати
            </button>
          </div>

          @if (qtyExceedsStock()) {
            <p class="inline-alert" role="alert">
              Доступно на складі лише {{ selectedAvailableStock() }} шт.
            </p>
          }

          <div class="table-wrap">
            <table mat-table [dataSource]="cartItems()" class="full-width-table">
              <ng-container matColumnDef="product">
                <th mat-header-cell *matHeaderCellDef>Товар</th>
                <td mat-cell *matCellDef="let item">
                  <div class="cell-primary">{{ item.productName }}</div>
                  <div class="cell-muted">
                    {{ item.sku }} · гарантія {{ item.warrantyMonths }} міс.
                  </div>
                </td>
              </ng-container>

              <ng-container matColumnDef="qty">
                <th mat-header-cell *matHeaderCellDef class="text-right">К-сть</th>
                <td mat-cell *matCellDef="let item" class="text-right">
                  <div class="qty-controls">
                    <button
                      mat-icon-button
                      type="button"
                      [disabled]="item.qty <= 1"
                      [attr.aria-label]="'Зменшити кількість ' + item.productName"
                      (click)="decrementCartItem(item.productId)"
                    >
                      <mat-icon aria-hidden="true">remove</mat-icon>
                    </button>
                    <span class="qty-value">{{ item.qty }}</span>
                    <button
                      mat-icon-button
                      type="button"
                      [disabled]="item.qty >= getProductStock(item.productId)"
                      [attr.aria-label]="'Збільшити кількість ' + item.productName"
                      (click)="incrementCartItem(item.productId)"
                    >
                      <mat-icon aria-hidden="true">add</mat-icon>
                    </button>
                  </div>
                </td>
              </ng-container>

              <ng-container matColumnDef="price">
                <th mat-header-cell *matHeaderCellDef class="text-right">Ціна</th>
                <td mat-cell *matCellDef="let item" class="text-right">
                  {{ item.price | number: '1.0-0' }} грн
                </td>
              </ng-container>

              <ng-container matColumnDef="subtotal">
                <th mat-header-cell *matHeaderCellDef class="text-right">Сума</th>
                <td mat-cell *matCellDef="let item" class="text-right cell-primary">
                  {{ item.qty * item.price | number: '1.0-0' }} грн
                </td>
              </ng-container>

              <ng-container matColumnDef="actions">
                <th mat-header-cell *matHeaderCellDef class="text-right">Дії</th>
                <td mat-cell *matCellDef="let item" class="actions-cell">
                  <button
                    mat-icon-button
                    type="button"
                    matTooltip="Прибрати"
                    [attr.aria-label]="'Прибрати ' + item.productName"
                    (click)="removeCartItem(item.productId)"
                  >
                    <mat-icon aria-hidden="true">delete</mat-icon>
                  </button>
                </td>
              </ng-container>

              <tr mat-header-row *matHeaderRowDef="cartColumns"></tr>
              <tr mat-row *matRowDef="let row; columns: cartColumns"></tr>

              <tr *matNoDataRow>
                <td class="empty-state" [attr.colspan]="cartColumns.length">
                  Додайте хоча б один товар до замовлення.
                </td>
              </tr>
            </table>
          </div>
        </mat-card>

        <mat-form-field class="notes-field">
          <mat-label>Примітка до замовлення</mat-label>
          <textarea
            matInput
            rows="2"
            formControlName="notes"
            placeholder="Додаткові деталі доставки або чеку..."
          ></textarea>
        </mat-form-field>

        <div class="sale-summary">
          @if (cartItems().length > 0 && effectiveDiscount() > 0) {
            <div class="sale-summary-row">
              <span>Сума товарів:</span>
              <span>{{ cartSubtotal() | number: '1.0-0' }} грн</span>
            </div>
            <div class="sale-summary-row">
              <span>Знижка:</span>
              <span>-{{ effectiveDiscount() | number: '1.0-0' }} грн</span>
            </div>
          }
          <div class="sale-total">
            <span>До сплати:</span>
            <span>{{ cartTotal() | number: '1.0-0' }} грн</span>
          </div>
        </div>
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>Скасувати</button>
        <button
          mat-flat-button
          type="submit"
          [disabled]="saleForm.invalid || cartItems().length === 0 || saving()"
        >
          {{ saving() ? 'Оформлення...' : 'Оформити продаж' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class SaleDialogComponent {
  private readonly store = inject(CrmStoreService);
  private readonly notifications = inject(NotificationService);
  private readonly fb = inject(FormBuilder);
  private readonly dialogRef = inject(MatDialogRef<SaleDialogComponent, SaleOrder | null>);

  protected readonly saving = signal(false);

  protected readonly paymentMethods = PAYMENT_METHODS;
  protected readonly products = this.store.products;
  protected readonly cartColumns: readonly string[] = [
    'product',
    'qty',
    'price',
    'subtotal',
    'actions',
  ];

  protected readonly productSearchControl = this.fb.nonNullable.control<Product | string>('');
  private readonly productSearchValue = toSignal(this.productSearchControl.valueChanges, {
    initialValue: '',
  });
  protected readonly productPanelOpen = signal(false);
  protected readonly selectedQty = signal(1);
  protected readonly cartItems = signal<readonly SaleItem[]>([]);

  private readonly discountMaxValidator: ValidatorFn = (
    control: AbstractControl,
  ): ValidationErrors | null => {
    const items = this.cartItems();
    if (items.length === 0) {
      return null;
    }
    const discount = Number(control.value);
    if (!Number.isFinite(discount)) {
      return null;
    }
    const subtotal = items.reduce((sum, item) => sum + item.qty * item.price, 0);
    return discount > subtotal ? { exceedsSubtotal: true } : null;
  };

  protected readonly saleForm = this.fb.nonNullable.group({
    customerName: [''],
    customerPhone: [''],
    paymentMethod: this.fb.nonNullable.control<PaymentMethod>('Готівка', Validators.required),
    discount: this.fb.nonNullable.control<number>(0, [
      Validators.min(0),
      this.discountMaxValidator,
    ]),
    notes: [''],
  });

  private readonly discountValue = toSignal(this.saleForm.controls.discount.valueChanges, {
    initialValue: 0,
  });

  protected readonly displayProduct = (value: Product | string | null): string =>
    this.isProduct(value) ? this.getProductDisplayName(value) : (value ?? '');

  protected readonly productSearchQuery = computed<string>(() => {
    const value = this.productSearchValue();
    return typeof value === 'string' ? value.trim() : '';
  });

  protected readonly hasProductInput = computed<boolean>(() => {
    const value = this.productSearchValue();
    return this.isProduct(value) || value.length > 0;
  });

  protected readonly selectedProduct = computed<Product | null>(() => {
    const value = this.productSearchValue();
    if (!this.isProduct(value)) {
      return null;
    }
    return this.products().find((p) => p.id === value.id) ?? null;
  });

  protected readonly filteredProducts = computed<readonly Product[]>(() => {
    const query = this.productSearchQuery().toLowerCase();
    if (!query) {
      return this.products();
    }
    const tokens = query.split(/\s+/).filter(Boolean);
    return this.products().filter((product) => {
      const searchable = [product.name, product.sku, product.category, product.description]
        .join(' ')
        .toLowerCase();
      return tokens.every((token) => searchable.includes(token));
    });
  });

  protected readonly selectedAvailableStock = computed(() => {
    const product = this.selectedProduct();
    return product ? this.getRemainingStock(product) : 0;
  });

  protected readonly qtyExceedsStock = computed(() => {
    const product = this.selectedProduct();
    return product !== null && this.selectedQty() > this.getRemainingStock(product);
  });

  protected readonly canAddSelectedItem = computed(() => {
    const product = this.selectedProduct();
    if (!product) {
      return false;
    }
    const available = this.getRemainingStock(product);
    const qty = this.selectedQty();
    return available > 0 && qty >= 1 && qty <= available;
  });

  protected readonly cartSubtotal = computed(() =>
    this.cartItems().reduce((sum, item) => sum + item.qty * item.price, 0),
  );

  protected readonly effectiveDiscount = computed(() => {
    const raw = Math.max(0, Number(this.discountValue()) || 0);
    return this.cartItems().length > 0 ? Math.min(raw, this.cartSubtotal()) : raw;
  });

  protected readonly cartTotal = computed(() =>
    Math.max(0, this.cartSubtotal() - this.effectiveDiscount()),
  );

  private isProduct(value: Product | string | null | undefined): value is Product {
    return typeof value === 'object' && value !== null;
  }

  protected getProductDisplayName(product: Pick<Product, 'name' | 'sku'>): string {
    return product.name || product.sku || 'Без назви';
  }

  protected clearProductSelection(
    event: Event,
    input: HTMLInputElement,
    trigger: MatAutocompleteTrigger,
  ): void {
    event.stopPropagation();
    this.productSearchControl.setValue('');
    input.focus();
    trigger.openPanel();
  }

  protected toggleProductPanel(
    event: Event,
    input: HTMLInputElement,
    trigger: MatAutocompleteTrigger,
  ): void {
    event.stopPropagation();
    if (trigger.panelOpen) {
      trigger.closePanel();
    } else {
      input.focus();
      trigger.openPanel();
    }
  }

  protected getRemainingStock(product: Product): number {
    const qtyInCart = this.cartItems()
      .filter((item) => item.productId === product.id)
      .reduce((sum, item) => sum + item.qty, 0);
    return Math.max(0, product.stock - qtyInCart);
  }

  protected getProductStock(productId: string): number {
    return this.products().find((p) => p.id === productId)?.stock ?? 0;
  }

  protected onQtyChange(rawValue: string): void {
    const parsed = Math.floor(Number(rawValue));
    this.selectedQty.set(Number.isFinite(parsed) && parsed > 0 ? parsed : 0);
  }

  protected addCartItem(): void {
    const product = this.selectedProduct();
    if (!product || !this.canAddSelectedItem()) {
      return;
    }

    const qty = this.selectedQty();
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
          productName: this.getProductDisplayName(product),
          sku: product.sku,
          qty,
          price: product.price,
          warrantyMonths: product.warrantyMonths,
        },
      ];
    });
    this.productSearchControl.setValue('');
    this.selectedQty.set(1);
    this.syncDiscountValidity();
  }

  protected incrementCartItem(productId: string): void {
    const maxStock = this.getProductStock(productId);
    this.cartItems.update((items) =>
      items.map((item) =>
        item.productId === productId && item.qty < maxStock
          ? { ...item, qty: item.qty + 1 }
          : item,
      ),
    );
    this.syncDiscountValidity();
  }

  protected decrementCartItem(productId: string): void {
    this.cartItems.update((items) =>
      items.map((item) =>
        item.productId === productId && item.qty > 1
          ? { ...item, qty: item.qty - 1 }
          : item,
      ),
    );
    this.syncDiscountValidity();
  }

  protected removeCartItem(productId: string): void {
    this.cartItems.update((items) => items.filter((item) => item.productId !== productId));
    this.syncDiscountValidity();
  }

  private syncDiscountValidity(): void {
    const discountControl = this.saleForm.controls.discount;
    discountControl.updateValueAndValidity({ emitEvent: false });
    if (discountControl.invalid) {
      discountControl.markAsTouched();
    }
  }

  protected async createSale(): Promise<void> {
    if (this.saleForm.invalid || this.cartItems().length === 0 || this.saving()) {
      this.saleForm.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    try {
      const value = this.saleForm.getRawValue();
      const discount = Math.max(0, Number(value.discount) || 0);
      const created = await this.store.addSale({
        customerName: value.customerName.trim(),
        customerPhone: value.customerPhone.trim(),
        paymentMethod: value.paymentMethod,
        status: 'Нове',
        items: this.cartItems(),
        discount,
        total: Math.max(0, this.cartSubtotal() - discount),
        notes: value.notes.trim(),
      });

      this.dialogRef.close(created);
    } catch (err) {
      this.notifications.notify(
        err instanceof Error ? err.message : 'Не вдалося оформити продаж',
      );
    } finally {
      this.saving.set(false);
    }
  }
}
