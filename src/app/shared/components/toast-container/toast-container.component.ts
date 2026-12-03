import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NotificationService } from '../../../core/services/notification.service';

@Component({
  selector: 'app-toast-container',
  template: `
    @if (notifications.toasts().length > 0) {
      <div class="toast-stack" role="region" aria-label="Notifications">
        @for (toast of notifications.toasts(); track toast.id) {
          <div
            class="toast"
            [class.toast-error]="toast.kind === 'error'"
            [class.toast-success]="toast.kind === 'success'"
            [attr.role]="toast.kind === 'error' ? 'alert' : 'status'"
          >
            <span>{{ toast.text }}</span>
            <button
              type="button"
              class="toast-close"
              (click)="notifications.dismiss(toast.id)"
              aria-label="Dismiss notification"
            >
              ×
            </button>
          </div>
        }
      </div>
    }
  `,
  styles: `
    .toast-stack {
      position: fixed;
      right: 1.25rem;
      bottom: 1.25rem;
      z-index: 100;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      max-width: min(400px, calc(100vw - 2.5rem));
    }

    .toast {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      padding: 0.7rem 0.9rem;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text);
      font-size: 0.86rem;
      font-weight: 500;
      box-shadow: 0 6px 20px rgb(15 23 42 / 0.16);
    }

    .toast-error {
      border-left: 4px solid var(--danger);
    }

    .toast-success {
      border-left: 4px solid var(--success);
    }

    .toast-close {
      border: none;
      background: transparent;
      color: var(--text-muted);
      font-size: 1.1rem;
      line-height: 1;
      padding: 0 0.2rem;
      cursor: pointer;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastContainerComponent {
  protected readonly notifications = inject(NotificationService);
}
