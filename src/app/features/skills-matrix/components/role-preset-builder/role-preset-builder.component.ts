import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  CreateRolePresetRequest,
  SkillDefinition,
  SkillLevel,
  SkillRequirement,
} from '../../../../core/models/skill.model';

@Component({
  selector: 'app-role-preset-builder',
  imports: [ReactiveFormsModule],
  templateUrl: './role-preset-builder.component.html',
  styleUrl: './role-preset-builder.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RolePresetBuilderComponent {
  readonly definitions = input.required<SkillDefinition[]>();
  readonly levelOptions = input.required<{ value: SkillLevel; label: string }[]>();
  readonly saving = input(false);
  readonly errorMessage = input<string | null>(null);

  readonly savePreset = output<CreateRolePresetRequest>();

  readonly nameControl = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.minLength(2)],
  });
  readonly draftTargets = signal<Record<string, SkillLevel>>({});
  readonly validationError = signal<string | null>(null);

  onTargetChange(skillId: string, event: Event): void {
    const target = Number((event.target as HTMLSelectElement).value) as SkillLevel;
    this.draftTargets.update((curr) => ({ ...curr, [skillId]: target }));
    this.validationError.set(null);
  }

  onSave(): void {
    if (this.nameControl.invalid) {
      this.nameControl.markAsTouched();
      return;
    }

    const requirements: SkillRequirement[] = Object.entries(this.draftTargets())
      .filter(([, level]) => level > 0)
      .map(([skillId, targetLevel]) => ({ skillId, targetLevel }));

    if (requirements.length === 0) {
      this.validationError.set('Select a target level (1–10) for at least one skill.');
      return;
    }

    this.savePreset.emit({
      name: this.nameControl.getRawValue(),
      requirements,
    });
  }
}
