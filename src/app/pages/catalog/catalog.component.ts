import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { CrmStoreService } from '../../core/crm-store.service';
import { PRODUCT_CATEGORIES, Product } from '../../core/models';
import { NotificationService } from '../../core/notification.service';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '../../shared/confirm-dialog.component';
import { ProductDialogComponent } from './product-dialog.component';

@Component({
  selector: 'app-catalog',
  imports: [
    DecimalPipe,
    MatButtonModule,
    MatCardModule,
    MatChipsModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatTableModule,
    MatTooltipModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <div class="page-header">
        <div>
          <h1 class="page-title">Каталог товарів</h1>
          <p class="page-subtitle">Управління номенклатурою, цінами, залишками та гарантією</p>
        </div>
        <button mat-flat-button type="button" (click)="openCreateModal()">
          <mat-icon aria-hidden="true">add</mat-icon>
          Додати товар
        </button>
      </div>

      <div class="stats-grid">
        <mat-card appearance="outlined">
          <mat-card-content>
            <div class="stat-label">Усього позицій</div>
            <div class="stat-value primary">{{ totalItems() }}</div>
          </mat-card-content>
        </mat-card>

        <mat-card appearance="outlined">
          <mat-card-content>
            <div class="stat-label">Одиниць на складі</div>
            <div class="stat-value">{{ totalStock() }}</div>
          </mat-card-content>
        </mat-card>

        <mat-card appearance="outlined">
          <mat-card-content>
            <div class="stat-label">Низький залишок (&le; 3 шт.)</div>
            <div class="stat-value warning">{{ lowStockCount() }}</div>
          </mat-card-content>
        </mat-card>
      </div>

      <mat-card appearance="outlined">
        <div class="toolbar">
          <mat-form-field class="toolbar-search" subscriptSizing="dynamic">
            <mat-label>Пошук товарів</mat-label>
            <mat-icon matPrefix aria-hidden="true">search</mat-icon>
            <input
              #searchInput
              matInput
              type="search"
              placeholder="Назва, артикул або опис..."
              [value]="searchQuery()"
              (input)="searchQuery.set(searchInput.value)"
            >
            @if (searchQuery()) {
              <button
                mat-icon-button
                matSuffix
                type="button"
                aria-label="Очистити пошук"
                (click)="searchQuery.set('')"
              >
                <mat-icon aria-hidden="true">close</mat-icon>
              </button>
            }
          </mat-form-field>

          <mat-form-field class="toolbar-filter" subscriptSizing="dynamic">
            <mat-label>Категорія</mat-label>
            <mat-select
              [value]="selectedCategory()"
              (valueChange)="selectedCategory.set($event)"
            >
              <mat-option value="">Усі категорії</mat-option>
              @for (category of categories; track category) {
                <mat-option [value]="category">{{ category }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <div class="toolbar-meta">
            <span>Показано {{ filteredProducts().length }} з {{ totalItems() }}</span>
            @if (hasActiveFilters()) {
              <button mat-button type="button" (click)="resetFilters()">Скинути фільтри</button>
            }
          </div>
        </div>

        <div class="table-wrap">
          <table mat-table [dataSource]="filteredProducts()" class="full-width-table">
            <ng-container matColumnDef="sku">
              <th mat-header-cell *matHeaderCellDef>Артикул</th>
              <td mat-cell *matCellDef="let product">
                <code>{{ product.sku }}</code>
              </td>
            </ng-container>

            <ng-container matColumnDef="name">
              <th mat-header-cell *matHeaderCellDef>Назва</th>
              <td mat-cell *matCellDef="let product">
                <div class="cell-primary">{{ product.name }}</div>
                @if (product.description) {
                  <div class="cell-muted">{{ product.description }}</div>
                }
              </td>
            </ng-container>

            <ng-container matColumnDef="category">
              <th mat-header-cell *matHeaderCellDef>Категорія</th>
              <td mat-cell *matCellDef="let product">
                <mat-chip-set aria-label="Категорія товару">
                  <mat-chip highlighted class="chip-info">{{ product.category }}</mat-chip>
                </mat-chip-set>
              </td>
            </ng-container>

            <ng-container matColumnDef="price">
              <th mat-header-cell *matHeaderCellDef class="text-right">Ціна</th>
              <td mat-cell *matCellDef="let product" class="text-right cell-primary">
                {{ product.price | number: '1.0-0' }} грн
              </td>
            </ng-container>

            <ng-container matColumnDef="stock">
              <th mat-header-cell *matHeaderCellDef class="text-right">Залишок</th>
              <td mat-cell *matCellDef="let product" class="text-right">
                <mat-chip-set aria-label="Залишок на складі">
                  <mat-chip
                    highlighted
                    [class.chip-danger]="product.stock === 0"
                    [class.chip-warning]="product.stock > 0 && product.stock <= 3"
                    [class.chip-success]="product.stock > 3"
                  >
                    {{ product.stock }} шт.
                  </mat-chip>
                </mat-chip-set>
              </td>
            </ng-container>

            <ng-container matColumnDef="warranty">
              <th mat-header-cell *matHeaderCellDef>Гарантія</th>
              <td mat-cell *matCellDef="let product">{{ product.warrantyMonths }} міс.</td>
            </ng-container>

            <ng-container matColumnDef="actions">
              <th mat-header-cell *matHeaderCellDef class="text-right">Дії</th>
              <td mat-cell *matCellDef="let product" class="actions-cell">
                <button
                  mat-icon-button
                  type="button"
                  matTooltip="Редагувати"
                  [attr.aria-label]="'Редагувати ' + product.name"
                  (click)="openEditModal(product)"
                >
                  <mat-icon aria-hidden="true">edit</mat-icon>
                </button>
                <button
                  mat-icon-button
                  type="button"
                  matTooltip="Видалити"
                  [attr.aria-label]="'Видалити ' + product.name"
                  (click)="removeProduct(product)"
                >
                  <mat-icon aria-hidden="true">delete</mat-icon>
                </button>
              </td>
            </ng-container>

            <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
            <tr mat-row *matRowDef="let row; columns: displayedColumns"></tr>

            <tr *matNoDataRow>
              <td class="empty-state" [attr.colspan]="displayedColumns.length">
                <div class="empty-state-content">
                  <mat-icon class="empty-state-icon" aria-hidden="true">inventory_2</mat-icon>
                  @if (hasActiveFilters()) {
                    <span>Товарів за вашим запитом не знайдено.</span>
                    <button mat-stroked-button type="button" (click)="resetFilters()">
                      Скинути фільтри
                    </button>
                  } @else {
                    <span>У каталозі ще немає товарів.</span>
                    <button mat-flat-button type="button" (click)="openCreateModal()">
                      <mat-icon aria-hidden="true">add</mat-icon>
                      Додати товар
                    </button>
                  }
                </div>
              </td>
            </tr>
          </table>
        </div>
      </mat-card>
    </section>
  `,
})
export class CatalogComponent {
  private readonly store = inject(CrmStoreService);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);

  protected readonly categories = PRODUCT_CATEGORIES;
  protected readonly displayedColumns: readonly string[] = [
    'sku',
    'name',
    'category',
    'price',
    'stock',
    'warranty',
    'actions',
  ];

  protected readonly searchQuery = signal('');
  protected readonly selectedCategory = signal('');
  protected readonly hasActiveFilters = computed(
    () => this.searchQuery().trim().length > 0 || this.selectedCategory().length > 0,
  );

  protected readonly totalItems = computed(() => this.store.products().length);
  protected readonly totalStock = computed(() =>
    this.store.products().reduce((sum, p) => sum + p.stock, 0),
  );
  protected readonly lowStockCount = computed(
    () => this.store.products().filter((p) => p.stock <= 3).length,
  );

  protected readonly filteredProducts = computed<readonly Product[]>(() => {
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

  protected resetFilters(): void {
    this.searchQuery.set('');
    this.selectedCategory.set('');
  }

  protected openCreateModal(): void {
    const ref = this.dialog.open<ProductDialogComponent, Product | null, Omit<Product, 'id'>>(
      ProductDialogComponent,
      {
        data: null,
        width: '640px',
        maxWidth: '95vw',
      },
    );
    ref.afterClosed().subscribe((result) => {
      if (result) {
        const created = this.store.addProduct(result);
        this.notifications.notify(`Товар «${created.name}» додано до каталогу`);
      }
    });
  }

  protected openEditModal(product: Product): void {
    const ref = this.dialog.open<ProductDialogComponent, Product | null, Omit<Product, 'id'>>(
      ProductDialogComponent,
      {
        data: product,
        width: '640px',
        maxWidth: '95vw',
      },
    );
    ref.afterClosed().subscribe((result) => {
      if (result) {
        this.store.updateProduct(product.id, result);
        this.notifications.notify(`Товар «${result.name}» оновлено`);
      }
    });
  }

  protected removeProduct(product: Product): void {
    const stockNote =
      product.stock > 0 ? ` На складі обліковується ${product.stock} шт.` : '';
    const ref = this.dialog.open<ConfirmDialogComponent, ConfirmDialogData, boolean>(
      ConfirmDialogComponent,
      {
        data: {
          title: 'Видалити товар?',
          message: `Ви дійсно хочете видалити «${product.name}» з каталогу?${stockNote}`,
          confirmLabel: 'Видалити',
          destructive: true,
        },
        width: '440px',
        maxWidth: '95vw',
      },
    );
    ref.afterClosed().subscribe((confirmed) => {
      if (confirmed) {
        this.store.deleteProduct(product.id);
        this.notifications.notify(`Товар «${product.name}» видалено`);
      }
    });
  }
}
