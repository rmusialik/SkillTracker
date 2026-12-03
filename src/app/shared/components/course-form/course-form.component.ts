import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  OnChanges,
  output,
  signal,
  SimpleChanges,
} from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CourseTemplate, CreateCourseRequest } from '../../../core/models/course.model';
import { SkillDefinition } from '../../../core/models/skill.model';
import { User } from '../../../core/models/user.model';
import { futureOrTodayDateValidator } from '../../validators/date.validator';
import { SkillMultiSelectComponent } from '../skill-multi-select/skill-multi-select.component';

@Component({
  selector: 'app-course-form',
  imports: [ReactiveFormsModule, SkillMultiSelectComponent],
  templateUrl: './course-form.component.html',
  styleUrl: './course-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CourseFormComponent implements OnChanges {
  private readonly fb = inject(FormBuilder);

  readonly heading = input('Add Course');
  readonly submitLabel = input('Save Course');
  readonly showMemberSelect = input(false);
  readonly templateOnly = input(false);
  readonly initialTemplate = input<CourseTemplate | null>(null);
  readonly defaultUserId = input('');
  readonly members = input<User[]>([]);
  readonly skills = input<SkillDefinition[]>([]);
  readonly templates = input<CourseTemplate[]>([]);
  readonly saving = input(false);

  readonly submitCourse = output<CreateCourseRequest>();
  readonly saveTemplate = output<Omit<CourseTemplate, 'id'>>();

  readonly selectedSkillIds = signal<Set<string>>(new Set());
  readonly selectedTemplateId = signal('');
  readonly saveAsTemplate = signal(false);

  readonly form = this.fb.nonNullable.group({
    userId: [''],
    title: ['', [Validators.required, Validators.minLength(3)]],
    category: ['Frontend', [Validators.required]],
    dueDate: ['', [Validators.required, futureOrTodayDateValidator()]],
    chapters: this.fb.array<FormGroup>([this.createChapterGroup()]),
  });

  get chapters(): FormArray<FormGroup> {
    return this.form.controls.chapters;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if ('defaultUserId' in changes) {
      const defId = this.defaultUserId();
      if (defId && !this.form.controls.userId.value) {
        this.form.patchValue({ userId: defId });
      }
    }

    if ('templateOnly' in changes) {
      const dueCtrl = this.form.controls.dueDate;
      if (this.templateOnly()) {
        dueCtrl.clearValidators();
      } else {
        dueCtrl.setValidators([Validators.required, futureOrTodayDateValidator()]);
      }
      dueCtrl.updateValueAndValidity({ emitEvent: false });
    }

    if ('initialTemplate' in changes) {
      const tpl = this.initialTemplate();
      if (tpl) {
        this.applyTemplate(tpl);
      } else {
        this.resetToBlank();
      }
    }
  }

  onTemplateSelect(event: Event): void {
    const id = (event.target as HTMLSelectElement).value;
    this.selectedTemplateId.set(id);
    if (!id) {
      this.resetToBlank();
      return;
    }

    const tpl = this.templates().find((t) => t.id === id);
    if (tpl) {
      this.applyTemplate(tpl);
    }
  }

  private applyTemplate(tpl: CourseTemplate): void {
    this.form.patchValue({ title: tpl.title, category: tpl.category });
    this.selectedSkillIds.set(new Set(tpl.skillIds));
    this.chapters.clear();
    for (const ch of tpl.chapters) {
      this.chapters.push(
        this.fb.group({
          title: [ch.title, [Validators.required, Validators.minLength(2)]],
          durationMinutes: [ch.durationMinutes ?? null],
        }),
      );
    }
    this.saveAsTemplate.set(false);
    this.form.markAsUntouched();
  }

  onSaveAsTemplateChange(event: Event): void {
    this.saveAsTemplate.set((event.target as HTMLInputElement).checked);
  }

  addChapter(): void {
    this.chapters.push(this.createChapterGroup());
  }

  removeChapter(index: number): void {
    if (this.chapters.length > 1) {
      this.chapters.removeAt(index);
    }
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const userId = raw.userId || this.defaultUserId();
    if (!this.templateOnly() && !userId) {
      return;
    }

    const chapters = raw.chapters.map((ch) => {
      const title = String(ch['title'] ?? '').trim();
      const mins = Number(ch['durationMinutes']);
      return Number.isFinite(mins) && mins > 0
        ? { title, durationMinutes: Math.round(mins) }
        : { title };
    });

    if (this.templateOnly()) {
      this.saveTemplate.emit({
        title: raw.title,
        category: raw.category,
        skillIds: Array.from(this.selectedSkillIds()),
        chapters,
      });
      return;
    }

    const payload: CreateCourseRequest = {
      userId,
      title: raw.title,
      category: raw.category,
      skillIds: Array.from(this.selectedSkillIds()),
      chapters,
      dueDate: raw.dueDate,
    };

    if (this.saveAsTemplate()) {
      this.saveTemplate.emit({
        title: payload.title,
        category: payload.category,
        skillIds: payload.skillIds,
        chapters: payload.chapters,
      });
    }

    this.submitCourse.emit(payload);
  }

  private resetToBlank(): void {
    this.form.reset({
      userId: this.defaultUserId(),
      title: '',
      category: 'Frontend',
      dueDate: '',
    });
    this.selectedSkillIds.set(new Set());
    this.selectedTemplateId.set('');
    this.saveAsTemplate.set(false);
    this.chapters.clear();
    this.chapters.push(this.createChapterGroup());
  }

  private createChapterGroup(): FormGroup {
    return this.fb.group({
      title: ['', [Validators.required, Validators.minLength(2)]],
      durationMinutes: [null as number | null],
    });
  }
}
