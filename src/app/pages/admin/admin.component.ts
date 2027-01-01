import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { firstValueFrom } from 'rxjs';
import { AdminUsersService } from '../../core/admin-users.service';
import { AuthService } from '../../core/auth.service';
import { extractErrorMessage } from '../../core/error-utils';
import { NotificationService } from '../../core/notification.service';
import { ROLE_LABELS, StaffMember, formatUserDisplayName } from '../../core/permissions';
import { ConfirmDialogComponent, ConfirmDialogData } from '../../shared/confirm-dialog.component';
import { StaffDialogComponent, StaffDialogData } from './staff-dialog.component';

@Component({
  selector: 'app-admin',
  imports: [
    MatButtonModule,
    MatCardModule,
    MatChipsModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatTableModule,
    MatTooltipModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <div class="page-header">
        <div>
          <h1 class="page-title">Панель адміністратора</h1>
          <p class="page-subtitle">
            Керування персоналом, ролями та доступом до модулів і функцій CRM
          </p>
        </div>
        <button mat-flat-button type="button" (click)="openCreateDialog()">
          <mat-icon aria-hidden="true">person_add</mat-icon>
          Додати співробітника
        </button>
      </div>

      @if (loading()) {
        <mat-progress-bar
          mode="indeterminate"
          class="page-progress-bar"
          aria-label="Завантаження списку персоналу"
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
            <div class="stat-label">Усього користувачів</div>
            <div class="stat-value primary">{{ staff().length }}</div>
          </mat-card-content>
        </mat-card>

        <mat-card appearance="outlined">
          <mat-card-content>
            <div class="stat-label">Активних</div>
            <div class="stat-value success">{{ activeCount() }}</div>
          </mat-card-content>
        </mat-card>

        <mat-card appearance="outlined">
          <mat-card-content>
            <div class="stat-label">Адміністраторів</div>
            <div class="stat-value">{{ adminCount() }}</div>
          </mat-card-content>
        </mat-card>
      </div>

      <mat-card appearance="outlined">
        <div class="toolbar">
          <mat-form-field class="toolbar-search" subscriptSizing="dynamic">
            <mat-label>Пошук співробітників</mat-label>
            <mat-icon matPrefix aria-hidden="true">search</mat-icon>
            <input
              #searchInput
              matInput
              type="search"
              placeholder="Імʼя, прізвище або email..."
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

          <div class="toolbar-meta">
            <span>Показано {{ filteredStaff().length }} з {{ staff().length }}</span>
            @if (hasActiveFilters()) {
              <button mat-button type="button" (click)="resetFilters()">Скинути пошук</button>
            }
          </div>
        </div>

        <div class="table-wrap">
          <table mat-table [dataSource]="filteredStaff()" class="full-width-table">
            <ng-container matColumnDef="user">
              <th mat-header-cell *matHeaderCellDef>Співробітник</th>
              <td mat-cell *matCellDef="let member">
                <div class="cell-primary">{{ memberLabel(member) }}</div>
                <div class="cell-muted">{{ member.email }}</div>
              </td>
            </ng-container>

            <ng-container matColumnDef="role">
              <th mat-header-cell *matHeaderCellDef>Роль</th>
              <td mat-cell *matCellDef="let member">
                <mat-chip-set aria-label="Роль користувача">
                  <mat-chip
                    highlighted
                    [class.chip-info]="member.role === 'admin'"
                    [class.chip-neutral]="member.role !== 'admin'"
                  >
                    {{ roleLabel(member.role) }}
                  </mat-chip>
                </mat-chip-set>
              </td>
            </ng-container>

            <ng-container matColumnDef="status">
              <th mat-header-cell *matHeaderCellDef>Статус</th>
              <td mat-cell *matCellDef="let member">
                <mat-chip-set aria-label="Статус акаунту">
                  <mat-chip
                    highlighted
                    [class.chip-success]="member.isActive"
                    [class.chip-danger]="!member.isActive"
                  >
                    {{ member.isActive ? 'Активний' : 'Заблокований' }}
                  </mat-chip>
                </mat-chip-set>
              </td>
            </ng-container>

            <ng-container matColumnDef="modules">
              <th mat-header-cell *matHeaderCellDef>Доступ до модулів</th>
              <td mat-cell *matCellDef="let member">
                <div class="cell-muted">{{ moduleSummary(member) }}</div>
              </td>
            </ng-container>

            <ng-container matColumnDef="actions">
              <th mat-header-cell *matHeaderCellDef class="text-right">Дії</th>
              <td mat-cell *matCellDef="let member" class="actions-cell">
                <button
                  mat-icon-button
                  type="button"
                  matTooltip="Редагувати"
                  [attr.aria-label]="'Редагувати ' + member.email"
                  (click)="openEditDialog(member)"
                >
                  <mat-icon aria-hidden="true">edit</mat-icon>
                </button>
                <button
                  mat-icon-button
                  type="button"
                  matTooltip="Видалити"
                  [disabled]="member.id === currentUserId()"
                  [attr.aria-label]="'Видалити ' + member.email"
                  (click)="removeMember(member)"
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
                  <mat-icon class="empty-state-icon" aria-hidden="true">group</mat-icon>
                  <span>
                    {{
                      loading() ? 'Завантаження списку персоналу...' : 'Співробітників не знайдено.'
                    }}
                  </span>
                  @if (!loading() && hasActiveFilters()) {
                    <button mat-stroked-button type="button" (click)="resetFilters()">
                      Скинути пошук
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
export class AdminComponent implements OnInit {
  private readonly adminService = inject(AdminUsersService);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);

  protected readonly roleLabels = ROLE_LABELS;
  protected readonly displayedColumns: readonly string[] = [
    'user',
    'role',
    'status',
    'modules',
    'actions',
  ];

  protected readonly staff = this.adminService.staff;
  protected readonly loading = this.adminService.loading;
  protected readonly error = this.adminService.error;
  protected readonly searchQuery = signal('');
  protected readonly hasActiveFilters = computed(() => this.searchQuery().trim().length > 0);
  protected readonly currentUserId = computed(() => this.auth.profile()?.id ?? '');

  protected readonly activeCount = computed(() => this.staff().filter((m) => m.isActive).length);
  protected readonly adminCount = computed(
    () => this.staff().filter((m) => m.role === 'admin').length,
  );

  protected readonly filteredStaff = computed<readonly StaffMember[]>(() => {
    const query = this.searchQuery().trim().toLowerCase();
    if (!query) {
      return this.staff();
    }
    return this.staff().filter(
      (member) =>
        member.email.toLowerCase().includes(query) ||
        member.firstName.toLowerCase().includes(query) ||
        member.lastName.toLowerCase().includes(query) ||
        ROLE_LABELS[member.role].toLowerCase().includes(query),
    );
  });

  ngOnInit(): void {
    void this.loadStaff();
  }

  protected memberLabel(member: StaffMember): string {
    return formatUserDisplayName(member);
  }

  protected roleLabel(role: StaffMember['role']): string {
    return ROLE_LABELS[role];
  }

  protected moduleSummary(member: StaffMember): string {
    const perms = member.effectivePermissions;
    const labels: string[] = [];
    if (perms.has('catalog.view')) labels.push('Каталог');
    if (perms.has('sales.view')) labels.push('Продажі');
    if (perms.has('service.view')) labels.push('Сервіс');
    if (perms.has('archive.view')) labels.push('Архів');
    if (perms.has('admin.manage')) labels.push('Адмін');
    return labels.length > 0 ? labels.join(', ') : 'Без доступу до модулів';
  }

  protected refreshData(): void {
    void this.loadStaff();
  }

  protected resetFilters(): void {
    this.searchQuery.set('');
  }

  protected async openCreateDialog(): Promise<void> {
    const ref = this.dialog.open<StaffDialogComponent, StaffDialogData, boolean>(
      StaffDialogComponent,
      {
        data: { member: null, isSelf: false },
        width: '760px',
        maxWidth: '95vw',
      },
    );
    const saved = await firstValueFrom(ref.afterClosed());
    if (saved) {
      this.notifications.notify('Співробітника успішно створено');
    }
  }

  protected async openEditDialog(member: StaffMember): Promise<void> {
    const ref = this.dialog.open<StaffDialogComponent, StaffDialogData, boolean>(
      StaffDialogComponent,
      {
        data: { member, isSelf: member.id === this.currentUserId() },
        width: '760px',
        maxWidth: '95vw',
      },
    );
    const saved = await firstValueFrom(ref.afterClosed());
    if (saved) {
      this.notifications.notify(`Дані ${member.email} оновлено`);
    }
  }

  protected async removeMember(member: StaffMember): Promise<void> {
    if (member.id === this.currentUserId()) {
      return;
    }
    const ref = this.dialog.open<ConfirmDialogComponent, ConfirmDialogData, boolean>(
      ConfirmDialogComponent,
      {
        data: {
          title: 'Видалити співробітника?',
          message: `Обліковий запис ${member.email} буде видалено без можливості відновлення.`,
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
      await this.adminService.deleteStaff(member.id);
      this.notifications.notify(`Співробітника ${member.email} видалено`);
    } catch (err: unknown) {
      this.notifications.notify(extractErrorMessage(err, 'Не вдалося видалити співробітника'));
    }
  }

  private async loadStaff(): Promise<void> {
    try {
      await this.adminService.loadAll();
    } catch (err: unknown) {
      this.notifications.notify(
        extractErrorMessage(err, 'Не вдалося завантажити список персоналу'),
      );
    }
  }
}
