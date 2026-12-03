import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ApiError } from '../../core/models/api-error';
import { Course } from '../../core/models/course.model';
import { AuthService } from '../../core/services/auth.service';
import { CourseService } from '../../core/services/course.service';
import { NotificationService } from '../../core/services/notification.service';
import { SkillsService } from '../../core/services/skills.service';
import { MyLearningComponent } from './my-learning.component';

describe('MyLearningComponent', () => {
  const sampleCourses: Course[] = [
    {
      id: 'c-1',
      userId: 'u-1',
      title: 'Angular Signals',
      category: 'Frontend',
      skillIds: ['s-1'],
      chapters: [{ id: 'ch-1', title: 'Intro', durationMinutes: 30, completed: false }],
      status: 'in-progress',
      progressPercent: 50,
      dueDate: '2026-12-30',
    },
    {
      id: 'c-2',
      userId: 'u-1',
      title: 'Docker Basics',
      category: 'DevOps',
      skillIds: [],
      chapters: [{ id: 'ch-2', title: 'Containers', durationMinutes: 20, completed: true }],
      status: 'completed',
      progressPercent: 100,
      dueDate: '2026-12-20',
    },
  ];

  let myCoursesSignal: ReturnType<typeof signal<Course[]>>;
  let courseServiceMock: {
    myCourses: ReturnType<typeof signal<Course[]>>;
    templates: ReturnType<typeof signal<[]>>;
    loadMyCourses: ReturnType<typeof vi.fn>;
    updateCourseChapters: ReturnType<typeof vi.fn>;
    addCourse: ReturnType<typeof vi.fn>;
  };
  let skillsServiceMock: {
    definitions: ReturnType<typeof signal<[]>>;
    skillNameMap: ReturnType<typeof signal<Record<string, string>>>;
    loadSkills: ReturnType<typeof vi.fn>;
  };
  let notificationsMock: {
    showError: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    myCoursesSignal = signal<Course[]>(sampleCourses);
    courseServiceMock = {
      myCourses: myCoursesSignal,
      templates: signal([]),
      loadMyCourses: vi.fn().mockReturnValue(of(sampleCourses)),
      updateCourseChapters: vi.fn().mockReturnValue(of(sampleCourses[0])),
      addCourse: vi.fn().mockReturnValue(of(sampleCourses[0])),
    };
    skillsServiceMock = {
      definitions: signal([]),
      skillNameMap: signal({ 's-1': 'Angular' }),
      loadSkills: vi.fn().mockReturnValue(of({ definitions: [], memberSkills: [], presets: [] })),
    };
    notificationsMock = {
      showError: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [MyLearningComponent],
      providers: [
        {
          provide: AuthService,
          useValue: {
            currentUser: signal({
              id: 'u-1',
              name: 'Alex',
              email: 'alex@company.dev',
              role: 'member',
              title: 'Dev',
            }),
          },
        },
        { provide: CourseService, useValue: courseServiceMock },
        { provide: SkillsService, useValue: skillsServiceMock },
        { provide: NotificationService, useValue: notificationsMock },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('loads courses and skills on init and computes summary stats', () => {
    const fixture = TestBed.createComponent(MyLearningComponent);
    fixture.detectChanges();

    expect(courseServiceMock.loadMyCourses).toHaveBeenCalledTimes(1);
    expect(skillsServiceMock.loadSkills).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.loading()).toBe(false);
    expect(fixture.componentInstance.error()).toBeNull();
    expect(fixture.componentInstance.stats()).toEqual({ total: 2, inProgress: 1, completed: 1 });
  });

  it('sets error state on failed load and clears it on retry', () => {
    courseServiceMock.loadMyCourses.mockReturnValueOnce(
      throwError(() => new ApiError('Database unavailable', 500)),
    );

    const fixture = TestBed.createComponent(MyLearningComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.loading()).toBe(false);
    expect(fixture.componentInstance.error()).toBe('Database unavailable');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Database unavailable');

    courseServiceMock.loadMyCourses.mockReturnValueOnce(of(sampleCourses));
    fixture.componentInstance.loadCourses();
    fixture.detectChanges();

    expect(fixture.componentInstance.error()).toBeNull();
    expect(fixture.componentInstance.filteredCourses()).toHaveLength(2);
  });

  it('filters courses by statusFilter and debounced searchControl', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(MyLearningComponent);
    fixture.detectChanges();

    fixture.componentInstance.statusFilter.set('completed');
    expect(fixture.componentInstance.filteredCourses().map((c) => c.id)).toEqual(['c-2']);

    fixture.componentInstance.statusFilter.set('all');
    fixture.componentInstance.searchControl.setValue('devops');
    vi.advanceTimersByTime(200);

    expect(fixture.componentInstance.filteredCourses().map((c) => c.id)).toEqual(['c-2']);
  });

  it('serializes chapter updates with concatMap and continues after an individual failure', () => {
    const first$ = new Subject<Course>();
    const second$ = new Subject<Course>();
    courseServiceMock.updateCourseChapters.mockReturnValueOnce(first$).mockReturnValueOnce(second$);

    const fixture = TestBed.createComponent(MyLearningComponent);
    fixture.detectChanges();

    const ch1 = [{ id: 'ch-1', title: 'Intro', durationMinutes: 30, completed: true }];
    const ch2 = [{ id: 'ch-2', title: 'Containers', durationMinutes: 20, completed: false }];

    fixture.componentInstance.onChapterToggle('c-1', { chapterId: 'ch-1', completed: true });
    fixture.componentInstance.onChapterToggle('c-2', { chapterId: 'ch-2', completed: false });

    expect(courseServiceMock.updateCourseChapters).toHaveBeenCalledTimes(1);
    expect(courseServiceMock.updateCourseChapters).toHaveBeenCalledWith('c-1', ch1);

    first$.error(new ApiError('Chapter save failed', 500));

    expect(notificationsMock.showError).toHaveBeenCalledWith('Chapter save failed');
    expect(courseServiceMock.updateCourseChapters).toHaveBeenCalledTimes(2);
    expect(courseServiceMock.updateCourseChapters).toHaveBeenLastCalledWith('c-2', ch2);

    second$.next(sampleCourses[1]);
    second$.complete();
  });

  it('closes add form on successful addCourse and shows error toast without closing on failure', () => {
    const fixture = TestBed.createComponent(MyLearningComponent);
    fixture.detectChanges();

    const payload = {
      userId: 'u-1',
      title: 'New Course',
      category: 'Frontend',
      skillIds: [],
      chapters: [{ title: 'Intro' }],
      dueDate: '2099-12-31',
    };

    fixture.componentInstance.showAddForm.set(true);
    courseServiceMock.addCourse.mockReturnValueOnce(
      throwError(() => new ApiError('Invalid due date', 400)),
    );

    fixture.componentInstance.onAddCourse(payload);

    expect(fixture.componentInstance.isSaving()).toBe(false);
    expect(fixture.componentInstance.showAddForm()).toBe(true);
    expect(notificationsMock.showError).toHaveBeenCalledWith('Invalid due date');

    courseServiceMock.addCourse.mockReturnValueOnce(of(sampleCourses[0]));
    fixture.componentInstance.onAddCourse(payload);

    expect(fixture.componentInstance.isSaving()).toBe(false);
    expect(fixture.componentInstance.showAddForm()).toBe(false);
  });
});
