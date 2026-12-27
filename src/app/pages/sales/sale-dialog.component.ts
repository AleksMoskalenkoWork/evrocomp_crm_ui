import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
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
  SaleItem,
  SaleOrder,
} from '../../core/models';
import { nonBlankValidator } from '../../core/validators';

@Component({
  selector: 'app-sale-dialog',
  imports: [
    DecimalPipe,
    ReactiveFormsModule,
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

    .notes-field {
      width: 100%;
    }

    .sale-total {
      text-align: right;
      font-size: 1.125rem;
      font-weight: 700;
      margin-top: 0.5rem;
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
              required
            >
            @if (saleForm.controls.customerName.hasError('required')) {
              <mat-error>Вкажіть покупця</mat-error>
            }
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
            }
          </mat-form-field>
        </div>

        <mat-card appearance="outlined" class="cart-card">
          <div class="toolbar">
            <mat-form-field class="toolbar-search" subscriptSizing="dynamic">
              <mat-label>Оберіть товар з каталогу</mat-label>
              <mat-select
                [value]="selectedProductId()"
                (valueChange)="selectedProductId.set($event)"
              >
                <mat-option value="">Оберіть товар...</mat-option>
                @for (product of products(); track product.id) {
                  <mat-option [value]="product.id">
                    {{ product.name }} — {{ product.price | number: '1.0-0' }} грн
                    (залишок: {{ product.stock }})
                  </mat-option>
                }
              </mat-select>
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
              [disabled]="!selectedProductId()"
              (click)="addCartItem()"
            >
              <mat-icon>add_shopping_cart</mat-icon>
              Додати
            </button>
          </div>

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
                <td mat-cell *matCellDef="let item" class="text-right">{{ item.qty }}</td>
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
                    <mat-icon>delete</mat-icon>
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

        <div class="sale-total">
          До сплати: {{ cartTotal() | number: '1.0-0' }} грн
        </div>
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>Скасувати</button>
        <button
          mat-flat-button
          type="submit"
          [disabled]="saleForm.invalid || cartItems().length === 0"
        >
          Оформити продаж
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class SaleDialogComponent {
  private readonly store = inject(CrmStoreService);
  private readonly fb = inject(FormBuilder);
  private readonly dialogRef = inject(MatDialogRef<SaleDialogComponent, SaleOrder | null>);

  protected readonly paymentMethods = PAYMENT_METHODS;
  protected readonly products = this.store.products;
  protected readonly cartColumns: readonly string[] = [
    'product',
    'qty',
    'price',
    'subtotal',
    'actions',
  ];

  protected readonly selectedProductId = signal('');
  protected readonly selectedQty = signal(1);
  protected readonly cartItems = signal<readonly SaleItem[]>([]);

  protected readonly saleForm = this.fb.nonNullable.group({
    customerName: ['', nonBlankValidator],
    customerPhone: [''],
    paymentMethod: this.fb.nonNullable.control<PaymentMethod>('Готівка', Validators.required),
    discount: this.fb.nonNullable.control<number>(0, [Validators.min(0)]),
    notes: [''],
  });

  private readonly discountValue = toSignal(this.saleForm.controls.discount.valueChanges, {
    initialValue: 0,
  });

  protected readonly cartSubtotal = computed(() =>
    this.cartItems().reduce((sum, item) => sum + item.qty * item.price, 0),
  );

  protected readonly cartTotal = computed(() =>
    Math.max(0, this.cartSubtotal() - Math.max(0, Number(this.discountValue()) || 0)),
  );

  protected onQtyChange(rawValue: string): void {
    const parsed = Math.floor(Number(rawValue));
    this.selectedQty.set(parsed > 0 ? parsed : 1);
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

    this.dialogRef.close(created);
  }
}
