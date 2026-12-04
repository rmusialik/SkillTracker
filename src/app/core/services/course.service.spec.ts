import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Course, CourseTemplate, CreateCourseRequest } from '../models/course.model';
import { CourseService } from './course.service';

describe('CourseService', () => {
  let service: CourseService;
  let httpMock: HttpTestingController;

  const baseCourse: Course = {
    id: 'c-1',
    userId: 'u-2',
    title: 'Angular Signals',
    category: 'Frontend',
    skillIds: ['s-angular'],
    chapters: [{ id: 'ch-1', title: 'Intro', durationMinutes: 30, completed: false }],
    status: 'not-started',
    progressPercent: 0,
    dueDate: '2026-12-30',
  };

  const baseTemplate: CourseTemplate = {
    id: 'tpl-1',
    title: 'RxJS Deep Dive',
    category: 'Frontend',
    skillIds: ['s-rxjs'],
    chapters: [{ title: 'Observables', durationMinutes: 45 }],
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CourseService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads personal courses from GET /api/courses and sets myCourses', () => {
    service.loadMyCourses().subscribe();

    const req = httpMock.expectOne('/api/courses');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.has('scope')).toBe(false);
    req.flush([baseCourse]);

    expect(service.myCourses()).toEqual([baseCourse]);
  });

  it('loads team courses from GET /api/courses?scope=team and sets teamCourses', () => {
    service.loadTeamCourses().subscribe();

    const req = httpMock.expectOne(
      (r) => r.url === '/api/courses' && r.params.get('scope') === 'team',
    );
    expect(req.request.method).toBe('GET');
    req.flush([baseCourse]);

    expect(service.teamCourses()).toEqual([baseCourse]);
  });

  it('prepends created course to myCourses when scope is mine', () => {
    service.loadMyCourses().subscribe();
    httpMock.expectOne('/api/courses').flush([baseCourse]);
    const payload: CreateCourseRequest = {
      userId: 'u-2',
      title: 'TypeScript',
      category: 'Frontend',
      skillIds: [],
      chapters: [{ title: 'Types' }],
      dueDate: '2026-12-31',
    };
    const created: Course = { ...baseCourse, id: 'c-2', title: 'TypeScript' };

    service.addCourse(payload, 'mine').subscribe();

    const req = httpMock.expectOne('/api/courses');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush(created);

    expect(service.myCourses()).toEqual([created, baseCourse]);
    expect(service.teamCourses()).toEqual([]);
  });

  it('prepends created course to teamCourses when scope is team', () => {
    service.loadTeamCourses().subscribe();
    httpMock.expectOne('/api/courses?scope=team').flush([baseCourse]);
    const payload: CreateCourseRequest = {
      userId: 'u-3',
      title: 'Docker',
      category: 'DevOps',
      skillIds: [],
      chapters: [{ title: 'Containers' }],
      dueDate: '2026-12-31',
    };
    const created: Course = { ...baseCourse, id: 'c-3', userId: 'u-3', title: 'Docker' };

    service.addCourse(payload, 'team').subscribe();

    const req = httpMock.expectOne('/api/courses');
    expect(req.request.method).toBe('POST');
    req.flush(created);

    expect(service.teamCourses()).toEqual([created, baseCourse]);
    expect(service.myCourses()).toEqual([]);
  });

  it('patches course chapters and updates matching course in both myCourses and teamCourses', () => {
    const otherCourse: Course = { ...baseCourse, id: 'c-99', title: 'Other' };
    service.loadMyCourses().subscribe();
    httpMock.expectOne('/api/courses').flush([baseCourse, otherCourse]);
    service.loadTeamCourses().subscribe();
    httpMock.expectOne('/api/courses?scope=team').flush([baseCourse]);

    const updatedChapters = [{ id: 'ch-1', title: 'Intro', durationMinutes: 30, completed: true }];
    const updatedCourse: Course = {
      ...baseCourse,
      chapters: updatedChapters,
      status: 'completed',
      progressPercent: 100,
    };

    service.updateCourseChapters('c-1', updatedChapters).subscribe();

    const req = httpMock.expectOne('/api/courses/c-1');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ chapters: updatedChapters });
    req.flush(updatedCourse);

    expect(service.myCourses()).toEqual([updatedCourse, otherCourse]);
    expect(service.teamCourses()).toEqual([updatedCourse]);
  });

  it('loads course templates from GET /api/course-templates', () => {
    service.loadTemplates().subscribe();

    const req = httpMock.expectOne('/api/course-templates');
    expect(req.request.method).toBe('GET');
    req.flush([baseTemplate]);

    expect(service.templates()).toEqual([baseTemplate]);
  });

  it('saves a new template and appends it to templates signal', () => {
    service.loadTemplates().subscribe();
    httpMock.expectOne('/api/course-templates').flush([baseTemplate]);
    const payload: Omit<CourseTemplate, 'id'> = {
      title: 'Testing',
      category: 'QA',
      skillIds: [],
      chapters: [{ title: 'Vitest' }],
    };
    const created: CourseTemplate = { id: 'tpl-2', ...payload };

    service.saveTemplate(payload).subscribe();

    const req = httpMock.expectOne('/api/course-templates');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush(created);

    expect(service.templates()).toEqual([baseTemplate, created]);
  });

  it('updates an existing template in place via PATCH /api/course-templates/:id', () => {
    const secondTemplate: CourseTemplate = { ...baseTemplate, id: 'tpl-2', title: 'Keep' };
    service.loadTemplates().subscribe();
    httpMock.expectOne('/api/course-templates').flush([baseTemplate, secondTemplate]);

    const updated: CourseTemplate = { ...baseTemplate, title: 'RxJS Updated' };
    service
      .updateTemplate('tpl-1', {
        title: 'RxJS Updated',
        category: baseTemplate.category,
        skillIds: baseTemplate.skillIds,
        chapters: baseTemplate.chapters,
      })
      .subscribe();

    const req = httpMock.expectOne('/api/course-templates/tpl-1');
    expect(req.request.method).toBe('PATCH');
    req.flush(updated);

    expect(service.templates()).toEqual([updated, secondTemplate]);
  });

  it('deletes a template via DELETE /api/course-templates/:id and removes it from templates', () => {
    const secondTemplate: CourseTemplate = { ...baseTemplate, id: 'tpl-2', title: 'Keep' };
    service.loadTemplates().subscribe();
    httpMock.expectOne('/api/course-templates').flush([baseTemplate, secondTemplate]);

    service.deleteTemplate('tpl-1').subscribe();

    const req = httpMock.expectOne('/api/course-templates/tpl-1');
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(service.templates()).toEqual([secondTemplate]);
  });

  it('clears myCourses, teamCourses, and templates on reset', () => {
    service.loadMyCourses().subscribe();
    httpMock.expectOne('/api/courses').flush([baseCourse]);
    service.loadTeamCourses().subscribe();
    httpMock.expectOne('/api/courses?scope=team').flush([baseCourse]);
    service.loadTemplates().subscribe();
    httpMock.expectOne('/api/course-templates').flush([baseTemplate]);

    service.reset();

    expect(service.myCourses()).toEqual([]);
    expect(service.teamCourses()).toEqual([]);
    expect(service.templates()).toEqual([]);
  });
});
