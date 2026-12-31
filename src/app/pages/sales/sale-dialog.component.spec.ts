import { OverlayContainer } from '@angular/cdk/overlay';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { vi } from 'vitest';
import { CrmStoreService } from '../../core/crm-store.service';
import { Product } from '../../core/models';
import { NotificationService } from '../../core/notification.service';
import { SaleDialogComponent } from './sale-dialog.component';

function getElement(nativeElement: unknown): HTMLElement {
  if (nativeElement instanceof HTMLElement) {
    return nativeElement;
  }
  throw new Error('Expected HTMLElement');
}

function getComboboxInput(fixture: ComponentFixture<SaleDialogComponent>): HTMLInputElement {
  const input = getElement(fixture.nativeElement).querySelector(
    'input[role="combobox"]',
  ) as HTMLInputElement | null;
  if (!input) {
    throw new Error('Expected product combobox input');
  }
  return input;
}

function getAddButton(fixture: ComponentFixture<SaleDialogComponent>): HTMLButtonElement {
  const button = Array.from(getElement(fixture.nativeElement).querySelectorAll('button')).find(
    (btn) => btn.textContent?.includes('Додати'),
  );
  if (!button) {
    throw new Error('Expected Add button');
  }
  return button;
}

function getOverlayOptions(overlayContainer: OverlayContainer): HTMLElement[] {
  return Array.from(overlayContainer.getContainerElement().querySelectorAll('mat-option'));
}

function openAutocomplete(
  fixture: ComponentFixture<SaleDialogComponent>,
  input: HTMLInputElement,
): void {
  input.focus();
  input.click();
  fixture.detectChanges();
}

function setSearchValue(
  fixture: ComponentFixture<SaleDialogComponent>,
  input: HTMLInputElement,
  value: string,
): void {
  input.value = value;
  input.dispatchEvent(new Event('input'));
  fixture.detectChanges();
}

