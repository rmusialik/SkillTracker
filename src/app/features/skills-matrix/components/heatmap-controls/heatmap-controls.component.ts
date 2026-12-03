import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { getSkillTier, SkillLevel } from '../../../../core/models/skill.model';
import {
  GRADIENT_PRESETS,
  GradientPreset,
  interpolateSkillColor,
} from '../../../../shared/utils/color-gradient';

const MILESTONE_LEVELS: readonly SkillLevel[] = [0, 1, 4, 7, 9, 10];

export type MatrixViewMode = 'badges' | 'heatmap';

@Component({
  selector: 'app-heatmap-controls',
  imports: [ReactiveFormsModule],
  templateUrl: './heatmap-controls.component.html',
  styleUrl: './heatmap-controls.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeatmapControlsComponent {
  readonly viewMode = input.required<MatrixViewMode>();
  readonly applyToBadges = input<boolean>(false);
  readonly showOptions = input<boolean>(true);
  readonly selectedGradientId = input.required<string>();
  readonly lowColor = input.required<string>();
  readonly highColor = input.required<string>();
  readonly midpoint = input<number>(50);
  readonly customPresets = input<GradientPreset[]>([]);

  readonly viewModeChange = output<MatrixViewMode>();
  readonly applyToBadgesChange = output<boolean>();
  readonly toggleOptions = output<void>();
  readonly presetChange = output<string>();
  readonly lowColorChange = output<string>();
  readonly highColorChange = output<string>();
  readonly midpointChange = output<number>();
  readonly savePreset = output<string>();
  readonly deletePreset = output<string>();

  readonly presets = GRADIENT_PRESETS;
  readonly presetNameControl = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.minLength(2)],
  });

  readonly isCustomSavedSelected = computed(() =>
    this.customPresets().some((p) => p.id === this.selectedGradientId()),
  );

  readonly legendSteps = computed(() =>
    MILESTONE_LEVELS.map((value) => ({
      value,
      label: value === 10 ? 'Max' : getSkillTier(value).label,
      ...interpolateSkillColor(value, this.lowColor(), this.highColor(), this.midpoint()),
    })),
  );

  onPresetSelect(event: Event): void {
    this.presetChange.emit((event.target as HTMLSelectElement).value);
  }

  onApplyToBadgesChange(event: Event): void {
    this.applyToBadgesChange.emit((event.target as HTMLInputElement).checked);
  }

  onLowInput(event: Event): void {
    this.lowColorChange.emit((event.target as HTMLInputElement).value);
  }

  onMidpointInput(event: Event): void {
    this.midpointChange.emit(Number((event.target as HTMLInputElement).value));
  }

  onHighInput(event: Event): void {
    this.highColorChange.emit((event.target as HTMLInputElement).value);
  }

  onSaveClick(): void {
    if (this.presetNameControl.invalid) {
      this.presetNameControl.markAsTouched();
      return;
    }
    this.savePreset.emit(this.presetNameControl.getRawValue().trim());
    this.presetNameControl.reset('');
  }
}
