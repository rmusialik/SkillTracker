import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { getSkillTier, SkillLevel, SkillTier } from '../../../core/models/skill.model';

const TIER_STYLES: Record<SkillTier, { bg: string; fg: string }> = {
  none: { bg: '#f1f5f9', fg: '#64748b' },
  beginner: { bg: '#dbeafe', fg: '#1d4ed8' },
  intermediate: { bg: '#fef3c7', fg: '#b45309' },
  advanced: { bg: '#dcfce7', fg: '#15803d' },
  expert: { bg: '#ede9fe', fg: '#6d28d9' },
};

@Component({
  selector: 'app-skill-badge',
  template: `
    <span
      class="badge"
      [class.outlined-gradient-text]="hasCustomBg()"
      [style.background-color]="badgeStyle().bg"
      [style.color]="hasCustomBg() ? null : badgeStyle().fg"
    >
      {{ level() }}/10 · {{ label() }}
    </span>
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
      height: 100%;
    }

    .badge {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.25rem;
      width: 100%;
      height: 100%;
      min-height: 58px;
      padding: 0.4rem 0.6rem;
      font-size: 0.78rem;
      font-weight: 600;
      white-space: nowrap;
      transition:
        background-color 180ms ease,
        color 180ms ease;
    }

    .badge.outlined-gradient-text {
      font-weight: 700;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SkillBadgeComponent {
  readonly level = input.required<SkillLevel>();
  readonly bgColor = input<string | null>(null);

  private readonly tierInfo = computed(() => getSkillTier(this.level()));
  readonly label = computed(() => this.tierInfo().label);
  readonly hasCustomBg = computed(() => Boolean(this.bgColor()?.trim()));

  readonly badgeStyle = computed(() => {
    const custom = this.bgColor()?.trim();
    if (custom) {
      return { bg: custom, fg: '#ffffff' };
    }
    return TIER_STYLES[this.tierInfo().tier];
  });
}
