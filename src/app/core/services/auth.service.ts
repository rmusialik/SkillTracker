import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, EMPTY, map, Observable, of, tap } from 'rxjs';
import { LoginRequest, LoginResponse, SessionResponse, User } from '../models/user.model';
import { CourseService } from './course.service';
import { SkillsService } from './skills.service';
import { TeamService } from './team.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly courseService = inject(CourseService);
  private readonly skillsService = inject(SkillsService);
  private readonly teamService = inject(TeamService);

  private readonly _currentUser = signal<User | null>(null);

  readonly currentUser = this._currentUser.asReadonly();
  readonly isAuthenticated = computed(() => this._currentUser() !== null);
  readonly isManager = computed(() => this._currentUser()?.role === 'manager');

  restoreSession(): Observable<User | null> {
    if (!isPlatformBrowser(this.platformId)) {
      return of(null);
    }
    return this.http.get<SessionResponse>('/api/auth/session', { withCredentials: true }).pipe(
      tap((response) => this._currentUser.set(response.user)),
      map((response) => response.user),
      catchError(() => {
        this._currentUser.set(null);
        return of(null);
      }),
    );
  }

  login(credentials: LoginRequest): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>('/api/auth/login', credentials, { withCredentials: true })
      .pipe(tap((response) => this._currentUser.set(response.user)));
  }

  logout(notifyServer = true): void {
    this._currentUser.set(null);
    this.courseService.reset();
    this.skillsService.reset();
    this.teamService.reset();
    if (notifyServer && isPlatformBrowser(this.platformId)) {
      this.http
        .post<void>('/api/auth/logout', {}, { withCredentials: true })
        .pipe(catchError(() => EMPTY))
        .subscribe();
    }
    void this.router.navigate(['/login']);
  }
}
