import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ApiError } from '../../core/models/api-error';
import { CourseTemplate } from '../../core/models/course.model';
import { CourseService } from '../../core/services/course.service';
import { NotificationService } from '../../core/services/notification.service';
import { SkillsService } from '../../core/services/skills.service';
import { ManageCoursesComponent } from './manage-courses.component';

describe('ManageCoursesComponent', () => {
  const templates: CourseTemplate[] = [
    {
      id: 'tpl-1',
      title: 'Angular Architecture',
      category: 'Frontend',
      skillIds: ['s-1'],
      chapters: [{ title: 'Signals', durationMinutes: 30 }],
    },
    {
      id: 'tpl-2',
      title: 'Docker Fundamentals',
      category: 'DevOps',
      skillIds: [],
      chapters: [{ title: 'Images', durationMinutes: 25 }],
    },
  ];

  let courseServiceMock: {
    templates: ReturnType<typeof signal<CourseTemplate[]>>;
    loadTemplates: ReturnType<typeof vi.fn>;
    saveTemplate: ReturnType<typeof vi.fn>;
    updateTemplate: ReturnType<typeof vi.fn>;
    deleteTemplate: ReturnType<typeof vi.fn>;
  };
  let skillsServiceMock: {
    definitions: ReturnType<typeof signal<[]>>;
    skillNameMap: ReturnType<typeof signal<Record<string, string>>>;
    loadSkills: ReturnType<typeof vi.fn>;
  };
  let notificationsMock: { showError: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    courseServiceMock = {
      templates: signal(templates),
      loadTemplates: vi.fn().mockReturnValue(of(templates)),
      saveTemplate: vi.fn().mockReturnValue(of(templates[0])),
      updateTemplate: vi.fn().mockReturnValue(of(templates[0])),
      deleteTemplate: vi.fn().mockReturnValue(of(void 0)),
    };
    skillsServiceMock = {
      definitions: signal([]),
      skillNameMap: signal({ 's-1': 'Angular' }),
      loadSkills: vi.fn().mockReturnValue(of({ definitions: [], memberSkills: [], presets: [] })),
    };
    notificationsMock = { showError: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [ManageCoursesComponent],
      providers: [
        { provide: CourseService, useValue: courseServiceMock },
        { provide: SkillsService, useValue: skillsServiceMock },
        { provide: NotificationService, useValue: notificationsMock },
      ],
    }).compileComponents();
  });

  it('loads templates and skills on init and surfaces errors via toast', () => {
    courseServiceMock.loadTemplates.mockReturnValueOnce(
      throwError(() => new ApiError('Templates unavailable', 500)),
    );

    const fixture = TestBed.createComponent(ManageCoursesComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.loading()).toBe(false);
    expect(notificationsMock.showError).toHaveBeenCalledWith('Templates unavailable');
  });

  it('filters templates by title or category', () => {
    const fixture = TestBed.createComponent(ManageCoursesComponent);
    fixture.detectChanges();

    fixture.componentInstance.query.set('devops');
    expect(fixture.componentInstance.filteredTemplates().map((t) => t.id)).toEqual(['tpl-2']);
  });

  it('toggles create form on startNew and populates editingTemplate on startEdit', () => {
    const fixture = TestBed.createComponent(ManageCoursesComponent);
    fixture.detectChanges();

    fixture.componentInstance.startNew();
    expect(fixture.componentInstance.showForm()).toBe(true);
    expect(fixture.componentInstance.editingTemplate()).toBeNull();

    fixture.componentInstance.startNew();
    expect(fixture.componentInstance.showForm()).toBe(false);

    fixture.componentInstance.startEdit(templates[1]);
    expect(fixture.componentInstance.showForm()).toBe(true);
    expect(fixture.componentInstance.editingTemplate()).toEqual(templates[1]);
  });

  it('calls saveTemplate when creating and updateTemplate when editing', () => {
    const fixture = TestBed.createComponent(ManageCoursesComponent);
    fixture.detectChanges();

    const payload = {
      title: 'New Template',
      category: 'Frontend',
      skillIds: [],
      chapters: [{ title: 'Intro' }],
    };

    fixture.componentInstance.startNew();
    fixture.componentInstance.onSaveTemplate(payload);
    expect(courseServiceMock.saveTemplate).toHaveBeenCalledWith(payload);
    expect(fixture.componentInstance.showForm()).toBe(false);

    fixture.componentInstance.startEdit(templates[0]);
    fixture.componentInstance.onSaveTemplate(payload);
    expect(courseServiceMock.updateTemplate).toHaveBeenCalledWith('tpl-1', payload);
    expect(fixture.componentInstance.editingTemplate()).toBeNull();
  });

  it('keeps form open and shows error toast when saving a template fails', () => {
    const fixture = TestBed.createComponent(ManageCoursesComponent);
    fixture.detectChanges();

    fixture.componentInstance.startNew();
    courseServiceMock.saveTemplate.mockReturnValueOnce(
      throwError(() => new ApiError('Save failed', 400)),
    );

    fixture.componentInstance.onSaveTemplate({
      title: 'Bad',
      category: 'Frontend',
      skillIds: [],
      chapters: [{ title: 'Intro' }],
    });

    expect(fixture.componentInstance.saving()).toBe(false);
    expect(fixture.componentInstance.showForm()).toBe(true);
    expect(notificationsMock.showError).toHaveBeenCalledWith('Save failed');
  });

  it('calls deleteTemplate and shows error toast on failure', () => {
    const fixture = TestBed.createComponent(ManageCoursesComponent);
    fixture.detectChanges();

    courseServiceMock.deleteTemplate.mockReturnValueOnce(
      throwError(() => new ApiError('Delete failed', 404)),
    );

    fixture.componentInstance.onDelete('tpl-1');

    expect(courseServiceMock.deleteTemplate).toHaveBeenCalledWith('tpl-1');
    expect(notificationsMock.showError).toHaveBeenCalledWith('Delete failed');
  });
});
