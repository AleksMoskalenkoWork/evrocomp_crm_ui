import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { App } from './app';
import { AuthService } from './core/auth.service';
import { CrmStoreService } from './core/crm-store.service';
import { CatalogComponent } from './pages/catalog/catalog.component';
import { LoginComponent } from './pages/login/login.component';

function getElement(nativeElement: unknown): HTMLElement {
  if (nativeElement instanceof HTMLElement) {
    return nativeElement;
  }
  throw new Error('Expected HTMLElement');
}

describe('App UI smoke tests', () => {
  beforeEach(async () => {
    const authStub = {
      isAuthenticated: () => true,
      hasPermission: () => true,
      firstAllowedRoute: () => '/crm/catalog',
      waitUntilInitialized: vi.fn(async () => undefined),
      login: vi.fn(async () => ({ ok: true })),
    };
    const storeStub = {
      products: signal([
        {
          id: 'p-1',
          sku: '482910',
          name: 'SSD Samsung 980',
          category: 'Комплектуючі' as const,
          costPrice: 3100,
          price: 3890,
          stock: 11,
          warrantyMonths: 36,
          description: 'NVMe',
        },
      ]),
      loading: signal(false),
      error: signal<string | null>(null),
      loadAll: vi.fn(async () => undefined),
    };

    await TestBed.configureTestingModule({
      imports: [App, LoginComponent, CatalogComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authStub },
        { provide: CrmStoreService, useValue: storeStub },
      ],
    }).compileComponents();
  });

  it('creates the root App component', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('renders LoginComponent with required Email, Password fields, and disabled submit when empty', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
    const element = getElement(fixture.nativeElement);

    const heading = element.querySelector('h1');
    const submitBtn = element.querySelector('button[type="submit"]');
    const inputs = element.querySelectorAll('input');

    expect(heading?.textContent).toContain('Вас вітає');
    expect(inputs.length).toBe(2);
    expect(submitBtn instanceof HTMLButtonElement).toBe(true);
    expect(submitBtn?.textContent).toContain('Вхід');
    expect(submitBtn instanceof HTMLButtonElement && submitBtn.disabled).toBe(true);
  });

  it('renders CatalogComponent with Material table, stats, markup columns, and action buttons', () => {
    const fixture = TestBed.createComponent(CatalogComponent);
    fixture.detectChanges();
    const element = getElement(fixture.nativeElement);

    const heading = element.querySelector('h1');
    const headers = Array.from(element.querySelectorAll('thead th')).map((th) =>
      th.textContent?.trim(),
    );
    const rows = element.querySelectorAll('tbody tr');
    const iconButtons = element.querySelectorAll('button[aria-label]');

    expect(heading?.textContent).toContain('Каталог товарів');
    expect(headers).toContain('Доступно');
    expect(headers).toContain('Собівартість');
    expect(headers).toContain('Ціна продажу');
    expect(headers).toContain('Націнка');
    expect(rows.length).toBe(1);
    expect(iconButtons.length).toBeGreaterThan(0);
  });
});
