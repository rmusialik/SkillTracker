import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { SearchInputComponent } from './search-input.component';

describe('SearchInputComponent', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    await TestBed.configureTestingModule({
      imports: [SearchInputComponent],
    }).compileComponents();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders custom placeholder and aria-label on the input', () => {
    const fixture = TestBed.createComponent(SearchInputComponent);
    fixture.componentRef.setInput('placeholder', 'Search skills...');
    fixture.componentRef.setInput('ariaLabel', 'Filter skills');
    fixture.detectChanges();

    const input = (fixture.nativeElement as HTMLElement).querySelector('input') as HTMLInputElement;
    expect(input.placeholder).toBe('Search skills...');
    expect(input.getAttribute('aria-label')).toBe('Filter skills');
  });

  it('debounces input changes by 200ms before emitting searchChange', () => {
    const fixture = TestBed.createComponent(SearchInputComponent);
    fixture.detectChanges();

    const emitSpy = vi.spyOn(fixture.componentInstance.searchChange, 'emit');
    fixture.componentInstance.control.setValue('angular');

    vi.advanceTimersByTime(199);
    expect(emitSpy).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(emitSpy).toHaveBeenCalledWith('angular');
  });

  it('skips duplicate emissions when the value does not change', () => {
    const fixture = TestBed.createComponent(SearchInputComponent);
    fixture.detectChanges();

    const emitSpy = vi.spyOn(fixture.componentInstance.searchChange, 'emit');
    fixture.componentInstance.control.setValue('rxjs');
    vi.advanceTimersByTime(200);
    fixture.componentInstance.control.setValue('rxjs');
    vi.advanceTimersByTime(200);

    expect(emitSpy).toHaveBeenCalledTimes(1);
  });
});
