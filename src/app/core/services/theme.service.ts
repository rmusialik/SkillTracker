import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { effect, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';

const THEME_STORAGE_KEY = 'course_tracker_theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);

  private readonly _isDark = signal<boolean>(this.loadInitialTheme());

  readonly isDark = this._isDark.asReadonly();

  constructor() {
    effect(() => {
      const dark = this._isDark();
      if (isPlatformBrowser(this.platformId)) {
        this.document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
      }
    });
  }

  toggle(): void {
    const next = !this._isDark();
    this._isDark.set(next);
    if (isPlatformBrowser(this.platformId)) {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next ? 'dark' : 'light');
      } catch {
        // Ignore storage errors in restricted browsing contexts
      }
    }
  }

  private loadInitialTheme(): boolean {
    if (!isPlatformBrowser(this.platformId)) {
      return false;
    }
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') {
        return saved === 'dark';
      }
    } catch {
      // Ignore storage errors in restricted browsing contexts
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  }
}
