import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { CrmStoreService } from '../../core/crm-store.service';
import { extractErrorMessage } from '../../core/error-utils';
import {
  PRODUCT_CATEGORIES,
  Product,
  ProductMarkup,
  calculateProductMarkup,
} from '../../core/models';
import { NotificationService } from '../../core/notification.service';
import { ConfirmDialogComponent, ConfirmDialogData } from '../../shared/confirm-dialog.component';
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
    MatProgressBarModule,
    MatSelectModule,
    MatTableModule,
    MatTooltipModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .cell-nowrap {
      white-space: nowrap;
    }

    .markup-positive {
      color: #15803d;
    }

    .markup-negative {
      color: #b91c1c;
    }
  `,
  template: `
    <section>
      <div class="page-header">
        <div>
          <h1 class="page-title">Каталог товарів</h1>
          <p class="page-subtitle">Управління номенклатурою, цінами, залишками та гарантією</p>
        </div>
        @if (canCreate()) {
          <button mat-flat-button type="button" (click)="openCreateModal()">
            <mat-icon aria-hidden="true">add</mat-icon>
            Додати товар
          </button>
        }
      </div>

      @if (loading()) {
        <mat-progress-bar
          mode="indeterminate"
          class="page-progress-bar"
          aria-label="Завантаження каталогу товарів"
        />
      }

      @if (error(); as err) {
        <div class="page-error-banner" role="alert">
          <span>{{ err }}</span>
          <button mat-stroked-button type="button" (click)="refreshData()">
            Спробувати ще раз
          </button>
        </div>
      }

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
            />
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
            <mat-select [value]="selectedCategory()" (valueChange)="selectedCategory.set($event)">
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
                @if (product.sku) {
                  <code>{{ product.sku }}</code>
                } @else {
                  <span class="cell-muted">—</span>
                }
              </td>
            </ng-container>

            <ng-container matColumnDef="name">
              <th mat-header-cell *matHeaderCellDef>Назва</th>
              <td mat-cell *matCellDef="let product">
                <div class="cell-primary">{{ product.name || 'Без назви' }}</div>
                @if (product.description) {
                  <div class="cell-muted">{{ product.description }}</div>
                }
              </td>
            </ng-container>

            <ng-container matColumnDef="category">
              <th mat-header-cell *matHeaderCellDef>Категорія</th>
              <td mat-cell *matCellDef="let product">
                @if (product.category) {
                  <mat-chip-set aria-label="Категорія товару">
                    <mat-chip highlighted class="chip-info">{{ product.category }}</mat-chip>
                  </mat-chip-set>
                } @else {
                  <span class="cell-muted">—</span>
                }
              </td>
            </ng-container>

            <ng-container matColumnDef="stock">
              <th mat-header-cell *matHeaderCellDef class="text-right">Доступно</th>
              <td mat-cell *matCellDef="let product" class="text-right">
                <mat-chip-set aria-label="Доступно на складі">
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

            <ng-container matColumnDef="costPrice">
              <th mat-header-cell *matHeaderCellDef class="text-right">Собівартість</th>
              <td mat-cell *matCellDef="let product" class="text-right cell-nowrap">
                {{ product.costPrice | number: '1.0-2' }} грн
              </td>
            </ng-container>

            <ng-container matColumnDef="price">
              <th mat-header-cell *matHeaderCellDef class="text-right">Ціна продажу</th>
              <td mat-cell *matCellDef="let product" class="text-right cell-primary cell-nowrap">
                {{ product.price | number: '1.0-2' }} грн
              </td>
            </ng-container>

            <ng-container matColumnDef="markup">
              <th mat-header-cell *matHeaderCellDef class="text-right">Націнка</th>
              <td mat-cell *matCellDef="let product" class="text-right cell-nowrap">
                @let markup = getMarkup(product);
                <div
                  class="cell-primary"
                  [class.markup-positive]="markup.amount > 0"
                  [class.markup-negative]="markup.amount < 0"
                >
                  {{ markup.amount > 0 ? '+' : '' }}{{ markup.amount | number: '1.0-2' }} грн
                </div>
                @if (markup.percent !== null) {
                  <div class="cell-muted">
                    {{ markup.percent > 0 ? '+' : '' }}{{ markup.percent | number: '1.0-1' }}%
                  </div>
                }
              </td>
            </ng-container>

            <ng-container matColumnDef="warranty">
              <th mat-header-cell *matHeaderCellDef>Гарантія</th>
              <td mat-cell *matCellDef="let product" class="cell-nowrap">
                {{ product.warrantyMonths }} міс.
              </td>
            </ng-container>

            <ng-container matColumnDef="actions">
              <th mat-header-cell *matHeaderCellDef class="text-right">Дії</th>
              <td mat-cell *matCellDef="let product" class="actions-cell">
                @if (canEdit()) {
                  <button
                    mat-icon-button
                    type="button"
                    matTooltip="Редагувати"
                    [attr.aria-label]="'Редагувати ' + productLabel(product)"
                    (click)="openEditModal(product)"
                  >
                    <mat-icon aria-hidden="true">edit</mat-icon>
                  </button>
                }
                @if (canDelete()) {
                  <button
                    mat-icon-button
                    type="button"
                    matTooltip="Видалити"
                    [attr.aria-label]="'Видалити ' + productLabel(product)"
                    (click)="removeProduct(product)"
                  >
                    <mat-icon aria-hidden="true">delete</mat-icon>
                  </button>
                }
              </td>
            </ng-container>

            <tr mat-header-row *matHeaderRowDef="displayedColumns()"></tr>
            <tr mat-row *matRowDef="let row; columns: displayedColumns()"></tr>

            <tr *matNoDataRow>
              <td class="empty-state" [attr.colspan]="displayedColumns().length">
                <div class="empty-state-content">
                  <mat-icon class="empty-state-icon" aria-hidden="true">inventory_2</mat-icon>
                  @if (loading()) {
                    <span>Завантаження каталогу...</span>
                  } @else if (hasActiveFilters()) {
                    <span>Товарів за вашим запитом не знайдено.</span>
                    <button mat-stroked-button type="button" (click)="resetFilters()">
                      Скинути фільтри
                    </button>
                  } @else {
                    <span>У каталозі ще немає товарів.</span>
                    @if (canCreate()) {
                      <button mat-flat-button type="button" (click)="openCreateModal()">
                        <mat-icon aria-hidden="true">add</mat-icon>
                        Додати товар
                      </button>
                    }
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
  private readonly auth = inject(AuthService);
  private readonly store = inject(CrmStoreService);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);

  protected readonly categories = PRODUCT_CATEGORIES;
  protected readonly loading = this.store.loading;
  protected readonly error = this.store.error;

  protected readonly canCreate = computed(() => this.auth.hasPermission('catalog.create'));
  protected readonly canEdit = computed(() => this.auth.hasPermission('catalog.edit'));
  protected readonly canDelete = computed(() => this.auth.hasPermission('catalog.delete'));
  protected readonly canViewCost = computed(() => this.auth.hasPermission('catalog.view_cost'));

  protected readonly displayedColumns = computed<readonly string[]>(() => {
    const cols = ['sku', 'name', 'category', 'stock'];
    if (this.canViewCost()) {
      cols.push('costPrice');
    }
    cols.push('price');
    if (this.canViewCost()) {
      cols.push('markup');
    }
    cols.push('warranty');
    if (this.canEdit() || this.canDelete()) {
      cols.push('actions');
    }
    return cols;
  });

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

  protected getMarkup(product: Product): ProductMarkup {
    return calculateProductMarkup(product.costPrice, product.price);
  }

  protected productLabel(product: Pick<Product, 'name' | 'sku'>): string {
    return product.name || product.sku || 'Без назви';
  }

  protected refreshData(): void {
    void this.store.loadAll();
  }

  protected resetFilters(): void {
    this.searchQuery.set('');
    this.selectedCategory.set('');
  }

  protected async openCreateModal(): Promise<void> {
    const ref = this.dialog.open<ProductDialogComponent, Product | null, Omit<Product, 'id'>>(
      ProductDialogComponent,
      {
        data: null,
        width: '640px',
        maxWidth: '95vw',
      },
    );
    const result = await firstValueFrom(ref.afterClosed());
    if (!result) {
      return;
    }
    try {
      const created = await this.store.addProduct(result);
      this.notifications.notify(`Товар «${this.productLabel(created)}» додано до каталогу`);
    } catch (err: unknown) {
      this.notifications.notify(extractErrorMessage(err, 'Не вдалося додати товар'));
    }
  }

  protected async openEditModal(product: Product): Promise<void> {
    const ref = this.dialog.open<ProductDialogComponent, Product | null, Omit<Product, 'id'>>(
      ProductDialogComponent,
      {
        data: product,
        width: '640px',
        maxWidth: '95vw',
      },
    );
    const result = await firstValueFrom(ref.afterClosed());
    if (!result) {
      return;
    }
    try {
      await this.store.updateProduct(product.id, result);
      this.notifications.notify(`Товар «${this.productLabel(result)}» оновлено`);
    } catch (err: unknown) {
      this.notifications.notify(extractErrorMessage(err, 'Не вдалося оновити товар'));
    }
  }

  protected async removeProduct(product: Product): Promise<void> {
    const label = this.productLabel(product);
    const stockNote = product.stock > 0 ? ` На складі обліковується ${product.stock} шт.` : '';
    const ref = this.dialog.open<ConfirmDialogComponent, ConfirmDialogData, boolean>(
      ConfirmDialogComponent,
      {
        data: {
          title: 'Видалити товар?',
          message: `Ви дійсно хочете видалити «${label}» з каталогу?${stockNote}`,
          confirmLabel: 'Видалити',
          destructive: true,
        },
        width: '440px',
        maxWidth: '95vw',
      },
    );
    const confirmed = await firstValueFrom(ref.afterClosed());
    if (!confirmed) {
      return;
    }
    try {
      await this.store.deleteProduct(product.id);
      this.notifications.notify(`Товар «${label}» видалено`);
    } catch (err: unknown) {
      this.notifications.notify(extractErrorMessage(err, 'Не вдалося видалити товар'));
    }
  }
}
