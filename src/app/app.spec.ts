import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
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
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App, LoginComponent, CatalogComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('creates the root App component', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('renders LoginComponent with accessible heading, fields, and submit button', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
    const element = getElement(fixture.nativeElement);

    const heading = element.querySelector('h1');
    const submitBtn = element.querySelector('button[type="submit"]');
    const inputs = element.querySelectorAll('input');

    expect(heading?.textContent).toContain('Вас вітає');
    expect(inputs.length).toBe(2);
    expect(submitBtn?.textContent).toContain('Вхід');
  });

  it('renders CatalogComponent with Material table, stats, and action buttons', () => {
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
    expect(rows.length).toBeGreaterThan(0);
    expect(iconButtons.length).toBeGreaterThan(0);
  });
});
