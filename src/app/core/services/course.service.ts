import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import {
  Course,
  CourseChapter,
  CourseTemplate,
  CreateCourseRequest,
  UpdateCourseRequest,
} from '../models/course.model';

@Injectable({ providedIn: 'root' })
export class CourseService {
  private readonly http = inject(HttpClient);

  private readonly _myCourses = signal<Course[]>([]);
  private readonly _teamCourses = signal<Course[]>([]);
  private readonly _templates = signal<CourseTemplate[]>([]);

  readonly myCourses = this._myCourses.asReadonly();
  readonly teamCourses = this._teamCourses.asReadonly();
  readonly templates = this._templates.asReadonly();

  loadMyCourses(): Observable<Course[]> {
    return this.http
      .get<Course[]>('/api/courses')
      .pipe(tap((courses) => this._myCourses.set(courses)));
  }

  loadTeamCourses(): Observable<Course[]> {
    const params = new HttpParams().set('scope', 'team');
    return this.http
      .get<Course[]>('/api/courses', { params })
      .pipe(tap((courses) => this._teamCourses.set(courses)));
  }

  addCourse(payload: CreateCourseRequest, scope: 'mine' | 'team' = 'mine'): Observable<Course> {
    return this.http.post<Course>('/api/courses', payload).pipe(
      tap((created) => {
        if (scope === 'mine') {
          this._myCourses.update((list) => [created, ...list]);
        } else {
          this._teamCourses.update((list) => [created, ...list]);
        }
      }),
    );
  }

  updateCourseChapters(courseId: string, chapters: CourseChapter[]): Observable<Course> {
    const body: UpdateCourseRequest = { chapters };
    return this.http.patch<Course>(`/api/courses/${courseId}`, body).pipe(
      tap((updated) => {
        this._myCourses.update((list) =>
          list.map((course) => (course.id === courseId ? updated : course)),
        );
        this._teamCourses.update((list) =>
          list.map((course) => (course.id === courseId ? updated : course)),
        );
      }),
    );
  }

  loadTemplates(): Observable<CourseTemplate[]> {
    return this.http
      .get<CourseTemplate[]>('/api/course-templates')
      .pipe(tap((list) => this._templates.set(list)));
  }

  saveTemplate(payload: Omit<CourseTemplate, 'id'>): Observable<CourseTemplate> {
    return this.http
      .post<CourseTemplate>('/api/course-templates', payload)
      .pipe(tap((created) => this._templates.update((list) => [...list, created])));
  }

  updateTemplate(id: string, payload: Omit<CourseTemplate, 'id'>): Observable<CourseTemplate> {
    return this.http
      .patch<CourseTemplate>(`/api/course-templates/${id}`, payload)
      .pipe(
        tap((updated) =>
          this._templates.update((list) => list.map((t) => (t.id === id ? updated : t))),
        ),
      );
  }

  deleteTemplate(id: string): Observable<void> {
    return this.http
      .delete<void>(`/api/course-templates/${id}`)
      .pipe(tap(() => this._templates.update((list) => list.filter((t) => t.id !== id))));
  }

  reset(): void {
    this._myCourses.set([]);
    this._teamCourses.set([]);
    this._templates.set([]);
  }
}
