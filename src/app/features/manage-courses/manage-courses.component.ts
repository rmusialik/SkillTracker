import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { forkJoin } from 'rxjs';
import { getErrorMessage } from '../../core/models/api-error';
import { CourseTemplate } from '../../core/models/course.model';
import { CourseService } from '../../core/services/course.service';
import { NotificationService } from '../../core/services/notification.service';
import { SkillsService } from '../../core/services/skills.service';
import { CourseFormComponent } from '../../shared/components/course-form/course-form.component';
import { SearchInputComponent } from '../../shared/components/search-input/search-input.component';

@Component({
  selector: 'app-manage-courses',
  imports: [CourseFormComponent, SearchInputComponent],
  templateUrl: './manage-courses.component.html',
  styleUrl: './manage-courses.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ManageCoursesComponent implements OnInit {
  private readonly courseService = inject(CourseService);
  protected readonly skillsService = inject(SkillsService);
  private readonly notifications = inject(NotificationService);

  readonly loading = signal(true);
  readonly showForm = signal(false);
  readonly saving = signal(false);
  readonly editingTemplate = signal<CourseTemplate | null>(null);
  readonly query = signal('');

  readonly filteredTemplates = computed(() => {
    const q = this.query().trim().toLowerCase();
    const list = this.courseService.templates();
    if (!q) {
      return list;
    }
    return list.filter(
      (t) => t.title.toLowerCase().includes(q) || t.category.toLowerCase().includes(q),
    );
  });

  ngOnInit(): void {
    forkJoin([this.courseService.loadTemplates(), this.skillsService.loadSkills()]).subscribe({
      next: () => this.loading.set(false),
      error: (err: unknown) => {
        this.loading.set(false);
        this.notifications.showError(getErrorMessage(err, 'Could not load course catalog.'));
      },
    });
  }

  startNew(): void {
    if (this.showForm() && !this.editingTemplate()) {
      this.showForm.set(false);
      return;
    }
    this.editingTemplate.set(null);
    this.showForm.set(true);
  }

  startEdit(tpl: CourseTemplate): void {
    this.editingTemplate.set({
      ...tpl,
      skillIds: [...tpl.skillIds],
      chapters: tpl.chapters.map((ch) => ({ ...ch })),
    });
    this.showForm.set(true);
  }

  cancelEdit(): void {
    this.editingTemplate.set(null);
    this.showForm.set(false);
  }

  onSaveTemplate(payload: Omit<CourseTemplate, 'id'>): void {
    if (this.saving()) {
      return;
    }
    this.saving.set(true);
    const editing = this.editingTemplate();
    const req$ = editing
      ? this.courseService.updateTemplate(editing.id, payload)
      : this.courseService.saveTemplate(payload);

    req$.subscribe({
      next: () => {
        this.saving.set(false);
        this.editingTemplate.set(null);
        this.showForm.set(false);
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.notifications.showError(getErrorMessage(err, 'Could not save course template.'));
      },
    });
  }

  onDelete(id: string): void {
    this.courseService.deleteTemplate(id).subscribe({
      next: () => {
        if (this.editingTemplate()?.id === id) {
          this.editingTemplate.set(null);
          this.showForm.set(false);
        }
      },
      error: (err: unknown) =>
        this.notifications.showError(getErrorMessage(err, 'Could not delete course template.')),
    });
  }
}
