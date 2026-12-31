import { TestBed } from '@angular/core/testing';
import { DateAdapter } from '@angular/material/core';
import { provideUkDateAdapter } from './uk-date-adapter';

describe('UkDateAdapter', () => {
  let adapter: DateAdapter<Date>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [...provideUkDateAdapter()],
    });
    adapter = TestBed.inject(DateAdapter<Date>);
  });

  it('starts the week on Monday', () => {
    expect(adapter.getFirstDayOfWeek()).toBe(1);
  });

  it('formats dates as dd.MM.yyyy for input display', () => {
    const date = new Date(2026, 11, 5);
    expect(adapter.format(date, 'input')).toBe('05.12.2026');
  });

  it('formats month/year labels in Ukrainian', () => {
    const date = new Date(2026, 11, 31);
    const label = adapter.format(date, 'monthYearA11yLabel').toLowerCase();
    expect(label).toContain('груд');
    expect(label).toContain('2026');
  });

  it('parses valid dd.MM.yyyy and yyyy-MM-dd strings', () => {
    const ukDate = adapter.parse('20.12.2026', 'input');
    expect(ukDate).not.toBeNull();
    expect(ukDate?.getFullYear()).toBe(2026);
    expect(ukDate?.getMonth()).toBe(11);
    expect(ukDate?.getDate()).toBe(20);

    const isoDate = adapter.parse('2026-01-09', 'input');
    expect(isoDate).not.toBeNull();
    expect(isoDate?.getFullYear()).toBe(2026);
    expect(isoDate?.getMonth()).toBe(0);
    expect(isoDate?.getDate()).toBe(9);
  });

  it('rejects impossible calendar dates and empty strings', () => {
    expect(adapter.parse('31.02.2026', 'input')).toBeNull();
    expect(adapter.parse('2026-02-30', 'input')).toBeNull();
    expect(adapter.parse('32.12.2026', 'input')).toBeNull();
    expect(adapter.parse('   ', 'input')).toBeNull();
  });
});
