import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export function todayLocalIsoDate(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Validates that a YYYY-MM-DD date string is today or in the future (local calendar date).
 */
export function futureOrTodayDateValidator(): ValidatorFn {
  return (control: AbstractControl<string>): ValidationErrors | null => {
    const value = control.value;
    if (!value) {
      return null;
    }

    return value >= todayLocalIsoDate() ? null : { pastDate: true };
  };
}
