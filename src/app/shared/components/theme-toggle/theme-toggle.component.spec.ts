import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ThemeService } from '../../../core/services/theme.service';
import { ThemeToggleComponent } from './theme-toggle.component';

describe('ThemeToggleComponent', () => {
  let isDarkSignal: ReturnType<typeof signal<boolean>>;
  let toggleSpy: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    isDarkSignal = signal(false);
    toggleSpy = vi.fn();

    await TestBed.configureTestingModule({
      imports: [ThemeToggleComponent],
      providers: [
        {
          provide: ThemeService,
          useValue: { isDark: isDarkSignal, toggle: toggleSpy },
        },
      ],
    }).compileComponents();
  });

  it('sets light-mode aria attributes when isDark is false', () => {
    const fixture = TestBed.createComponent(ThemeToggleComponent);
    fixture.detectChanges();

    const btn = (fixture.nativeElement as HTMLElement).querySelector('button') as HTMLButtonElement;
    expect(btn.getAttribute('aria-pressed')).toBe('false');
    expect(btn.getAttribute('aria-label')).toBe('Switch to dark mode');
  });

  it('sets dark-mode aria attributes when isDark is true', () => {
    isDarkSignal.set(true);
    const fixture = TestBed.createComponent(ThemeToggleComponent);
    fixture.detectChanges();

    const btn = (fixture.nativeElement as HTMLElement).querySelector('button') as HTMLButtonElement;
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    expect(btn.getAttribute('aria-label')).toBe('Switch to light mode');
  });

  it('calls ThemeService.toggle when clicked', () => {
    const fixture = TestBed.createComponent(ThemeToggleComponent);
    fixture.detectChanges();

    const btn = (fixture.nativeElement as HTMLElement).querySelector('button') as HTMLButtonElement;
    btn.click();

    expect(toggleSpy).toHaveBeenCalledTimes(1);
  });
});
