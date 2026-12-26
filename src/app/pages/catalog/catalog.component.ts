import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CrmStoreService } from '../../core/crm-store.service';
import { PRODUCT_CATEGORIES, Product } from '../../core/models';

@Component({
  selector: 'app-catalog',
  imports: [ReactiveFormsModule, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <div class="page-header">
        <div>
          <h1 class="page-title">Каталог товарів</h1>
          <p class="page-subtitle">Управління номенклатурою, цінами, залишками та гарантією</p>
        </div>
        <button type="button" class="btn btn-primary" (click)="openCreateModal()">
          + Додати товар
        </button>
      </div>

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-label">Усього позицій</div>
          <div class="stat-value primary">{{ totalItems() }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Одиниць на складі</div>
          <div class="stat-value">{{ totalStock() }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Низький залишок (&le; 3 шт.)</div>
          <div class="stat-value warning">{{ lowStockCount() }}</div>
        </div>
      </div>

      <div class="crm-card">
        <div class="toolbar">
          <input
            type="search"
            class="form-control toolbar-search"
            placeholder="Пошук за назвою, артикулом або описом..."
            aria-label="Пошук товарів"
            [value]="searchQuery()"
            (input)="onSearchInput($event)"
          >
          <select
            class="form-control"
            style="width: auto; min-width: 200px"
            aria-label="Фільтр за категорією"
            [value]="selectedCategory()"
            (change)="onCategoryChange($event)"
          >
            <option value="">Усі категорії</option>
            @for (category of categories; track category) {
              <option [value]="category">{{ category }}</option>
            }
          </select>
        </div>

        @if (filteredProducts().length === 0) {
          <div class="empty-state">
            Товарів за вашим запитом не знайдено.
          </div>
        } @else {
          <div class="table-wrap">
            <table class="crm-table">
              <thead>
                <tr>
                  <th>Артикул</th>
                  <th>Назва</th>
                  <th>Категорія</th>
                  <th class="text-right">Ціна</th>
                  <th class="text-right">Залишок</th>
                  <th>Гарантія</th>
                  <th class="text-right">Дії</th>
                </tr>
              </thead>
              <tbody>
                @for (product of filteredProducts(); track product.id) {
                  <tr>
                    <td><code>{{ product.sku }}</code></td>
                    <td>
                      <div class="cell-primary">{{ product.name }}</div>
                      @if (product.description) {
                        <div class="cell-muted">{{ product.description }}</div>
                      }
                    </td>
                    <td><span class="badge badge-info">{{ product.category }}</span></td>
                    <td class="text-right cell-primary">
                      {{ product.price | number: '1.0-0' }} грн
                    </td>
                    <td class="text-right">
                      <span
                        class="badge"
                        [class.badge-danger]="product.stock === 0"
                        [class.badge-warning]="product.stock > 0 && product.stock <= 3"
                        [class.badge-success]="product.stock > 3"
                      >
                        {{ product.stock }} шт.
                      </span>
                    </td>
                    <td>{{ product.warrantyMonths }} міс.</td>
                    <td class="text-right">
                      <div class="btn-group">
                        <button
                          type="button"
                          class="btn btn-secondary btn-sm"
                          (click)="openEditModal(product)"
                        >
                          Редагувати
                        </button>
                        <button
                          type="button"
                          class="btn btn-danger btn-sm"
                          (click)="removeProduct(product.id)"
                        >
                          Видалити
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

    @if (isModalOpen()) {
      <div
        class="modal-backdrop"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="editingId() ? 'Редагувати товар' : 'Додати товар'"
        (click)="closeModal()"
      >
        <form
          class="modal-panel"
          [formGroup]="productForm"
          (ngSubmit)="saveProduct()"
          (click)="$event.stopPropagation()"
        >
          <div class="modal-header">
            <h2 class="modal-title">
              {{ editingId() ? 'Редагувати товар' : 'Новий товар' }}
            </h2>
            <button type="button" class="btn btn-secondary btn-sm" (click)="closeModal()">
              Закрити
            </button>
          </div>

          <div class="modal-body">
            <div class="form-grid">
              <div class="form-field full">
                <label for="prod-name">Назва товару *</label>
                <input
                  id="prod-name"
                  type="text"
                  class="form-control"
                  formControlName="name"
                  placeholder="Наприклад: SSD Kingston NV2 1TB"
                >
                @if (productForm.controls.name.touched && productForm.controls.name.invalid) {
                  <span class="form-error">Вкажіть назву товару</span>
                }
              </div>

              <div class="form-field">
                <label for="prod-sku">Артикул (SKU) *</label>
                <input
                  id="prod-sku"
                  type="text"
                  class="form-control"
                  formControlName="sku"
                  placeholder="SSD-KIN-1TB"
                >
                @if (productForm.controls.sku.touched && productForm.controls.sku.invalid) {
                  <span class="form-error">Вкажіть артикул</span>
                }
              </div>

              <div class="form-field">
                <label for="prod-category">Категорія *</label>
                <select id="prod-category" class="form-control" formControlName="category">
                  @for (category of categories; track category) {
                    <option [value]="category">{{ category }}</option>
                  }
                </select>
              </div>

              <div class="form-field">
                <label for="prod-price">Ціна (грн) *</label>
                <input
                  id="prod-price"
                  type="number"
                  min="0"
                  step="1"
                  class="form-control"
                  formControlName="price"
                >
              </div>

              <div class="form-field">
                <label for="prod-stock">Кількість на складі *</label>
                <input
                  id="prod-stock"
                  type="number"
                  min="0"
                  step="1"
                  class="form-control"
                  formControlName="stock"
                >
              </div>

              <div class="form-field">
                <label for="prod-warranty">Гарантія (міс.) *</label>
                <input
                  id="prod-warranty"
                  type="number"
                  min="0"
                  step="1"
                  class="form-control"
                  formControlName="warrantyMonths"
                >
              </div>

              <div class="form-field full">
                <label for="prod-desc">Короткий опис / характеристики</label>
                <textarea
                  id="prod-desc"
                  rows="3"
                  class="form-control"
                  formControlName="description"
                  placeholder="Основні технічні параметри..."
                ></textarea>
              </div>
            </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" (click)="closeModal()">
              Скасувати
            </button>
            <button type="submit" class="btn btn-primary" [disabled]="productForm.invalid">
              {{ editingId() ? 'Зберегти зміни' : 'Додати в каталог' }}
            </button>
          </div>
        </form>
      </div>
    }
  `,
})
export class CatalogComponent {
  private readonly store = inject(CrmStoreService);
  private readonly fb = inject(FormBuilder);

  protected readonly categories = PRODUCT_CATEGORIES;
  protected readonly searchQuery = signal('');
  protected readonly selectedCategory = signal('');
  protected readonly isModalOpen = signal(false);
  protected readonly editingId = signal<string | null>(null);

  protected readonly totalItems = computed(() => this.store.products().length);
  protected readonly totalStock = computed(() =>
    this.store.products().reduce((sum, p) => sum + p.stock, 0),
  );
  protected readonly lowStockCount = computed(
    () => this.store.products().filter((p) => p.stock <= 3).length,
  );

  protected readonly filteredProducts = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const category = this.selectedCategory();
    return this.store.products().filter((product) => {
      const matchesCategory = !category || product.category === category;
      const matchesQuery =
        !query ||
        product.name.toLowerCase().includes(query) ||
        product.sku.toLowerCase().includes(query) ||
        product.description.toLowerCase().includes(query);
      return matchesCategory && matchesQuery;
    });
  });

  protected readonly productForm = this.fb.nonNullable.group({
    sku: ['', Validators.required],
    name: ['', Validators.required],
    category: [PRODUCT_CATEGORIES[0] as string, Validators.required],
    price: [0, [Validators.required, Validators.min(0)]],
    stock: [1, [Validators.required, Validators.min(0)]],
    warrantyMonths: [12, [Validators.required, Validators.min(0)]],
    description: [''],
  });

  protected onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.searchQuery.set(target.value);
  }

  protected onCategoryChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.selectedCategory.set(target.value);
  }

  protected openCreateModal(): void {
    this.editingId.set(null);
    this.productForm.reset({
      sku: '',
      name: '',
      category: PRODUCT_CATEGORIES[0],
      price: 0,
      stock: 1,
      warrantyMonths: 12,
      description: '',
    });
    this.isModalOpen.set(true);
  }

  protected openEditModal(product: Product): void {
    this.editingId.set(product.id);
    this.productForm.reset({
      sku: product.sku,
      name: product.name,
      category: product.category,
      price: product.price,
      stock: product.stock,
      warrantyMonths: product.warrantyMonths,
      description: product.description,
    });
    this.isModalOpen.set(true);
  }

  protected closeModal(): void {
    this.isModalOpen.set(false);
  }

  protected saveProduct(): void {
    if (this.productForm.invalid) {
      this.productForm.markAllAsTouched();
      return;
    }

    const value = this.productForm.getRawValue();
    const payload = {
      sku: value.sku.trim(),
      name: value.name.trim(),
      category: value.category,
      price: Number(value.price),
      stock: Math.max(0, Math.floor(Number(value.stock))),
      warrantyMonths: Math.max(0, Math.floor(Number(value.warrantyMonths))),
      description: value.description.trim(),
    };

    const id = this.editingId();
    if (id) {
      this.store.updateProduct(id, payload);
    } else {
      this.store.addProduct(payload);
    }
    this.closeModal();
  }

  protected removeProduct(id: string): void {
    this.store.deleteProduct(id);
  }
}