describe('SaleDialogComponent product search', () => {
  const sampleProducts: readonly Product[] = [
    {
      id: 'p-1',
      sku: 'SSD-980',
      name: 'SSD Samsung 980 NVMe 1TB',
      category: 'Комплектуючі',
      costPrice: 3100,
      price: 3890,
      stock: 5,
      warrantyMonths: 36,
      description: 'Швидкий накопичувач PCIe 3.0',
    },
    {
      id: 'p-2',
      sku: 'MSE-185',
      name: 'Миша Logitech M185 Wireless',
      category: 'Периферія',
      costPrice: 400,
      price: 599,
      stock: 3,
      warrantyMonths: 24,
      description: 'Бездротова компактна миша',
    },
    {
      id: 'p-3',
      sku: 'OUT-001',
      name: 'Монітор Dell 27',
      category: 'Монітори',
      costPrice: 7000,
      price: 8900,
      stock: 0,
      warrantyMonths: 36,
      description: 'IPS матриця 4K',
    },
  ];

  let fixture: ComponentFixture<SaleDialogComponent>;
  let overlayContainer: OverlayContainer;

  beforeEach(async () => {
    const storeStub = {
      products: signal(sampleProducts),
      addSale: vi.fn(),
    };
    const notificationStub = {
      notify: vi.fn(),
    };
    const dialogRefStub = {
      close: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [SaleDialogComponent],
      providers: [
        { provide: CrmStoreService, useValue: storeStub },
        { provide: NotificationService, useValue: notificationStub },
        { provide: MatDialogRef, useValue: dialogRefStub },
      ],
    }).compileComponents();

    overlayContainer = TestBed.inject(OverlayContainer);
    fixture = TestBed.createComponent(SaleDialogComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    overlayContainer.getContainerElement().replaceChildren();
  });

  it('lists all catalog products when search input is empty', () => {
    const input = getComboboxInput(fixture);
    openAutocomplete(fixture, input);

    const options = getOverlayOptions(overlayContainer);
    expect(options.length).toBe(3);
    expect(options[0].textContent).toContain('SSD Samsung 980 NVMe 1TB');
    expect(options[1].textContent).toContain('Миша Logitech M185 Wireless');
    expect(options[2].textContent).toContain('Монітор Dell 27');
  });

  it('filters products case-insensitively by name, SKU, category, description, and multi-word query', () => {
    const input = getComboboxInput(fixture);
    openAutocomplete(fixture, input);

    // By name
    setSearchValue(fixture, input, 'samsung');
    let options = getOverlayOptions(overlayContainer);
    expect(options.length).toBe(1);
    expect(options[0].textContent).toContain('SSD Samsung 980 NVMe 1TB');

    // By SKU
    setSearchValue(fixture, input, 'mse-185');
    options = getOverlayOptions(overlayContainer);
    expect(options.length).toBe(1);
    expect(options[0].textContent).toContain('Миша Logitech M185 Wireless');

    // By category
    setSearchValue(fixture, input, 'монітори');
    options = getOverlayOptions(overlayContainer);
    expect(options.length).toBe(1);
    expect(options[0].textContent).toContain('Монітор Dell 27');

    // By description
    setSearchValue(fixture, input, 'pcie');
    options = getOverlayOptions(overlayContainer);
    expect(options.length).toBe(1);
    expect(options[0].textContent).toContain('SSD Samsung 980 NVMe 1TB');

    // Multi-word query across fields
    setSearchValue(fixture, input, 'бездротова logitech');
    options = getOverlayOptions(overlayContainer);
    expect(options.length).toBe(1);
    expect(options[0].textContent).toContain('Миша Logitech M185 Wireless');
  });

  it('shows empty state option and keeps Add disabled for unmatched free text', () => {
    const input = getComboboxInput(fixture);
    const addButton = getAddButton(fixture);
    openAutocomplete(fixture, input);

    setSearchValue(fixture, input, 'неіснуючий');

    const options = getOverlayOptions(overlayContainer);
    expect(options.length).toBe(1);
    expect(options[0].getAttribute('aria-disabled')).toBe('true');
    expect(options[0].textContent).toContain('Товарів за запитом «неіснуючий» не знайдено');
    expect(addButton.disabled).toBe(true);
  });

  it('enables Add after selecting an in-stock product and shows full list when reopened', () => {
    const input = getComboboxInput(fixture);
    const addButton = getAddButton(fixture);
    openAutocomplete(fixture, input);

    setSearchValue(fixture, input, 'samsung');
    const [matchedOption] = getOverlayOptions(overlayContainer);
    matchedOption.click();
    fixture.detectChanges();

    expect(input.value).toBe('SSD Samsung 980 NVMe 1TB');
    expect(addButton.disabled).toBe(false);

    // Reopening the dropdown exposes all products rather than filtering to only the selected one
    openAutocomplete(fixture, input);
    const optionsAfterReopen = getOverlayOptions(overlayContainer);
    expect(optionsAfterReopen.length).toBe(3);
  });

  it('resets picker input and reduces remaining stock after adding to cart', async () => {
    const input = getComboboxInput(fixture);
    const addButton = getAddButton(fixture);
    openAutocomplete(fixture, input);

    const options = getOverlayOptions(overlayContainer);
    options[1].click(); // Logitech M185 (stock 3)
    fixture.detectChanges();

    addButton.click();
    // MatAutocompleteTrigger.writeValue defers updating input.value to a microtask.
    await Promise.resolve();
    fixture.detectChanges();

    expect(input.value).toBe('');
    expect(addButton.disabled).toBe(true);

    openAutocomplete(fixture, input);
    const updatedOptions = getOverlayOptions(overlayContainer);
    expect(updatedOptions[1].textContent).toContain('доступно: 2');
  });

  it('renders out-of-stock products as disabled options', () => {
    const input = getComboboxInput(fixture);
    openAutocomplete(fixture, input);

    const outOfStockOption = getOverlayOptions(overlayContainer).find((opt) =>
      opt.textContent?.includes('Монітор Dell 27'),
    );
    expect(outOfStockOption).toBeDefined();
    expect(outOfStockOption?.getAttribute('aria-disabled')).toBe('true');
    expect(outOfStockOption?.textContent).toContain('немає в наявності');
  });
});
