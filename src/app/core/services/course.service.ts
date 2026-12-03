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

  readonly myCourses = signal<Course[]>([]);
  readonly teamCourses = signal<Course[]>([]);
  readonly templates = signal<CourseTemplate[]>([]);

  loadMyCourses(): Observable<Course[]> {
    return this.http
      .get<Course[]>('/api/courses')
      .pipe(tap((courses) => this.myCourses.set(courses)));
  }

  loadTeamCourses(): Observable<Course[]> {
    const params = new HttpParams().set('scope', 'team');
    return this.http
      .get<Course[]>('/api/courses', { params })
      .pipe(tap((courses) => this.teamCourses.set(courses)));
  }

  addCourse(payload: CreateCourseRequest, scope: 'mine' | 'team' = 'mine'): Observable<Course> {
    return this.http.post<Course>('/api/courses', payload).pipe(
      tap((created) => {
        if (scope === 'mine') {
          this.myCourses.update((list) => [created, ...list]);
        } else {
          this.teamCourses.update((list) => [created, ...list]);
        }
      }),
    );
  }

  updateCourseChapters(courseId: string, chapters: CourseChapter[]): Observable<Course> {
    const body: UpdateCourseRequest = { chapters };
    return this.http.patch<Course>(`/api/courses/${courseId}`, body).pipe(
      tap((updated) => {
        this.myCourses.update((list) =>
          list.map((course) => (course.id === courseId ? updated : course)),
        );
        this.teamCourses.update((list) =>
          list.map((course) => (course.id === courseId ? updated : course)),
        );
      }),
    );
  }

  loadTemplates(): Observable<CourseTemplate[]> {
    return this.http
      .get<CourseTemplate[]>('/api/course-templates')
      .pipe(tap((list) => this.templates.set(list)));
  }

  saveTemplate(payload: Omit<CourseTemplate, 'id'>): Observable<CourseTemplate> {
    return this.http
      .post<CourseTemplate>('/api/course-templates', payload)
      .pipe(tap((created) => this.templates.update((list) => [...list, created])));
  }

  updateTemplate(id: string, payload: Omit<CourseTemplate, 'id'>): Observable<CourseTemplate> {
    return this.http
      .patch<CourseTemplate>(`/api/course-templates/${id}`, payload)
      .pipe(
        tap((updated) =>
          this.templates.update((list) => list.map((t) => (t.id === id ? updated : t))),
        ),
      );
  }

  deleteTemplate(id: string): Observable<void> {
    return this.http
      .delete<void>(`/api/course-templates/${id}`)
      .pipe(tap(() => this.templates.update((list) => list.filter((t) => t.id !== id))));
  }

  reset(): void {
    this.myCourses.set([]);
    this.teamCourses.set([]);
    this.templates.set([]);
  }
}
