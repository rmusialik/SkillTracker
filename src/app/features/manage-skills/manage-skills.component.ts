import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { getErrorMessage } from '../../core/models/api-error';
import { SkillDefinition } from '../../core/models/skill.model';
import { NotificationService } from '../../core/services/notification.service';
import { SkillsService } from '../../core/services/skills.service';
import { SearchInputComponent } from '../../shared/components/search-input/search-input.component';
import { SkillMultiSelectComponent } from '../../shared/components/skill-multi-select/skill-multi-select.component';

@Component({
  selector: 'app-manage-skills',
  imports: [ReactiveFormsModule, SearchInputComponent, SkillMultiSelectComponent],
  templateUrl: './manage-skills.component.html',
  styleUrl: './manage-skills.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ManageSkillsComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  protected readonly skillsService = inject(SkillsService);
  private readonly notifications = inject(NotificationService);

  readonly loading = signal(true);
  readonly showForm = signal(false);
  readonly saving = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly query = signal('');
  readonly categoryError = signal<string | null>(null);
  readonly selectedCategories = signal<Set<string>>(new Set(['Frontend']));

  readonly showTagCreator = signal(false);
  readonly savingTag = signal(false);
  readonly newTagControl = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.minLength(2)],
  });
  readonly newTagSkillIds = signal<Set<string>>(new Set());

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
  });

  readonly filteredSkills = computed(() => {
    const q = this.query().trim().toLowerCase();
    const list = this.skillsService.definitions();
    if (!q) {
      return list;
    }
    return list.filter(
      (s) =>
        s.name.toLowerCase().includes(q) || s.categories.some((c) => c.toLowerCase().includes(q)),
    );
  });

  ngOnInit(): void {
    forkJoin([this.skillsService.loadSkills(), this.skillsService.loadTags()]).subscribe({
      next: () => this.loading.set(false),
      error: (err: unknown) => {
        this.loading.set(false);
        this.notifications.showError(getErrorMessage(err, 'Could not load skills catalog.'));
      },
    });
  }

  onCreateTag(): void {
    if (this.savingTag()) {
      return;
    }
    if (this.newTagControl.invalid) {
      this.newTagControl.markAsTouched();
      return;
    }

    this.savingTag.set(true);
    const name = this.newTagControl.getRawValue().trim();
    const skillIds = Array.from(this.newTagSkillIds());

    this.skillsService.createTag(name, skillIds).subscribe({
      next: () => {
        this.savingTag.set(false);
        this.newTagControl.reset('');
        this.newTagSkillIds.set(new Set());
        this.showTagCreator.set(false);
      },
      error: (err: unknown) => {
        this.savingTag.set(false);
        this.notifications.showError(getErrorMessage(err, 'Could not create tag.'));
      },
    });
  }

  onDeleteTag(tag: string): void {
    this.skillsService.deleteTag(tag).subscribe({
      next: () => {
        this.selectedCategories.update((curr) => {
          const next = new Set(curr);
          next.delete(tag);
          return next;
        });
      },
      error: (err: unknown) =>
        this.notifications.showError(getErrorMessage(err, 'Could not delete tag.')),
    });
  }

  startNew(): void {
    if (this.showForm() && !this.editingId()) {
      this.showForm.set(false);
      return;
    }
    this.editingId.set(null);
    this.form.reset({ name: '' });
    const firstTag = this.skillsService.tags()[0];
    this.selectedCategories.set(firstTag ? new Set([firstTag]) : new Set());
    this.categoryError.set(null);
    this.showForm.set(true);
  }

  startEdit(skill: SkillDefinition): void {
    this.editingId.set(skill.id);
    this.form.reset({ name: skill.name });
    this.selectedCategories.set(new Set(skill.categories));
    this.categoryError.set(null);
    this.showForm.set(true);
  }

  cancelEdit(): void {
    this.editingId.set(null);
    this.showForm.set(false);
  }

  toggleCategory(cat: string): void {
    this.categoryError.set(null);
    this.selectedCategories.update((curr) => {
      const next = new Set(curr);
      if (next.has(cat)) {
        next.delete(cat);
      } else {
        next.add(cat);
      }
      return next;
    });
  }

  onSubmit(): void {
    if (this.saving()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const categories = Array.from(this.selectedCategories());
    if (categories.length === 0) {
      this.categoryError.set('Select at least one tag.');
      return;
    }

    this.saving.set(true);
    const name = this.form.controls.name.value.trim();
    const id = this.editingId();

    const req$ = id
      ? this.skillsService.updateSkill(id, { name, categories })
      : this.skillsService.createSkill({ name, categories });

    req$.subscribe({
      next: () => {
        this.saving.set(false);
        this.editingId.set(null);
        this.showForm.set(false);
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.notifications.showError(getErrorMessage(err, 'Could not save skill.'));
      },
    });
  }

  onDelete(id: string): void {
    this.skillsService.deleteSkill(id).subscribe({
      next: () => {
        if (this.editingId() === id) {
          this.editingId.set(null);
          this.showForm.set(false);
        }
      },
      error: (err: unknown) =>
        this.notifications.showError(getErrorMessage(err, 'Could not delete skill.')),
    });
  }
}
