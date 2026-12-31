import { Injectable, Provider } from '@angular/core';
import {
  DateAdapter,
  MAT_DATE_FORMATS,
  MAT_DATE_LOCALE,
  MatDateFormats,
  NativeDateAdapter,
} from '@angular/material/core';

const UK_DATE_INPUT_PATTERN = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/;
const ISO_DATE_INPUT_PATTERN = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function buildValidLocalDate(year: number, monthIndex: number, day: number): Date | null {
  if (monthIndex < 0 || monthIndex > 11 || day < 1 || day > 31) {
    return null;
  }
  const date = new Date(year, monthIndex, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== monthIndex ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

function isDateTimeFormatOptions(value: unknown): value is Intl.DateTimeFormatOptions {
  return typeof value === 'object' && value !== null;
}

@Injectable()
export class UkDateAdapter extends NativeDateAdapter {
  override getFirstDayOfWeek(): number {
    return 1;
  }

  override parse(value: unknown): Date | null {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (!trimmed) {
        return null;
      }

      const ukMatch = UK_DATE_INPUT_PATTERN.exec(trimmed);
      if (ukMatch) {
        const day = Number.parseInt(ukMatch[1], 10);
        const month = Number.parseInt(ukMatch[2], 10);
        const year = Number.parseInt(ukMatch[3], 10);
        return buildValidLocalDate(year, month - 1, day);
      }

      const isoMatch = ISO_DATE_INPUT_PATTERN.exec(trimmed);
      if (isoMatch) {
        const year = Number.parseInt(isoMatch[1], 10);
        const month = Number.parseInt(isoMatch[2], 10);
        const day = Number.parseInt(isoMatch[3], 10);
        return buildValidLocalDate(year, month - 1, day);
      }
    }

    return super.parse(value);
  }

  override format(date: Date, displayFormat: unknown): string {
    if (!this.isValid(date)) {
      return '';
    }

    if (displayFormat === 'input') {
      return `${pad2(date.getDate())}.${pad2(date.getMonth() + 1)}.${date.getFullYear()}`;
    }

    if (displayFormat === 'monthYearLabel') {
      return new Intl.DateTimeFormat('uk-UA', {
        month: 'short',
        year: 'numeric',
      }).format(date);
    }

    if (displayFormat === 'monthYearA11yLabel') {
      return new Intl.DateTimeFormat('uk-UA', {
        month: 'long',
        year: 'numeric',
      }).format(date);
    }

    if (displayFormat === 'dateA11yLabel') {
      return new Intl.DateTimeFormat('uk-UA', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(date);
    }

    if (isDateTimeFormatOptions(displayFormat)) {
      return new Intl.DateTimeFormat('uk-UA', displayFormat).format(date);
    }

    return `${pad2(date.getDate())}.${pad2(date.getMonth() + 1)}.${date.getFullYear()}`;
  }
}

export const UK_DATE_FORMATS: MatDateFormats = {
  parse: {
    dateInput: 'input',
  },
  display: {
    dateInput: 'input',
    monthYearLabel: 'monthYearLabel',
    dateA11yLabel: 'dateA11yLabel',
    monthYearA11yLabel: 'monthYearA11yLabel',
  },
};

export function provideUkDateAdapter(): readonly Provider[] {
  return [
    { provide: MAT_DATE_LOCALE, useValue: 'uk-UA' },
    { provide: DateAdapter, useClass: UkDateAdapter },
    { provide: MAT_DATE_FORMATS, useValue: UK_DATE_FORMATS },
  ];
}
