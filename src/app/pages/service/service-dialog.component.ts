import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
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
import { extractErrorMessage } from '../../core/error-utils';
import {
  ACTIVE_SERVICE_STATUSES,
  ActiveServiceStatus,
  DEVICE_TYPES,
  DeviceType,
  ServiceOrder,
} from '../../core/models';
import { NotificationService } from '../../core/notification.service';
import { nonBlankValidator } from '../../core/validators';

export interface ServiceDialogResult {
  readonly action: 'created' | 'updated';
  readonly order: ServiceOrder;
}

@Component({
  selector: 'app-service-dialog',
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
    <h2 mat-dialog-title>
      {{ data ? 'Редагувати сервісну заявку' : 'Прийом пристрою в сервіс' }}
    </h2>

    <form [formGroup]="serviceForm" (ngSubmit)="save()">
      <mat-dialog-content>
        <div class="form-grid">
          <mat-form-field>
            <mat-label>ПІБ клієнта</mat-label>
            <input
              matInput
              type="text"
              formControlName="customerName"
              placeholder="Марія Іваненко"
              required
            />
            @if (serviceForm.controls.customerName.hasError('required')) {
              <mat-error>Вкажіть ПІБ клієнта</mat-error>
            }
          </mat-form-field>

          <mat-form-field>
            <mat-label>Телефон</mat-label>
            <input
              matInput
              type="tel"
              formControlName="customerPhone"
              placeholder="+380 93 000 00 00"
              required
            />
            @if (serviceForm.controls.customerPhone.hasError('required')) {
              <mat-error>Вкажіть номер телефону</mat-error>
            }
          </mat-form-field>

          <mat-form-field>
            <mat-label>Тип пристрою</mat-label>
            <mat-select formControlName="deviceType" required>
              @for (type of deviceTypes; track type) {
                <mat-option [value]="type">{{ type }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <mat-form-field>
            <mat-label>Модель пристрою</mat-label>
            <input
              matInput
              type="text"
              formControlName="deviceModel"
              placeholder="Dell Latitude 5420"
              required
            />
            @if (serviceForm.controls.deviceModel.hasError('required')) {
              <mat-error>Вкажіть модель пристрою</mat-error>
            }
          </mat-form-field>

          <mat-form-field>
            <mat-label>Серійний номер (S/N)</mat-label>
            <input matInput type="text" formControlName="serialNumber" placeholder="CN-012345" />
          </mat-form-field>

          <mat-form-field>
            <mat-label>Майстер</mat-label>
            <input matInput type="text" formControlName="technician" placeholder="Бондар Сергій" />
          </mat-form-field>

          <mat-form-field class="form-field-full">
            <mat-label>Опис несправності</mat-label>
            <textarea
              matInput
              rows="2"
              formControlName="issueDescription"
              placeholder="Що саме не працює зі слів клієнта..."
              required
            ></textarea>
            @if (serviceForm.controls.issueDescription.hasError('required')) {
              <mat-error>Опишіть несправність</mat-error>
            }
          </mat-form-field>

          <mat-form-field class="form-field-full">
            <mat-label>Результат діагностики</mat-label>
            <textarea
              matInput
              rows="2"
              formControlName="diagnostics"
              placeholder="Виявлені причини несправності..."
            ></textarea>
          </mat-form-field>

          <mat-form-field class="form-field-full">
            <mat-label>Виконані роботи / запчастини</mat-label>
            <textarea
              matInput
              rows="2"
              formControlName="workDone"
              placeholder="Чистка, заміна деталей, тестування..."
            ></textarea>
          </mat-form-field>

          <mat-form-field>
            <mat-label>Вартість робіт (грн)</mat-label>
            <input matInput type="number" min="0" step="1" formControlName="estimatedCost" />
            @if (serviceForm.controls.estimatedCost.hasError('min')) {
              <mat-error>Вартість не може бути відʼємною</mat-error>
            }
          </mat-form-field>

          <mat-form-field>
            <mat-label>Статус</mat-label>
            <mat-select formControlName="status" required>
              @for (st of statuses; track st) {
                <mat-option [value]="st">{{ st }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        </div>
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>Скасувати</button>
        <button mat-flat-button type="submit" [disabled]="serviceForm.invalid || saving()">
          {{ saving() ? 'Збереження...' : data ? 'Зберегти зміни' : 'Створити заявку' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class ServiceDialogComponent {
  private readonly store = inject(CrmStoreService);
  private readonly notifications = inject(NotificationService);
  private readonly fb = inject(FormBuilder);
  private readonly dialogRef = inject(
    MatDialogRef<ServiceDialogComponent, ServiceDialogResult | null>,
  );
  protected readonly data = inject<ServiceOrder | null>(MAT_DIALOG_DATA);

  protected readonly saving = signal(false);

  protected readonly statuses = ACTIVE_SERVICE_STATUSES;
  protected readonly deviceTypes = DEVICE_TYPES;

  protected readonly serviceForm = this.fb.nonNullable.group({
    customerName: [this.data?.customerName ?? '', nonBlankValidator],
    customerPhone: [this.data?.customerPhone ?? '', nonBlankValidator],
    deviceType: this.fb.nonNullable.control<DeviceType>(
      this.data?.deviceType ?? DEVICE_TYPES[0],
      Validators.required,
    ),
    deviceModel: [this.data?.deviceModel ?? '', nonBlankValidator],
    serialNumber: [this.data?.serialNumber ?? ''],
    issueDescription: [this.data?.issueDescription ?? '', nonBlankValidator],
    diagnostics: [this.data?.diagnostics ?? ''],
    workDone: [this.data?.workDone ?? ''],
    estimatedCost: [this.data?.estimatedCost ?? 0, [Validators.min(0)]],
    status: this.fb.nonNullable.control<ActiveServiceStatus>(
      this.data && this.data.status !== 'Архів' ? this.data.status : 'Прийнято',
      Validators.required,
    ),
    technician: [this.data?.technician ?? ''],
  });

  protected async save(): Promise<void> {
    if (this.serviceForm.invalid || this.saving()) {
      this.serviceForm.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    try {
      const value = this.serviceForm.getRawValue();
      const payload = {
        customerName: value.customerName.trim(),
        customerPhone: value.customerPhone.trim(),
        deviceType: value.deviceType,
        deviceModel: value.deviceModel.trim(),
        serialNumber: value.serialNumber.trim(),
        issueDescription: value.issueDescription.trim(),
        diagnostics: value.diagnostics.trim(),
        workDone: value.workDone.trim(),
        estimatedCost: Math.max(0, Number(value.estimatedCost) || 0),
        status: value.status,
        technician: value.technician.trim(),
      };

      if (this.data) {
        const updated = await this.store.updateService(this.data.id, payload);
        this.dialogRef.close({ action: 'updated', order: updated });
      } else {
        const created = await this.store.addService(payload);
        this.dialogRef.close({ action: 'created', order: created });
      }
    } catch (err: unknown) {
      this.notifications.notify(extractErrorMessage(err, 'Не вдалося зберегти сервісну заявку'));
    } finally {
      this.saving.set(false);
    }
  }
}
