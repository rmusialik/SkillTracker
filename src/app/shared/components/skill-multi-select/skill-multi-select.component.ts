import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { SkillDefinition } from '../../../core/models/skill.model';
import { SearchInputComponent } from '../search-input/search-input.component';

@Component({
  selector: 'app-skill-multi-select',
  imports: [SearchInputComponent],
  templateUrl: './skill-multi-select.component.html',
  styleUrl: './skill-multi-select.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SkillMultiSelectComponent {
  readonly skills = input.required<SkillDefinition[]>();
  readonly selectedIds = input.required<Set<string>>();
  readonly placeholder = input('Search skills...');
  readonly ariaLabel = input('Select skills');

  readonly selectionChange = output<Set<string>>();

  readonly query = signal('');

  readonly filteredSkills = computed(() => {
    const q = this.query().trim().toLowerCase();
    const list = this.skills();
    if (!q) {
      return list;
    }
    return list.filter(
      (s) =>
        s.name.toLowerCase().includes(q) || s.categories.some((c) => c.toLowerCase().includes(q)),
    );
  });

  toggle(skillId: string): void {
    const next = new Set(this.selectedIds());
    if (next.has(skillId)) {
      next.delete(skillId);
    } else {
      next.add(skillId);
    }
    this.selectionChange.emit(next);
  }
}
