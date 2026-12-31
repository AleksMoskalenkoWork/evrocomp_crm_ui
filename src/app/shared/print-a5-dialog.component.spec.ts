import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { vi } from 'vitest';
import { SaleOrder, ServiceOrder } from '../core/models';
import { PrintA5DialogComponent, PrintA5DialogData } from './print-a5-dialog.component';

function getElement(nativeElement: unknown): HTMLElement {
  if (nativeElement instanceof HTMLElement) {
    return nativeElement;
  }
  throw new Error('Expected HTMLElement');
}

function createFixture(data: PrintA5DialogData): ComponentFixture<PrintA5DialogComponent> {
  TestBed.configureTestingModule({
    imports: [PrintA5DialogComponent],
    providers: [
      { provide: MAT_DIALOG_DATA, useValue: data },
      { provide: MatDialogRef, useValue: { close: vi.fn() } },
    ],
  });
  const fixture = TestBed.createComponent(PrintA5DialogComponent);
  fixture.detectChanges();
  return fixture;
}

describe('PrintA5DialogComponent', () => {
  const sampleSale: SaleOrder = {
    id: 'sale-1',
    number: 'П-2026-010',
    createdAt: '2026-12-30T10:00:00.000Z',
    customerName: 'Петренко Іван',
    customerPhone: '+380 67 123 45 67',
    paymentMethod: 'Готівка',
    status: 'Оплачено',
    items: [
      {
        productId: 'p-1',
        sku: 'SSD-980',
        productName: 'SSD Samsung 980 NVMe 1TB',
        qty: 2,
        price: 3890,
        warrantyMonths: 36,
      },
    ],
    discount: 90,
    total: 7690,
    notes: 'Перевірено при покупці',
  };

  const sampleService: ServiceOrder = {
    id: 'srv-1',
    number: 'С-2026-010',
    createdAt: '2026-12-30T11:30:00.000Z',
    customerName: 'Іваненко Марія',
    customerPhone: '+380 93 555 44 33',
    deviceType: 'Ноутбук',
    deviceModel: 'Dell Latitude 5420',
    serialNumber: 'DL-12345',
    issueDescription: 'Не заряджається батарея',
    diagnostics: 'Несправний розʼєм живлення',
    workDone: 'Заміна розʼєму живлення',
    estimatedCost: 1500,
    status: 'Готово',
    technician: 'Коваленко О.',
  };

  afterEach(() => {
    document.body.classList.remove('print-document-open');
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
  });

  it('renders two A5 sale copies (customer and seller) inside an A4 sheet', () => {
    const fixture = createFixture({ kind: 'sale', order: sampleSale });
    const element = getElement(fixture.nativeElement);

    const a4Sheet = element.querySelector('.a4-sheet');
    expect(a4Sheet).not.toBeNull();

    const copies = Array.from(element.querySelectorAll('article.a5-sheet'));
    expect(copies.length).toBe(2);

    const customerCopy = element.querySelector('article.a5-sheet[data-copy="customer"]');
    const sellerCopy = element.querySelector('article.a5-sheet[data-copy="seller"]');
    expect(customerCopy).not.toBeNull();
    expect(sellerCopy).not.toBeNull();
    expect(sellerCopy?.classList.contains('a5-sheet-second')).toBe(true);

    expect(customerCopy?.textContent).toContain('Примірник замовника');
    expect(sellerCopy?.textContent).toContain('Примірник продавця');

    for (const copy of copies) {
      expect(copy.textContent).toContain('П-2026-010');
      expect(copy.textContent).toContain('Петренко Іван');
      expect(copy.textContent).toContain('+380 67 123 45 67');
      expect(copy.textContent).toContain('SSD Samsung 980 NVMe 1TB');
      expect(copy.textContent).toContain('SSD-980');
      expect(copy.textContent).toContain('-90 грн');
      expect(copy.textContent).toMatch(/7[,\s]690 грн/);
      expect(copy.textContent).toContain('Перевірено при покупці');
    }
  });

  it('renders dash fallback when sale customerName is empty in both copies', () => {
    const fixture = createFixture({
      kind: 'sale',
      order: { ...sampleSale, customerName: '', customerPhone: '' },
    });
    const element = getElement(fixture.nativeElement);
    const copies = Array.from(element.querySelectorAll('article.a5-sheet'));

    expect(copies.length).toBe(2);
    for (const copy of copies) {
      const labels = Array.from(copy.querySelectorAll('.a5-label'));
      const clientLabel = labels.find((el) => el.textContent?.trim() === 'Клієнт');
      expect(clientLabel?.parentElement?.textContent).toContain('—');
    }
  });

  it('renders two A5 service copies (customer and seller) inside an A4 sheet', () => {
    const fixture = createFixture({ kind: 'service', order: sampleService });
    const element = getElement(fixture.nativeElement);

    const a4Sheet = element.querySelector('.a4-sheet');
    expect(a4Sheet).not.toBeNull();

    const copies = Array.from(element.querySelectorAll('article.a5-sheet'));
    expect(copies.length).toBe(2);

    const customerCopy = element.querySelector('article.a5-sheet[data-copy="customer"]');
    const sellerCopy = element.querySelector('article.a5-sheet[data-copy="seller"]');
    expect(customerCopy?.textContent).toContain('Примірник замовника');
    expect(sellerCopy?.textContent).toContain('Примірник продавця');
    expect(sellerCopy?.classList.contains('a5-sheet-second')).toBe(true);

    for (const copy of copies) {
      expect(copy.textContent).toContain('С-2026-010');
      expect(copy.textContent).toContain('Іваненко Марія');
      expect(copy.textContent).toContain('Dell Latitude 5420');
      expect(copy.textContent).toContain('DL-12345');
      expect(copy.textContent).toContain('Не заряджається батарея');
      expect(copy.textContent).toContain('Несправний розʼєм живлення');
      expect(copy.textContent).toContain('Заміна розʼєму живлення');
      expect(copy.textContent).toMatch(/1[,\s]500 грн/);
    }
  });

  it('prints both A5 copies on a single A4 landscape sheet via an isolated iframe', () => {
    const fixture = createFixture({ kind: 'sale', order: sampleSale });
    const element = getElement(fixture.nativeElement);

    const captured: { frame: HTMLIFrameElement | null } = { frame: null };
    const iframeFocusSpy = vi.fn();
    const iframePrintSpy = vi.fn();
    const originalAppendChild = document.body.appendChild.bind(document.body);
    const appendSpy = vi.spyOn(document.body, 'appendChild').mockImplementation((node) => {
      const appended = originalAppendChild(node);
      if (node instanceof HTMLIFrameElement) {
        captured.frame = node;
        const win = node.contentWindow;
        if (win) {
          Object.defineProperty(win, 'focus', { value: iframeFocusSpy, configurable: true });
          Object.defineProperty(win, 'print', { value: iframePrintSpy, configurable: true });
        }
      }
      return appended;
    });

    const printButton = Array.from(element.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes('Друкувати A4 (2 × A5)'),
    );
    expect(printButton).toBeDefined();
    printButton?.click();

    expect(appendSpy).toHaveBeenCalled();
    expect(captured.frame).not.toBeNull();
    expect(iframeFocusSpy).toHaveBeenCalledTimes(1);
    expect(iframePrintSpy).toHaveBeenCalledTimes(1);

    const frame = captured.frame;
    if (!frame) {
      throw new Error('Expected print iframe to be appended');
    }
    const frameDoc = frame.contentDocument;
    expect(frameDoc).not.toBeNull();
    const styleText = frameDoc?.querySelector('style')?.textContent ?? '';
    expect(styleText).toContain('size: A4 landscape');
    expect(styleText).toContain('margin: 0');
    expect(frameDoc?.querySelectorAll('.a4-sheet').length).toBe(1);

    const copies = Array.from(frameDoc?.querySelectorAll('article.a5-sheet') ?? []);
    expect(copies.length).toBe(2);
    expect(copies[0].textContent).toContain('Примірник замовника');
    expect(copies[1].textContent).toContain('Примірник продавця');

    frame.contentWindow?.dispatchEvent(new Event('afterprint'));
    expect(document.body.contains(frame)).toBe(false);
  });

  it('toggles print-document-open class on document.body during dialog lifecycle', () => {
    const fixture = createFixture({ kind: 'sale', order: sampleSale });
    expect(document.body.classList.contains('print-document-open')).toBe(true);

    fixture.destroy();
    expect(document.body.classList.contains('print-document-open')).toBe(false);
  });
});
