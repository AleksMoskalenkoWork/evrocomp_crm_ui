import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { take } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly snackBar = inject(MatSnackBar);

  notify(message: string): void {
    this.snackBar.open(message, 'OK', {
      duration: 3500,
      politeness: 'polite',
    });
  }

  notifyWithUndo(message: string, onUndo: () => void): void {
    const ref = this.snackBar.open(message, 'Скасувати', {
      duration: 5000,
      politeness: 'polite',
    });
    ref
      .onAction()
      .pipe(take(1))
      .subscribe(() => {
        onUndo();
      });
  }
}
