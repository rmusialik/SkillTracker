import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { User } from '../models/user.model';

@Injectable({ providedIn: 'root' })
export class TeamService {
  private readonly http = inject(HttpClient);

  readonly members = signal<User[]>([]);

  loadMembers(): Observable<User[]> {
    return this.http.get<User[]>('/api/users').pipe(tap((users) => this.members.set(users)));
  }

  reset(): void {
    this.members.set([]);
  }
}
