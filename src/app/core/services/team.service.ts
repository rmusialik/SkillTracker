import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { User } from '../models/user.model';

@Injectable({ providedIn: 'root' })
export class TeamService {
  private readonly http = inject(HttpClient);

  private readonly _members = signal<User[]>([]);

  readonly members = this._members.asReadonly();

  loadMembers(): Observable<User[]> {
    return this.http.get<User[]>('/api/users').pipe(tap((users) => this._members.set(users)));
  }

  reset(): void {
    this._members.set([]);
  }
}
