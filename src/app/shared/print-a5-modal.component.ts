import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { SaleOrder, ServiceOrder } from '../core/models';

@Component({
  selector: 'app-print-a5-modal',
  imports: [CurrencyPipe, DatePipe, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Попередній перегляд друку A5"
      (click)="closed.emit()"
    >
      <div class="modal-panel modal-print" (click)="$event.stopPropagation()">
        <div class="modal-header no-print">
          <h2 class="modal-title">Друк документа (формат A5)</h2>
          <div class="btn-group">
            <button type="button" class="btn btn-primary btn-sm" (click)="print()">
              Друкувати A5
            </button>
            <button type="button" class="btn btn-secondary btn-sm" (click)="closed.emit()">
              Закрити
            </button>
          </div>
        </div>

        <div class="a5-preview-wrap">
          @if (saleOrder(); as sale) {
            <article class="a5-sheet">
              <header class="a5-header">
                <div>
                  <div class="a5-brand">Єврокомп</div>
                  <div class="a5-company-meta">
                    Компʼютерна техніка та сервісний центр<br>
                    Тел.: +380 (67) 000-00-00 · evrocomp.crm
                  </div>
                </div>
                <div class="a5-doc-info">
                  <div class="a5-doc-title">Товарний чек № {{ sale.number }}</div>
                  <div class="a5-doc-meta">
                    від {{ sale.createdAt | date: 'dd.MM.yyyy HH:mm' }}
                  </div>
                </div>
              </header>

              <section class="a5-box">
                <div class="a5-box-title">Інформація про покупця</div>
                <div class="a5-grid">
                  <div>
                    <div class="a5-label">Клієнт</div>
                    <div class="a5-value">{{ sale.customerName }}</div>
                  </div>
                  <div>
                    <div class="a5-label">Телефон</div>
                    <div class="a5-value">{{ sale.customerPhone || '—' }}</div>
                  </div>
                  <div>
                    <div class="a5-label">Спосіб оплати</div>
                    <div class="a5-value">{{ sale.paymentMethod }}</div>
                  </div>
                  <div>
                    <div class="a5-label">Статус</div>
                    <div class="a5-value">{{ sale.status }}</div>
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
                  @for (item of sale.items; track item.productId; let idx = $index) {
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
                @if (sale.discount > 0) {
                  <div class="a5-total-row">
                    <span>Сума без знижки:</span>
                    <span>{{ sale.total + sale.discount | currency: 'UAH' : '' : '1.0-0' }} грн</span>
                  </div>
                  <div class="a5-total-row">
                    <span>Знижка:</span>
                    <span>-{{ sale.discount | currency: 'UAH' : '' : '1.0-0' }} грн</span>
                  </div>
                }
                <div class="a5-total-row grand">
                  <span>Разом до сплати:</span>
                  <span>{{ sale.total | currency: 'UAH' : '' : '1.0-0' }} грн</span>
                </div>
              </div>

              @if (sale.notes) {
                <section class="a5-box">
                  <div class="a5-box-title">Примітка</div>
                  <div>{{ sale.notes }}</div>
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

          @if (serviceOrder(); as srv) {
            <article class="a5-sheet">
              <header class="a5-header">
                <div>
                  <div class="a5-brand">Єврокомп Сервіс</div>
                  <div class="a5-company-meta">
                    Акт прийому / квитанція ремонту<br>
                    Тел.: +380 (67) 000-00-00 · evrocomp.crm
                  </div>
                </div>
                <div class="a5-doc-info">
                  <div class="a5-doc-title">Квитанція № {{ srv.number }}</div>
                  <div class="a5-doc-meta">
                    від {{ srv.createdAt | date: 'dd.MM.yyyy HH:mm' }}
                  </div>
                </div>
              </header>

              <section class="a5-box">
                <div class="a5-box-title">Клієнт та статус</div>
                <div class="a5-grid">
                  <div>
                    <div class="a5-label">ПІБ клієнта</div>
                    <div class="a5-value">{{ srv.customerName }}</div>
                  </div>
                  <div>
                    <div class="a5-label">Телефон</div>
                    <div class="a5-value">{{ srv.customerPhone }}</div>
                  </div>
                  <div>
                    <div class="a5-label">Майстер</div>
                    <div class="a5-value">{{ srv.technician || '—' }}</div>
                  </div>
                  <div>
                    <div class="a5-label">Статус</div>
                    <div class="a5-value">{{ srv.status }}</div>
                  </div>
                </div>
              </section>

              <section class="a5-box">
                <div class="a5-box-title">Пристрій</div>
                <div class="a5-grid">
                  <div>
                    <div class="a5-label">Тип</div>
                    <div class="a5-value">{{ srv.deviceType }}</div>
                  </div>
                  <div>
                    <div class="a5-label">Серійний номер (S/N)</div>
                    <div class="a5-value">{{ srv.serialNumber || 'Не вказано' }}</div>
                  </div>
                  <div style="grid-column: 1 / -1">
                    <div class="a5-label">Модель</div>
                    <div class="a5-value">{{ srv.deviceModel }}</div>
                  </div>
                </div>
              </section>

              <section class="a5-box">
                <div class="a5-box-title">Несправність (зі слів клієнта)</div>
                <div>{{ srv.issueDescription }}</div>
              </section>

              <section class="a5-box">
                <div class="a5-box-title">Діагностика та виконані роботи</div>
                <div><strong>Діагностика:</strong> {{ srv.diagnostics || 'В очікуванні' }}</div>
                <div style="margin-top: 2mm">
                  <strong>Виконано:</strong> {{ srv.workDone || '—' }}
                </div>
              </section>

              <div class="a5-totals">
                <div class="a5-total-row grand">
                  <span>Вартість робіт:</span>
                  <span>{{ srv.estimatedCost | currency: 'UAH' : '' : '1.0-0' }} грн</span>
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
        </div>
      </div>
    </div>
  `,
})
export class PrintA5ModalComponent {
  readonly saleOrder = input<SaleOrder | null>(null);
  readonly serviceOrder = input<ServiceOrder | null>(null);
  readonly closed = output<void>();

  print(): void {
    window.print();
  }
}
