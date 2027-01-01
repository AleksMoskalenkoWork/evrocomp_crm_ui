import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  DOCUMENT,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';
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
    <h2 mat-dialog-title class="no-print">Друк документа (A4 — 2 × A5)</h2>

    <mat-dialog-content
      class="a5-preview-wrap"
      tabindex="0"
      role="region"
      aria-label="Попередній перегляд документа A4 (2 × A5)"
    >
      <div class="a4-sheet" #printSheet>
        @for (copy of copies; track copy.id) {
          @switch (data.kind) {
            @case ('sale') {
              <article
                class="a5-sheet"
                [class.a5-sheet-second]="$index === 1"
                [attr.data-copy]="copy.id"
                [attr.aria-label]="copy.label"
              >
                <header class="a5-header">
                  <div>
                    <div class="a5-brand-row">
                      <app-brand-mark [size]="30" />
                      <div class="a5-brand">Єврокомп</div>
                    </div>
                    <div class="a5-company-meta">
                      Компʼютерна техніка та сервісний центр<br />
                      Тел.: +380 (67) 000-00-00 · evrocomp.crm
                    </div>
                  </div>
                  <div class="a5-doc-info">
                    <div class="a5-copy-badge">{{ copy.label }}</div>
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
                  Гарантійне обслуговування здійснюється за наявності цього документа та збережених
                  пломб.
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
              <article
                class="a5-sheet"
                [class.a5-sheet-second]="$index === 1"
                [attr.data-copy]="copy.id"
                [attr.aria-label]="copy.label"
              >
                <header class="a5-header">
                  <div>
                    <div class="a5-brand-row">
                      <app-brand-mark [size]="30" />
                      <div class="a5-brand">Єврокомп Сервіс</div>
                    </div>
                    <div class="a5-company-meta">
                      Акт прийому / квитанція ремонту<br />
                      Тел.: +380 (67) 000-00-00 · evrocomp.crm
                    </div>
                  </div>
                  <div class="a5-doc-info">
                    <div class="a5-copy-badge">{{ copy.label }}</div>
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
                  <div>
                    <strong>Діагностика:</strong> {{ data.order.diagnostics || 'В очікуванні' }}
                  </div>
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
                  Термін безкоштовного зберігання готового пристрою становить 14 днів після
                  повідомлення про готовність.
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
        }
      </div>
    </mat-dialog-content>

    <mat-dialog-actions align="end" class="no-print">
      <button mat-stroked-button type="button" mat-dialog-close>Закрити</button>
      <button mat-flat-button type="button" (click)="print()">
        <mat-icon aria-hidden="true">print</mat-icon>
        Друкувати A4 (2 × A5)
      </button>
    </mat-dialog-actions>
  `,
})
export class PrintA5DialogComponent {
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly printSheet = viewChild<ElementRef<HTMLElement>>('printSheet');
  private activePrintFrame: HTMLIFrameElement | null = null;
  private cleanupTimer: ReturnType<typeof setTimeout> | null = null;
  protected readonly data = inject<PrintA5DialogData>(MAT_DIALOG_DATA);
  protected readonly copies = [
    { id: 'customer', label: 'Примірник замовника' },
    { id: 'seller', label: 'Примірник продавця' },
  ] as const;

  constructor() {
    this.document.body.classList.add('print-document-open');
    this.destroyRef.onDestroy(() => {
      this.document.body.classList.remove('print-document-open');
      this.cleanupPrintFrame();
    });
  }

  protected saleSubtotal(order: SaleOrder): number {
    return order.items.reduce((sum, item) => sum + item.qty * item.price, 0);
  }

  print(): void {
    this.cleanupPrintFrame();

    const sheetEl = this.printSheet()?.nativeElement;
    if (!sheetEl) {
      window.print();
      return;
    }

    const iframe = this.document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.left = '-10000px';
    iframe.style.top = '0';
    iframe.style.width = '297mm';
    iframe.style.height = '210mm';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';

    this.activePrintFrame = iframe;
    this.document.body.appendChild(iframe);

    const frameWin = iframe.contentWindow;
    const frameDoc = iframe.contentDocument ?? frameWin?.document;
    if (!frameWin || !frameDoc) {
      this.cleanupPrintFrame();
      window.print();
      return;
    }

    frameDoc.open();
    frameDoc.write(this.buildPrintDocumentHtml(sheetEl.outerHTML));
    frameDoc.close();

    // Force synchronous layout before triggering print.
    void frameDoc.body?.offsetHeight;

    const handleAfterPrint = (): void => {
      this.cleanupPrintFrame();
    };
    frameWin.addEventListener('afterprint', handleAfterPrint, { once: true });
    this.cleanupTimer = setTimeout(() => {
      this.cleanupPrintFrame();
    }, 60_000);

    frameWin.focus();
    frameWin.print();
  }

  private cleanupPrintFrame(): void {
    if (this.cleanupTimer !== null) {
      clearTimeout(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    if (this.activePrintFrame) {
      this.activePrintFrame.remove();
      this.activePrintFrame = null;
    }
  }

  private escapeHtml(value: string): string {
    return value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  private buildPrintDocumentHtml(sheetMarkup: string): string {
    const title =
      this.data.kind === 'sale'
        ? `Товарний чек № ${this.data.order.number}`
        : `Квитанція № ${this.data.order.number}`;
    const safeTitle = this.escapeHtml(title);

    return `<!doctype html>
<html lang="uk">
  <head>
    <meta charset="utf-8">
    <title>${safeTitle}</title>
    <style>
      @page {
        size: A4 landscape;
        margin: 0;
      }

      *,
      *::before,
      *::after {
        box-sizing: border-box;
      }

      html,
      body {
        margin: 0;
        padding: 0;
        width: 100%;
        height: 100%;
        overflow: hidden;
        background: #ffffff;
        color: #111827;
        font-family: 'Roboto', 'Segoe UI', Helvetica, Arial, sans-serif;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }

      .a4-sheet {
        width: 100%;
        height: 100%;
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        align-items: stretch;
        overflow: hidden;
        background: #ffffff;
      }

      .a5-sheet {
        min-width: 0;
        height: 100%;
        padding: 8mm 7mm;
        display: flex;
        flex-direction: column;
        gap: 3mm;
        font-size: 8.5pt;
        line-height: 1.32;
        overflow: hidden;
      }

      .a5-sheet-second {
        border-left: 1px dashed #64748b;
      }

      app-brand-mark {
        display: inline-flex;
        flex-shrink: 0;
        line-height: 0;
      }

      app-brand-mark svg {
        display: block;
      }

      .a5-copy-badge {
        display: inline-block;
        font-size: 7.5pt;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.03em;
        color: #1e3a8a;
        background: #eff6ff;
        border: 1px solid #93c5fd;
        border-radius: 1.5mm;
        padding: 0.5mm 2mm;
        margin-bottom: 1mm;
      }

      .a5-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 3mm;
        border-bottom: 2px solid #1e3a8a;
        padding-bottom: 2mm;
      }

      .a5-brand-row {
        display: flex;
        align-items: center;
        gap: 2.5mm;
      }

      .a5-brand {
        font-size: 12.5pt;
        font-weight: 800;
        letter-spacing: 0.04em;
        color: #1e3a8a;
        text-transform: uppercase;
      }

      .a5-company-meta {
        font-size: 7.5pt;
        color: #4b5563;
        margin-top: 1mm;
      }

      .a5-doc-info {
        text-align: right;
      }

      .a5-doc-title {
        font-size: 10pt;
        font-weight: 700;
        color: #111827;
      }

      .a5-doc-meta {
        font-size: 8pt;
        color: #374151;
      }

      .a5-box {
        border: 1px solid #cbd5e1;
        border-radius: 2mm;
        padding: 2mm 2.5mm;
      }

      .a5-box-title {
        font-size: 7.5pt;
        font-weight: 700;
        text-transform: uppercase;
        color: #1e3a8a;
        margin-bottom: 1.5mm;
      }

      .a5-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 2mm 4mm;
      }

      .a5-grid-full {
        grid-column: 1 / -1;
      }

      .a5-label {
        color: #6b7280;
        font-size: 7pt;
      }

      .a5-value {
        font-weight: 600;
        font-size: 8.5pt;
        overflow-wrap: anywhere;
      }

      .a5-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 8pt;
      }

      .a5-table th,
      .a5-table td {
        border: 1px solid #cbd5e1;
        padding: 1.2mm 1.5mm;
        text-align: left;
        overflow-wrap: anywhere;
      }

      .a5-table th {
        background: #f1f5f9;
        font-weight: 700;
      }

      .a5-totals {
        margin-left: auto;
        min-width: 58mm;
        display: flex;
        flex-direction: column;
        gap: 1mm;
        font-size: 8.5pt;
      }

      .a5-total-row {
        display: flex;
        justify-content: space-between;
        gap: 4mm;
      }

      .a5-total-row.grand {
        font-size: 10.5pt;
        font-weight: 800;
        border-top: 1.5px solid #111827;
        padding-top: 1.5mm;
        margin-top: 1mm;
      }

      .a5-notes {
        margin: 0;
        font-size: 7pt;
        color: #4b5563;
      }

      .a5-work-done {
        margin-top: 2mm;
      }

      .a5-signatures {
        margin-top: auto;
        padding-top: 3mm;
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 6mm;
        font-size: 8pt;
      }

      .a5-sig-line {
        border-top: 1px solid #374151;
        margin-top: 6mm;
        padding-top: 1mm;
        text-align: center;
        color: #4b5563;
        font-size: 7pt;
      }
    </style>
  </head>
  <body>${sheetMarkup}</body>
</html>`;
  }
}

export function openPrintA5Dialog(
  dialog: MatDialog,
  data: PrintA5DialogData,
): MatDialogRef<PrintA5DialogComponent> {
  return dialog.open<PrintA5DialogComponent, PrintA5DialogData>(PrintA5DialogComponent, {
    data,
    panelClass: 'print-a5-dialog-panel',
    width: '1200px',
    maxWidth: '96vw',
  });
}
