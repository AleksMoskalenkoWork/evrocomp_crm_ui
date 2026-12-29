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
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { CrmStoreService } from '../../core/crm-store.service';
import { PRODUCT_CATEGORIES, Product, ProductCategory } from '../../core/models';

@Component({
  selector: 'app-product-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogTitle,
    MatDialogContent,
    MatDialogActions,
    MatDialogClose,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .form-grid {
      align-items: start;
    }

    .sku-field-group {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 0.25rem;
    }

    .sku-input-field {
      width: 100%;
    }

    .generate-sku-btn {
      padding-inline: 0.5rem;
    }
  `,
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
            >
          </mat-form-field>

          <div class="sku-field-group">
            <mat-form-field class="sku-input-field" subscriptSizing="dynamic">
              <mat-label>Артикул (SKU)</mat-label>
              <input
                matInput
                type="text"
                formControlName="sku"
                placeholder="Наприклад: 482910"
              >
              @if (productForm.controls.sku.hasError('duplicateSku')) {
                <mat-error>Товар із таким артикулом уже існує</mat-error>
              }
            </mat-form-field>
            <button mat-button type="button" class="generate-sku-btn" (click)="generateSku()">
              <mat-icon aria-hidden="true">autorenew</mat-icon>
              Згенерувати артикул
            </button>
          </div>

          <mat-form-field>
            <mat-label>Категорія</mat-label>
            <mat-select formControlName="category">
              <mat-option value="">Не вказано</mat-option>
              @for (category of categories; track category) {
                <mat-option [value]="category">{{ category }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <mat-form-field>
            <mat-label>Вхідна ціна (грн)</mat-label>
            <input
              matInput
              type="number"
              min="0"
              step="0.01"
              formControlName="costPrice"
              placeholder="0"
            >
            @if (productForm.controls.costPrice.hasError('min')) {
              <mat-error>Вхідна ціна не може бути відʼємною</mat-error>
            }
          </mat-form-field>

          <mat-form-field>
            <mat-label>Ціна продажу (грн)</mat-label>
            <input
              matInput
              type="number"
              min="0"
              step="0.01"
              formControlName="price"
              placeholder="0"
            >
            @if (productForm.controls.price.hasError('min')) {
              <mat-error>Ціна продажу не може бути відʼємною</mat-error>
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
              placeholder="0"
            >
            @if (productForm.controls.stock.hasError('min')) {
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
              placeholder="0"
            >
            @if (productForm.controls.warrantyMonths.hasError('min')) {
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

  protected readonly productForm = this.fb.group({
    sku: this.fb.nonNullable.control(this.data?.sku ?? '', [this.duplicateSkuValidator]),
    name: this.fb.nonNullable.control(this.data?.name ?? ''),
    category: this.fb.nonNullable.control<ProductCategory | ''>(this.data?.category ?? ''),
    costPrice: this.fb.control<number | null>(this.data ? this.data.costPrice : null, [
      Validators.min(0),
    ]),
    price: this.fb.control<number | null>(this.data ? this.data.price : null, [Validators.min(0)]),
    stock: this.fb.control<number | null>(this.data ? this.data.stock : null, [Validators.min(0)]),
    warrantyMonths: this.fb.control<number | null>(this.data ? this.data.warrantyMonths : null, [
      Validators.min(0),
    ]),
    description: this.fb.nonNullable.control(this.data?.description ?? ''),
  });

  protected generateSku(): void {
    const current = this.productForm.controls.sku.value.trim();
    let generated = this.store.generateUniqueSku();
    for (let attempt = 0; attempt < 10 && generated === current; attempt++) {
      generated = this.store.generateUniqueSku();
    }
    this.productForm.controls.sku.setValue(generated);
    this.productForm.controls.sku.markAsDirty();
    this.productForm.controls.sku.markAsTouched();
  }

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
      costPrice: Math.max(0, Number(value.costPrice) || 0),
      price: Math.max(0, Number(value.price) || 0),
      stock: Math.max(0, Math.floor(Number(value.stock) || 0)),
      warrantyMonths: Math.max(0, Math.floor(Number(value.warrantyMonths) || 0)),
      description: value.description.trim(),
    });
  }
}
