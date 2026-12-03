import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ThemeService } from '../../../core/services/theme.service';

@Component({
  selector: 'app-theme-toggle',
  template: `
    <button
      type="button"
      class="theme-toggle"
      [class.dark]="theme.isDark()"
      (click)="theme.toggle()"
      [attr.aria-pressed]="theme.isDark()"
      [attr.aria-label]="theme.isDark() ? 'Switch to light mode' : 'Switch to dark mode'"
      [title]="theme.isDark() ? 'Switch to light mode' : 'Switch to dark mode'"
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        @if (theme.isDark()) {
          <path
            d="M9 18h6M10 22h4M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"
            fill="#fbbf24"
            stroke="#b45309"
          />
          <line x1="12" y1="1" x2="12" y2="2" stroke="#b45309" />
          <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" stroke="#b45309" />
          <line x1="19.78" y1="4.22" x2="18.36" y2="5.64" stroke="#b45309" />
        } @else {
          <path
            d="M9 18h6M10 22h4M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"
          />
        }
      </svg>
    </button>
  `,
  styles: `
    .theme-toggle {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      padding: 0;
      border-radius: 50%;
      border: 1px solid #0f172a;
      background: #0f172a;
      color: #f8fafc;
      cursor: pointer;
      transition:
        background-color 150ms ease,
        color 150ms ease,
        transform 100ms ease;

      &:hover {
        transform: translateY(-1px);
      }

      &.dark {
        background: #f8fafc;
        color: #0f172a;
        border-color: #f8fafc;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThemeToggleComponent {
  protected readonly theme = inject(ThemeService);
}
