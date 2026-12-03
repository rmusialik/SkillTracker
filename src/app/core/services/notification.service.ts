import { isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID, signal } from '@angular/core';

export interface ToastMessage {
  id: string;
  kind: 'error' | 'success';
  text: string;
}

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly _toasts = signal<ToastMessage[]>([]);
  private nextId = 1;

  readonly toasts = this._toasts.asReadonly();

  showError(text: string): void {
    this.push('error', text, 6000);
  }

  showSuccess(text: string): void {
    this.push('success', text, 3500);
  }

  dismiss(id: string): void {
    this._toasts.update((list) => list.filter((t) => t.id !== id));
  }

  private push(kind: ToastMessage['kind'], text: string, durationMs: number): void {
    const id = `toast-${this.nextId++}`;
    this._toasts.update((list) => [...list.slice(-3), { id, kind, text }]);

    if (isPlatformBrowser(this.platformId)) {
      setTimeout(() => this.dismiss(id), durationMs);
    }
  }
}
