import { FormControl } from '@angular/forms';
import { vi } from 'vitest';
import { futureOrTodayDateValidator, todayLocalIsoDate } from './date.validator';

describe('futureOrTodayDateValidator', () => {
  const validator = futureOrTodayDateValidator();

  it('returns null for empty control value', () => {
    const control = new FormControl('', { nonNullable: true });
    expect(validator(control)).toBeNull();
  });

  it('returns pastDate error for a date in the past', () => {
    const control = new FormControl('2020-01-01', { nonNullable: true });
    expect(validator(control)).toEqual({ pastDate: true });
  });

  it('returns null for today', () => {
    const today = todayLocalIsoDate();
    const control = new FormControl(today, { nonNullable: true });
    expect(validator(control)).toBeNull();
  });

  it('returns null for a future date', () => {
    const control = new FormControl('2099-12-31', { nonNullable: true });
    expect(validator(control)).toBeNull();
  });

  it('formats local calendar date without shifting to UTC day', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 15, 0, 15, 0));
    expect(todayLocalIsoDate()).toBe('2026-06-15');
    vi.useRealTimers();
  });
});
