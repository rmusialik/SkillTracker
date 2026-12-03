import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const AVATAR_COLORS = ['#2563eb', '#7c3aed', '#0d9488', '#db2777', '#d97706', '#16a34a'];

@Component({
  selector: 'app-avatar',
  template: `
    <span
      class="avatar"
      [class.sm]="size() === 'sm'"
      [class.lg]="size() === 'lg'"
      [style.background-color]="bgColor()"
      aria-hidden="true"
    >
      {{ initials() }}
    </span>
  `,
  styles: `
    .avatar {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      border-radius: 50%;
      color: #ffffff;
      font-size: 0.82rem;
      font-weight: 700;
      letter-spacing: 0.03em;
      flex-shrink: 0;
      user-select: none;

      &.sm {
        width: 28px;
        height: 28px;
        font-size: 0.72rem;
      }

      &.lg {
        width: 46px;
        height: 46px;
        font-size: 1rem;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AvatarComponent {
  readonly name = input.required<string>();
  readonly size = input<'sm' | 'md' | 'lg'>('md');

  readonly initials = computed(() => {
    const parts = this.name().trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) {
      return '?';
    }
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  });

  readonly bgColor = computed(() => {
    const text = this.name();
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      hash = (hash * 31 + text.charCodeAt(i)) | 0;
    }
    return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
  });
}
