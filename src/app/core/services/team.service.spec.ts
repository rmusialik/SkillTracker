import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { User } from '../models/user.model';
import { TeamService } from './team.service';

describe('TeamService', () => {
  let service: TeamService;
  let httpMock: HttpTestingController;

  const sampleUsers: User[] = [
    {
      id: 'u-1',
      name: 'Alex Rivera',
      email: 'alex@company.dev',
      role: 'manager',
      title: 'Lead',
    },
    {
      id: 'u-2',
      name: 'Sam Lee',
      email: 'sam@company.dev',
      role: 'member',
      title: 'Frontend Engineer',
    },
  ];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(TeamService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('starts with an empty members signal', () => {
    expect(service.members()).toEqual([]);
  });

  it('fetches team members from GET /api/users and updates members signal', () => {
    let result: User[] | undefined;
    service.loadMembers().subscribe((users) => {
      result = users;
    });

    const req = httpMock.expectOne('/api/users');
    expect(req.request.method).toBe('GET');
    req.flush(sampleUsers);

    expect(result).toEqual(sampleUsers);
    expect(service.members()).toEqual(sampleUsers);
  });

  it('propagates HTTP error without overwriting existing members', () => {
    service.loadMembers().subscribe();
    httpMock.expectOne('/api/users').flush([sampleUsers[0]]);

    let errorStatus: number | undefined;
    service.loadMembers().subscribe({
      error: (err: { status?: number }) => {
        errorStatus = err.status;
      },
    });

    const req = httpMock.expectOne('/api/users');
    req.flush({ message: 'Server error' }, { status: 500, statusText: 'Server Error' });

    expect(errorStatus).toBe(500);
    expect(service.members()).toEqual([sampleUsers[0]]);
  });
});
