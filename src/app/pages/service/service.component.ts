import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CrmStoreService } from '../../core/crm-store.service';
import {
  ACTIVE_SERVICE_STATUSES,
  DEVICE_TYPES,
  ServiceOrder,
  ServiceStatus,
} from '../../core/models';
import { PrintA5ModalComponent } from '../../shared/print-a5-modal.component';

@Component({
  selector: 'app-service',
  imports: [ReactiveFormsModule, DatePipe, DecimalPipe, PrintA5ModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="no-print">
      <div class="page-header">
        <div>
          <h1 class="page-title">Сервіс</h1>
          <p class="page-subtitle">Облік ремонтів, діагностики, статусів та друк квитанцій A5</p>
        </div>
        <button type="button" class="btn btn-primary" (click)="openCreateModal()">
          + Прийняти в ремонт
        </button>
      </div>

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-label">Активні заявки</div>
          <div class="stat-value primary">{{ activeServices().length }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Готово до видачі</div>
          <div class="stat-value success">{{ readyCount() }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Запланована вартість</div>
          <div class="stat-value">{{ totalCost() | number: '1.0-0' }} грн</div>
        </div>
      </div>

      <div class="crm-card">
        <div class="toolbar">
          <input
            type="search"
            class="form-control toolbar-search"
            placeholder="Пошук за №, клієнтом, моделлю або серійним номером..."
            aria-label="Пошук сервісних заявок"
            [value]="searchQuery()"
            (input)="onSearchInput($event)"
          >
          <select
            class="form-control"
            style="width: auto; min-width: 180px"
            aria-label="Фільтр за статусом"
            [value]="selectedStatus()"
            (change)="onStatusFilterChange($event)"
          >
            <option value="">Усі статуси</option>
            @for (st of statuses; track st) {
              <option [value]="st">{{ st }}</option>
            }
          </select>
        </div>

        @if (filteredServices().length === 0) {
          <div class="empty-state">
            Активних сервісних заявок не знайдено.
          </div>
        } @else {
          <div class="table-wrap">
            <table class="crm-table">
              <thead>
                <tr>
                  <th>№ / Дата</th>
                  <th>Клієнт</th>
                  <th>Пристрій</th>
                  <th>Несправність</th>
                  <th class="text-right">Вартість</th>
                  <th>Статус</th>
                  <th class="text-right">Дії</th>
                </tr>
              </thead>
              <tbody>
                @for (srv of filteredServices(); track srv.id) {
                  <tr>
                    <td>
                      <div class="cell-primary">{{ srv.number }}</div>
                      <div class="cell-muted">{{ srv.createdAt | date: 'dd.MM.yyyy HH:mm' }}</div>
                    </td>
                    <td>
                      <div class="cell-primary">{{ srv.customerName }}</div>
                      <div class="cell-muted">{{ srv.customerPhone }}</div>
                    </td>
                    <td>
                      <div class="cell-primary">{{ srv.deviceType }} — {{ srv.deviceModel }}</div>
                      <div class="cell-muted">S/N: {{ srv.serialNumber || '—' }}</div>
                    </td>
                    <td>
                      <div>{{ srv.issueDescription }}</div>
                      @if (srv.technician) {
                        <div class="cell-muted">Майстер: {{ srv.technician }}</div>
                      }
                    </td>
                    <td class="text-right cell-primary">
                      {{ srv.estimatedCost | number: '1.0-0' }} грн
                    </td>
                    <td>
                      <select
                        class="status-select"
                        [attr.aria-label]="'Статус заявки ' + srv.number"
                        [value]="srv.status"
                        (change)="changeStatus(srv.id, $event)"
                      >
                        @for (st of statuses; track st) {
                          <option [value]="st">{{ st }}</option>
                        }
                      </select>
                    </td>
                    <td class="text-right">
                      <div class="btn-group">
                        <button
                          type="button"
                          class="btn btn-primary btn-sm"
                          (click)="openPrint(srv)"
                        >
                          Друк A5
                        </button>
                        <button
                          type="button"
                          class="btn btn-secondary btn-sm"
                          (click)="openEditModal(srv)"
                        >
                          Змінити
                        </button>
                        <button
                          type="button"
                          class="btn btn-secondary btn-sm"
                          (click)="archiveOrder(srv.id)"
                        >
                          В архів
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
        class="modal-backdrop no-print"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="editingId() ? 'Редагувати заявку' : 'Нова сервісна заявка'"
        (click)="closeModal()"
      >
        <form
          class="modal-panel modal-lg"
          [formGroup]="serviceForm"
          (ngSubmit)="saveService()"
          (click)="$event.stopPropagation()"
        >
          <div class="modal-header">
            <h2 class="modal-title">
              {{ editingId() ? 'Редагувати сервісну заявку' : 'Прийом пристрою в сервіс' }}
            </h2>
            <button type="button" class="btn btn-secondary btn-sm" (click)="closeModal()">
              Закрити
            </button>
          </div>

          <div class="modal-body">
            <div class="form-grid">
              <div class="form-field">
                <label for="srv-customer">ПІБ клієнта *</label>
                <input
                  id="srv-customer"
                  type="text"
                  class="form-control"
                  formControlName="customerName"
                  placeholder="Марія Іваненко"
                >
              </div>
              <div class="form-field">
                <label for="srv-phone">Телефон *</label>
                <input
                  id="srv-phone"
                  type="tel"
                  class="form-control"
                  formControlName="customerPhone"
                  placeholder="+380 93 000 00 00"
                >
              </div>
              <div class="form-field">
                <label for="srv-type">Тип пристрою *</label>
                <select id="srv-type" class="form-control" formControlName="deviceType">
                  @for (type of deviceTypes; track type) {
                    <option [value]="type">{{ type }}</option>
                  }
                </select>
              </div>
              <div class="form-field">
                <label for="srv-model">Модель пристрою *</label>
                <input
                  id="srv-model"
                  type="text"
                  class="form-control"
                  formControlName="deviceModel"
                  placeholder="Dell Latitude 5420"
                >
              </div>
              <div class="form-field">
                <label for="srv-sn">Серійний номер (S/N)</label>
                <input
                  id="srv-sn"
                  type="text"
                  class="form-control"
                  formControlName="serialNumber"
                  placeholder="CN-012345"
                >
              </div>
              <div class="form-field">
                <label for="srv-tech">Майстер</label>
                <input
                  id="srv-tech"
                  type="text"
                  class="form-control"
                  formControlName="technician"
                  placeholder="Бондар Сергій"
                >
              </div>
              <div class="form-field full">
                <label for="srv-issue">Опис несправності *</label>
                <textarea
                  id="srv-issue"
                  rows="2"
                  class="form-control"
                  formControlName="issueDescription"
                  placeholder="Що саме не працює зі слів клієнта..."
                ></textarea>
              </div>
              <div class="form-field full">
                <label for="srv-diag">Результат діагностики</label>
                <textarea
                  id="srv-diag"
                  rows="2"
                  class="form-control"
                  formControlName="diagnostics"
                  placeholder="Виявлені причини несправності..."
                ></textarea>
              </div>
              <div class="form-field full">
                <label for="srv-work">Виконані роботи / запчастини</label>
                <textarea
                  id="srv-work"
                  rows="2"
                  class="form-control"
                  formControlName="workDone"
                  placeholder="Чистка, заміна деталей, тестування..."
                ></textarea>
              </div>
              <div class="form-field">
                <label for="srv-cost">Вартість робіт (грн)</label>
                <input
                  id="srv-cost"
                  type="number"
                  min="0"
                  step="1"
                  class="form-control"
                  formControlName="estimatedCost"
                >
              </div>
              <div class="form-field">
                <label for="srv-status">Статус</label>
                <select id="srv-status" class="form-control" formControlName="status">
                  @for (st of statuses; track st) {
                    <option [value]="st">{{ st }}</option>
                  }
                </select>
              </div>
            </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" (click)="closeModal()">
              Скасувати
            </button>
            <button type="submit" class="btn btn-primary" [disabled]="serviceForm.invalid">
              {{ editingId() ? 'Зберегти зміни' : 'Створити заявку' }}
            </button>
          </div>
        </form>
      </div>
    }

    @if (printingOrder(); as srv) {
      <app-print-a5-modal [serviceOrder]="srv" (closed)="printingOrder.set(null)" />
    }
  `,
})
export class ServiceComponent {
  private readonly store = inject(CrmStoreService);
  private readonly fb = inject(FormBuilder);

  protected readonly statuses = ACTIVE_SERVICE_STATUSES;
  protected readonly deviceTypes = DEVICE_TYPES;
  protected readonly activeServices = this.store.activeServices;

  protected readonly searchQuery = signal('');
  protected readonly selectedStatus = signal('');
  protected readonly isModalOpen = signal(false);
  protected readonly editingId = signal<string | null>(null);
  protected readonly printingOrder = signal<ServiceOrder | null>(null);

  protected readonly readyCount = computed(
    () => this.activeServices().filter((s) => s.status === 'Готово').length,
  );
  protected readonly totalCost = computed(() =>
    this.activeServices().reduce((sum, s) => sum + s.estimatedCost, 0),
  );

  protected readonly filteredServices = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const status = this.selectedStatus();
    return this.activeServices().filter((srv) => {
      const matchesStatus = !status || srv.status === status;
      const matchesQuery =
        !query ||
        srv.number.toLowerCase().includes(query) ||
        srv.customerName.toLowerCase().includes(query) ||
        srv.customerPhone.toLowerCase().includes(query) ||
        srv.deviceModel.toLowerCase().includes(query) ||
        srv.serialNumber.toLowerCase().includes(query);
      return matchesStatus && matchesQuery;
    });
  });

  protected readonly serviceForm = this.fb.nonNullable.group({
    customerName: ['', Validators.required],
    customerPhone: ['', Validators.required],
    deviceType: [DEVICE_TYPES[0] as string, Validators.required],
    deviceModel: ['', Validators.required],
    serialNumber: [''],
    issueDescription: ['', Validators.required],
    diagnostics: [''],
    workDone: [''],
    estimatedCost: [0, [Validators.min(0)]],
    status: ['Прийнято' as ServiceStatus, Validators.required],
    technician: [''],
  });

  protected onSearchInput(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
  }

  protected onStatusFilterChange(event: Event): void {
    this.selectedStatus.set((event.target as HTMLSelectElement).value);
  }

  protected openCreateModal(): void {
    this.editingId.set(null);
    this.serviceForm.reset({
      customerName: '',
      customerPhone: '',
      deviceType: DEVICE_TYPES[0],
      deviceModel: '',
      serialNumber: '',
      issueDescription: '',
      diagnostics: '',
      workDone: '',
      estimatedCost: 0,
      status: 'Прийнято',
      technician: '',
    });
    this.isModalOpen.set(true);
  }

  protected openEditModal(srv: ServiceOrder): void {
    this.editingId.set(srv.id);
    this.serviceForm.reset({
      customerName: srv.customerName,
      customerPhone: srv.customerPhone,
      deviceType: srv.deviceType,
      deviceModel: srv.deviceModel,
      serialNumber: srv.serialNumber,
      issueDescription: srv.issueDescription,
      diagnostics: srv.diagnostics,
      workDone: srv.workDone,
      estimatedCost: srv.estimatedCost,
      status: srv.status === 'Архів' ? 'Видано' : srv.status,
      technician: srv.technician,
    });
    this.isModalOpen.set(true);
  }

  protected closeModal(): void {
    this.isModalOpen.set(false);
  }

  protected saveService(): void {
    if (this.serviceForm.invalid) {
      this.serviceForm.markAllAsTouched();
      return;
    }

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

    const id = this.editingId();
    if (id) {
      this.store.updateService(id, payload);
      this.closeModal();
    } else {
      const created = this.store.addService(payload);
      this.closeModal();
      this.printingOrder.set(created);
    }
  }

  protected changeStatus(id: string, event: Event): void {
    const status = (event.target as HTMLSelectElement).value as ServiceStatus;
    this.store.updateServiceStatus(id, status);
  }

  protected archiveOrder(id: string): void {
    this.store.updateServiceStatus(id, 'Архів');
  }

  protected openPrint(srv: ServiceOrder): void {
    this.printingOrder.set(srv);
  }
}
