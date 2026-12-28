import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogClose,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { CrmStoreService } from '../../core/crm-store.service';
import { PRODUCT_CATEGORIES, Product, ProductCategory } from '../../core/models';
import { nonBlankValidator } from '../../core/validators';

@Component({
  selector: 'app-product-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogTitle,
    MatDialogContent,
    MatDialogActions,
    MatDialogClose,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ data ? 'Редагувати товар' : 'Новий товар' }}</h2>

    <form [formGroup]="productForm" (ngSubmit)="save()">
      <mat-dialog-content>
        <div class="form-grid">
          <mat-form-field class="form-field-full">
            <mat-label>Назва товару</mat-label>
            <input
              matInput
              type="text"
              formControlName="name"
              placeholder="Наприклад: SSD Kingston NV2 1TB"
              required
            >
            @if (productForm.controls.name.hasError('required')) {
              <mat-error>Вкажіть назву товару</mat-error>
            }
          </mat-form-field>

          <mat-form-field>
            <mat-label>Артикул (SKU)</mat-label>
            <input
              matInput
              type="text"
              formControlName="sku"
              placeholder="SSD-KIN-1TB"
              required
            >
            @if (productForm.controls.sku.hasError('required')) {
              <mat-error>Вкажіть артикул</mat-error>
            } @else if (productForm.controls.sku.hasError('duplicateSku')) {
              <mat-error>Товар із таким артикулом уже існує</mat-error>
            }
          </mat-form-field>

          <mat-form-field>
            <mat-label>Категорія</mat-label>
            <mat-select formControlName="category" required>
              @for (category of categories; track category) {
                <mat-option [value]="category">{{ category }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <mat-form-field>
            <mat-label>Ціна (грн)</mat-label>
            <input
              matInput
              type="number"
              min="0"
              step="1"
              formControlName="price"
              required
            >
            @if (productForm.controls.price.hasError('required')) {
              <mat-error>Вкажіть ціну</mat-error>
            } @else if (productForm.controls.price.hasError('min')) {
              <mat-error>Ціна не може бути відʼємною</mat-error>
            }
          </mat-form-field>

          <mat-form-field>
            <mat-label>Кількість на складі</mat-label>
            <input
              matInput
              type="number"
              min="0"
              step="1"
              formControlName="stock"
              required
            >
            @if (productForm.controls.stock.hasError('required')) {
              <mat-error>Вкажіть кількість на складі</mat-error>
            } @else if (productForm.controls.stock.hasError('min')) {
              <mat-error>Кількість не може бути відʼємною</mat-error>
            }
          </mat-form-field>

          <mat-form-field>
            <mat-label>Гарантія (міс.)</mat-label>
            <input
              matInput
              type="number"
              min="0"
              step="1"
              formControlName="warrantyMonths"
              required
            >
            @if (productForm.controls.warrantyMonths.hasError('required')) {
              <mat-error>Вкажіть термін гарантії</mat-error>
            } @else if (productForm.controls.warrantyMonths.hasError('min')) {
              <mat-error>Гарантія не може бути відʼємною</mat-error>
            }
          </mat-form-field>

          <mat-form-field class="form-field-full">
            <mat-label>Короткий опис / характеристики</mat-label>
            <textarea
              matInput
              rows="3"
              formControlName="description"
              placeholder="Основні технічні параметри..."
            ></textarea>
          </mat-form-field>
        </div>
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>Скасувати</button>
        <button mat-flat-button type="submit" [disabled]="productForm.invalid">
          {{ data ? 'Зберегти зміни' : 'Додати в каталог' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class ProductDialogComponent {
  private readonly store = inject(CrmStoreService);
  private readonly fb = inject(FormBuilder);
  private readonly dialogRef = inject(MatDialogRef<ProductDialogComponent, Omit<Product, 'id'>>);
  protected readonly data = inject<Product | null>(MAT_DIALOG_DATA);

  protected readonly categories = PRODUCT_CATEGORIES;

  private readonly duplicateSkuValidator: ValidatorFn = (
    control: AbstractControl,
  ): ValidationErrors | null => {
    const value: unknown = control.value;
    if (typeof value !== 'string' || !value.trim()) {
      return null;
    }
    return this.store.isSkuDuplicate(value, this.data?.id) ? { duplicateSku: true } : null;
  };

  protected readonly productForm = this.fb.nonNullable.group({
    sku: [this.data?.sku ?? '', [nonBlankValidator, this.duplicateSkuValidator]],
    name: [this.data?.name ?? '', nonBlankValidator],
    category: this.fb.nonNullable.control<ProductCategory>(
      this.data?.category ?? PRODUCT_CATEGORIES[0],
      Validators.required,
    ),
    price: [this.data?.price ?? 0, [Validators.required, Validators.min(0)]],
    stock: [this.data?.stock ?? 1, [Validators.required, Validators.min(0)]],
    warrantyMonths: [this.data?.warrantyMonths ?? 12, [Validators.required, Validators.min(0)]],
    description: [this.data?.description ?? ''],
  });

  protected save(): void {
    if (this.productForm.invalid) {
      this.productForm.markAllAsTouched();
      return;
    }

    const value = this.productForm.getRawValue();
    this.dialogRef.close({
      sku: value.sku.trim(),
      name: value.name.trim(),
      category: value.category,
      price: Math.max(0, Number(value.price) || 0),
      stock: Math.max(0, Math.floor(Number(value.stock) || 0)),
      warrantyMonths: Math.max(0, Math.floor(Number(value.warrantyMonths) || 0)),
      description: value.description.trim(),
    });
  }
}
