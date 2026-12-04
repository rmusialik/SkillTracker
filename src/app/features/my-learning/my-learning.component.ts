import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
  catchError,
  concatMap,
  debounceTime,
  distinctUntilChanged,
  EMPTY,
  forkJoin,
  Subject,
} from 'rxjs';
import { getErrorMessage } from '../../core/models/api-error';
import { CourseStatus, CreateCourseRequest } from '../../core/models/course.model';
import { AuthService } from '../../core/services/auth.service';
import { CourseService } from '../../core/services/course.service';
import { NotificationService } from '../../core/services/notification.service';
import { SkillsService } from '../../core/services/skills.service';
import { CourseCardComponent } from '../../shared/components/course-card/course-card.component';
import { CourseFormComponent } from '../../shared/components/course-form/course-form.component';

type StatusFilter = 'all' | CourseStatus;

@Component({
  selector: 'app-my-learning',
  imports: [ReactiveFormsModule, CourseCardComponent, CourseFormComponent],
  templateUrl: './my-learning.component.html',
  styleUrl: './my-learning.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyLearningComponent implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly courseService = inject(CourseService);
  protected readonly skillsService = inject(SkillsService);
  private readonly notifications = inject(NotificationService);

  private readonly chapterToggles$ = new Subject<{
    courseId: string;
    chapterId: string;
    completed: boolean;
  }>();

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly showAddForm = signal(false);
  readonly isSaving = signal(false);
  readonly statusFilter = signal<StatusFilter>('all');

  readonly searchControl = new FormControl('', { nonNullable: true });
  private readonly searchTerm = toSignal(
    this.searchControl.valueChanges.pipe(debounceTime(200), distinctUntilChanged()),
    { initialValue: '' },
  );

  readonly filteredCourses = computed(() => {
    const courses = this.courseService.myCourses();
    const status = this.statusFilter();
    const query = this.searchTerm().trim().toLowerCase();

    return courses.filter((course) => {
      const matchesStatus = status === 'all' || course.status === status;
      const matchesQuery =
        !query ||
        course.title.toLowerCase().includes(query) ||
        course.category.toLowerCase().includes(query);
      return matchesStatus && matchesQuery;
    });
  });

  readonly stats = computed(() => {
    const courses = this.courseService.myCourses();
    return {
      total: courses.length,
      inProgress: courses.filter((c) => c.status === 'in-progress').length,
      completed: courses.filter((c) => c.status === 'completed').length,
    };
  });

  constructor() {
    // Queue chapter toggles in order and read latest course state inside concatMap to avoid lost updates
    this.chapterToggles$
      .pipe(
        concatMap(({ courseId, chapterId, completed }) => {
          const current = this.courseService.myCourses().find((c) => c.id === courseId);
          if (!current) {
            return EMPTY;
          }
          const chapters = current.chapters.map((ch) =>
            ch.id === chapterId ? { ...ch, completed } : ch,
          );
          return this.courseService.updateCourseChapters(courseId, chapters).pipe(
            catchError((err: unknown) => {
              this.notifications.showError(
                getErrorMessage(err, 'Could not update chapter progress.'),
              );
              return EMPTY;
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  ngOnInit(): void {
    this.loadCourses();
  }

  loadCourses(): void {
    this.loading.set(true);
    this.error.set(null);
    forkJoin([this.courseService.loadMyCourses(), this.skillsService.loadSkills()]).subscribe({
      next: () => this.loading.set(false),
      error: (err: unknown) => {
        this.loading.set(false);
        this.error.set(getErrorMessage(err, 'Could not load your courses. Please try again.'));
      },
    });
  }

  onChapterToggle(courseId: string, event: { chapterId: string; completed: boolean }): void {
    this.chapterToggles$.next({ courseId, ...event });
  }

  onAddCourse(payload: CreateCourseRequest): void {
    if (this.isSaving()) {
      return;
    }
    this.isSaving.set(true);
    this.courseService.addCourse(payload, 'mine').subscribe({
      next: () => {
        this.isSaving.set(false);
        this.showAddForm.set(false);
      },
      error: (err: unknown) => {
        this.isSaving.set(false);
        this.notifications.showError(getErrorMessage(err, 'Could not add course.'));
      },
    });
  }
}
