import { DOCUMENT, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('loads saved dark theme from localStorage and applies data-theme attribute', () => {
    localStorage.setItem('course_tracker_theme', 'dark');

    TestBed.configureTestingModule({
      providers: [{ provide: PLATFORM_ID, useValue: 'browser' }],
    });
    const service = TestBed.inject(ThemeService);
    TestBed.flushEffects();

    expect(service.isDark()).toBe(true);
    expect(TestBed.inject(DOCUMENT).documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('toggles theme and persists preference to localStorage', () => {
    localStorage.setItem('course_tracker_theme', 'light');

    TestBed.configureTestingModule({
      providers: [{ provide: PLATFORM_ID, useValue: 'browser' }],
    });
    const service = TestBed.inject(ThemeService);

    service.toggle();
    TestBed.flushEffects();

    expect(service.isDark()).toBe(true);
    expect(localStorage.getItem('course_tracker_theme')).toBe('dark');
    expect(TestBed.inject(DOCUMENT).documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('does not throw when localStorage access fails with SecurityError', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });

    TestBed.configureTestingModule({
      providers: [{ provide: PLATFORM_ID, useValue: 'browser' }],
    });
    const service = TestBed.inject(ThemeService);

    expect(() => service.toggle()).not.toThrow();
  });

  it('defaults to light mode on server platform without touching localStorage', () => {
    const getItemSpy = vi.spyOn(Storage.prototype, 'getItem');

    TestBed.configureTestingModule({
      providers: [{ provide: PLATFORM_ID, useValue: 'server' }],
    });
    const service = TestBed.inject(ThemeService);

    expect(service.isDark()).toBe(false);
    expect(getItemSpy).not.toHaveBeenCalled();
  });
});
