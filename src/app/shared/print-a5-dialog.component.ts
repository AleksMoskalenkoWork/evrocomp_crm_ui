import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogActions,
  MatDialogClose,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { SaleOrder, ServiceOrder } from '../core/models';
import { BrandMarkComponent } from './brand-mark.component';

export type PrintA5DialogData =
  | { readonly kind: 'sale'; readonly order: SaleOrder }
  | { readonly kind: 'service'; readonly order: ServiceOrder };

@Component({
  selector: 'app-print-a5-dialog',
  imports: [
    CurrencyPipe,
    DatePipe,
    DecimalPipe,
    MatButtonModule,
    MatDialogTitle,
    MatDialogContent,
    MatDialogActions,
    MatDialogClose,
    MatIconModule,
    BrandMarkComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title class="no-print">Друк документа (формат A5)</h2>

    <mat-dialog-content
      class="a5-preview-wrap"
      tabindex="0"
      role="region"
      aria-label="Попередній перегляд документа A5"
    >
      @switch (data.kind) {
        @case ('sale') {
          <article class="a5-sheet">
            <header class="a5-header">
              <div>
                <div class="a5-brand-row">
                  <app-brand-mark [size]="30" />
                  <div class="a5-brand">Єврокомп</div>
                </div>
                <div class="a5-company-meta">
                  Компʼютерна техніка та сервісний центр<br>
                  Тел.: +380 (67) 000-00-00 · evrocomp.crm
                </div>
              </div>
              <div class="a5-doc-info">
                <div class="a5-doc-title">Товарний чек № {{ data.order.number }}</div>
                <div class="a5-doc-meta">
                  від {{ data.order.createdAt | date: 'dd.MM.yyyy HH:mm' }}
                </div>
              </div>
            </header>

            <section class="a5-box">
              <div class="a5-box-title">Інформація про покупця</div>
              <div class="a5-grid">
                <div>
                  <div class="a5-label">Клієнт</div>
                  <div class="a5-value">{{ data.order.customerName || '—' }}</div>
                </div>
                <div>
                  <div class="a5-label">Телефон</div>
                  <div class="a5-value">{{ data.order.customerPhone || '—' }}</div>
                </div>
                <div>
                  <div class="a5-label">Спосіб оплати</div>
                  <div class="a5-value">{{ data.order.paymentMethod }}</div>
                </div>
                <div>
                  <div class="a5-label">Статус</div>
                  <div class="a5-value">{{ data.order.status }}</div>
                </div>
              </div>
            </section>

            <table class="a5-table">
              <thead>
                <tr>
                  <th>№</th>
                  <th>Товар</th>
                  <th>К-сть</th>
                  <th>Ціна</th>
                  <th>Сума</th>
                  <th>Гарантія</th>
                </tr>
              </thead>
              <tbody>
                @for (item of data.order.items; track item.productId; let idx = $index) {
                  <tr>
                    <td>{{ idx + 1 }}</td>
                    <td>
                      <strong>{{ item.productName }}</strong>
                      @if (item.sku) {
                        <div class="a5-label">{{ item.sku }}</div>
                      }
                    </td>
                    <td>{{ item.qty }}</td>
                    <td>{{ item.price | number: '1.0-0' }} грн</td>
                    <td>{{ item.qty * item.price | number: '1.0-0' }} грн</td>
                    <td>{{ item.warrantyMonths }} міс.</td>
                  </tr>
                }
              </tbody>
            </table>

            <div class="a5-totals">
              @if (data.order.discount > 0) {
                <div class="a5-total-row">
                  <span>Сума без знижки:</span>
                  <span>
                    {{ saleSubtotal(data.order) | currency: 'UAH' : '' : '1.0-0' }}
                    грн
                  </span>
                </div>
                <div class="a5-total-row">
                  <span>Знижка:</span>
                  <span>-{{ data.order.discount | currency: 'UAH' : '' : '1.0-0' }} грн</span>
                </div>
              }
              <div class="a5-total-row grand">
                <span>Разом до сплати:</span>
                <span>{{ data.order.total | currency: 'UAH' : '' : '1.0-0' }} грн</span>
              </div>
            </div>

            @if (data.order.notes) {
              <section class="a5-box">
                <div class="a5-box-title">Примітка</div>
                <div>{{ data.order.notes }}</div>
              </section>
            }

            <p class="a5-notes">
              Товар перевірено, претензій до комплектації та зовнішнього вигляду немає.
              Гарантійне обслуговування здійснюється за наявності цього документа та збережених пломб.
            </p>

            <footer class="a5-signatures">
              <div>
                <strong>Продавець</strong>
                <div class="a5-sig-line">підпис / ПІБ</div>
              </div>
              <div>
                <strong>Покупець</strong>
                <div class="a5-sig-line">підпис / ПІБ</div>
              </div>
            </footer>
          </article>
        }

        @case ('service') {
          <article class="a5-sheet">
            <header class="a5-header">
              <div>
                <div class="a5-brand-row">
                  <app-brand-mark [size]="30" />
                  <div class="a5-brand">Єврокомп Сервіс</div>
                </div>
                <div class="a5-company-meta">
                  Акт прийому / квитанція ремонту<br>
                  Тел.: +380 (67) 000-00-00 · evrocomp.crm
                </div>
              </div>
              <div class="a5-doc-info">
                <div class="a5-doc-title">Квитанція № {{ data.order.number }}</div>
                <div class="a5-doc-meta">
                  від {{ data.order.createdAt | date: 'dd.MM.yyyy HH:mm' }}
                </div>
              </div>
            </header>

            <section class="a5-box">
              <div class="a5-box-title">Клієнт та статус</div>
              <div class="a5-grid">
                <div>
                  <div class="a5-label">ПІБ клієнта</div>
                  <div class="a5-value">{{ data.order.customerName }}</div>
                </div>
                <div>
                  <div class="a5-label">Телефон</div>
                  <div class="a5-value">{{ data.order.customerPhone }}</div>
                </div>
                <div>
                  <div class="a5-label">Майстер</div>
                  <div class="a5-value">{{ data.order.technician || '—' }}</div>
                </div>
                <div>
                  <div class="a5-label">Статус</div>
                  <div class="a5-value">{{ data.order.status }}</div>
                </div>
              </div>
            </section>

            <section class="a5-box">
              <div class="a5-box-title">Пристрій</div>
              <div class="a5-grid">
                <div>
                  <div class="a5-label">Тип</div>
                  <div class="a5-value">{{ data.order.deviceType }}</div>
                </div>
                <div>
                  <div class="a5-label">Серійний номер (S/N)</div>
                  <div class="a5-value">{{ data.order.serialNumber || 'Не вказано' }}</div>
                </div>
                <div class="a5-grid-full">
                  <div class="a5-label">Модель</div>
                  <div class="a5-value">{{ data.order.deviceModel }}</div>
                </div>
              </div>
            </section>

            <section class="a5-box">
              <div class="a5-box-title">Несправність (зі слів клієнта)</div>
              <div>{{ data.order.issueDescription }}</div>
            </section>

            <section class="a5-box">
              <div class="a5-box-title">Діагностика та виконані роботи</div>
              <div><strong>Діагностика:</strong> {{ data.order.diagnostics || 'В очікуванні' }}</div>
              <div class="a5-work-done">
                <strong>Виконано:</strong> {{ data.order.workDone || '—' }}
              </div>
            </section>

            <div class="a5-totals">
              <div class="a5-total-row grand">
                <span>Вартість робіт:</span>
                <span>{{ data.order.estimatedCost | currency: 'UAH' : '' : '1.0-0' }} грн</span>
              </div>
            </div>

            <p class="a5-notes">
              Сервісний центр не несе відповідальності за збереження даних на носіях клієнта.
              Термін безкоштовного зберігання готового пристрою становить 14 днів після повідомлення про готовність.
            </p>

            <footer class="a5-signatures">
              <div>
                <strong>Прийняв / видав майстер</strong>
                <div class="a5-sig-line">підпис / ПІБ</div>
              </div>
              <div>
                <strong>Клієнт (з умовами згоден)</strong>
                <div class="a5-sig-line">підпис / ПІБ</div>
              </div>
            </footer>
          </article>
        }
      }
    </mat-dialog-content>

    <mat-dialog-actions align="end" class="no-print">
      <button mat-stroked-button type="button" mat-dialog-close>Закрити</button>
      <button mat-flat-button type="button" (click)="print()">
        <mat-icon aria-hidden="true">print</mat-icon>
        Друкувати A5
      </button>
    </mat-dialog-actions>
  `,
})
export class PrintA5DialogComponent {
  protected readonly data = inject<PrintA5DialogData>(MAT_DIALOG_DATA);

  protected saleSubtotal(order: SaleOrder): number {
    return order.items.reduce((sum, item) => sum + item.qty * item.price, 0);
  }

  print(): void {
    window.print();
  }
}

export function openPrintA5Dialog(
  dialog: MatDialog,
  data: PrintA5DialogData,
): MatDialogRef<PrintA5DialogComponent> {
  return dialog.open<PrintA5DialogComponent, PrintA5DialogData>(PrintA5DialogComponent, {
    data,
    panelClass: 'print-a5-dialog-panel',
    width: '720px',
    maxWidth: '95vw',
  });
}
