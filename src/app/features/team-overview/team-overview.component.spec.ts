import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ApiError } from '../../core/models/api-error';
import { Course, CourseTemplate } from '../../core/models/course.model';
import { User } from '../../core/models/user.model';
import { CourseService } from '../../core/services/course.service';
import { NotificationService } from '../../core/services/notification.service';
import { SkillsService } from '../../core/services/skills.service';
import { TeamService } from '../../core/services/team.service';
import { TeamOverviewComponent } from './team-overview.component';

describe('TeamOverviewComponent', () => {
  const members: User[] = [
    {
      id: 'u-1',
      name: 'Alex Rivera',
      email: 'alex@company.dev',
      role: 'manager',
      title: 'Team Lead',
    },
    {
      id: 'u-2',
      name: 'Sam Lee',
      email: 'sam@company.dev',
      role: 'member',
      title: 'Frontend Engineer',
    },
  ];

  const teamCourses: Course[] = [
    {
      id: 'c-1',
      userId: 'u-2',
      title: 'Angular Signals',
      category: 'Frontend',
      skillIds: ['s-1'],
      chapters: [{ id: 'ch-1', title: 'Intro', completed: true }],
      status: 'completed',
      progressPercent: 100,
      dueDate: '2026-12-30',
    },
    {
      id: 'c-2',
      userId: 'u-2',
      title: 'RxJS Deep Dive',
      category: 'Frontend',
      skillIds: ['s-1'],
      chapters: [{ id: 'ch-2', title: 'Streams', completed: false }],
      status: 'in-progress',
      progressPercent: 50,
      dueDate: '2026-12-31',
    },
  ];

  let queryParams: Record<string, string>;
  let teamServiceMock: {
    members: ReturnType<typeof signal<User[]>>;
    loadMembers: ReturnType<typeof vi.fn>;
  };
  let courseServiceMock: {
    teamCourses: ReturnType<typeof signal<Course[]>>;
    templates: ReturnType<typeof signal<CourseTemplate[]>>;
    loadTeamCourses: ReturnType<typeof vi.fn>;
    loadTemplates: ReturnType<typeof vi.fn>;
    saveTemplate: ReturnType<typeof vi.fn>;
    addCourse: ReturnType<typeof vi.fn>;
  };
  let skillsServiceMock: {
    definitions: ReturnType<typeof signal<[]>>;
    skillNameMap: ReturnType<typeof signal<Record<string, string>>>;
    loadSkills: ReturnType<typeof vi.fn>;
  };
  let notificationsMock: {
    showError: ReturnType<typeof vi.fn>;
    showSuccess: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    queryParams = {};
    teamServiceMock = {
      members: signal(members),
      loadMembers: vi.fn().mockReturnValue(of(members)),
    };
    courseServiceMock = {
      teamCourses: signal(teamCourses),
      templates: signal([]),
      loadTeamCourses: vi.fn().mockReturnValue(of(teamCourses)),
      loadTemplates: vi.fn().mockReturnValue(of([])),
      saveTemplate: vi.fn().mockReturnValue(of({ id: 'tpl-1' })),
      addCourse: vi.fn().mockReturnValue(of(teamCourses[0])),
    };
    skillsServiceMock = {
      definitions: signal([]),
      skillNameMap: signal({ 's-1': 'Angular' }),
      loadSkills: vi.fn().mockReturnValue(of({ definitions: [], memberSkills: [], presets: [] })),
    };
    notificationsMock = {
      showError: vi.fn(),
      showSuccess: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [TeamOverviewComponent],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            get queryParamMap() {
              return of(convertToParamMap(queryParams));
            },
          },
        },
        { provide: TeamService, useValue: teamServiceMock },
        { provide: CourseService, useValue: courseServiceMock },
        { provide: SkillsService, useValue: skillsServiceMock },
        { provide: NotificationService, useValue: notificationsMock },
      ],
    }).compileComponents();
  });

  it('loads members, team courses, templates, and skills on init', () => {
    const fixture = TestBed.createComponent(TeamOverviewComponent);
    fixture.detectChanges();

    expect(teamServiceMock.loadMembers).toHaveBeenCalledTimes(1);
    expect(courseServiceMock.loadTeamCourses).toHaveBeenCalledTimes(1);
    expect(courseServiceMock.loadTemplates).toHaveBeenCalledTimes(1);
    expect(skillsServiceMock.loadSkills).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.loading()).toBe(false);
    expect(fixture.componentInstance.error()).toBeNull();
  });

  it('pre-selects memberId from route query parameters on init', () => {
    queryParams = { memberId: 'u-2' };
    const fixture = TestBed.createComponent(TeamOverviewComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.selectedMemberId()).toBe('u-2');
    expect(fixture.componentInstance.selectedMember()?.name).toBe('Sam Lee');
  });

  it('sets error state on initial load failure and clears it on retry', () => {
    teamServiceMock.loadMembers.mockReturnValueOnce(
      throwError(() => new ApiError('Team load failed', 500)),
    );

    const fixture = TestBed.createComponent(TeamOverviewComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.loading()).toBe(false);
    expect(fixture.componentInstance.error()).toBe('Team load failed');

    teamServiceMock.loadMembers.mockReturnValueOnce(of(members));
    fixture.componentInstance.loadData();
    fixture.detectChanges();

    expect(fixture.componentInstance.error()).toBeNull();
  });

  it('filters team members by name or title', () => {
    const fixture = TestBed.createComponent(TeamOverviewComponent);
    fixture.detectChanges();

    fixture.componentInstance.memberSearchTerm.set('frontend');
    expect(fixture.componentInstance.filteredMembers().map((m) => m.id)).toEqual(['u-2']);
  });

  it('toggles selectedMemberId, resets status filter, and filters member courses', () => {
    const fixture = TestBed.createComponent(TeamOverviewComponent);
    fixture.detectChanges();

    fixture.componentInstance.selectMember('u-2');
    expect(fixture.componentInstance.filteredCourses()).toHaveLength(2);

    fixture.componentInstance.selectedStatus.set('completed');
    expect(fixture.componentInstance.filteredCourses().map((c) => c.id)).toEqual(['c-1']);

    fixture.componentInstance.selectMember('u-2');
    expect(fixture.componentInstance.selectedMemberId()).toBeNull();
    expect(fixture.componentInstance.selectedStatus()).toBe('all');
    expect(fixture.componentInstance.filteredCourses()).toEqual([]);
  });

  it('computes defaultAssigneeId from selected member or first non-manager member', () => {
    const fixture = TestBed.createComponent(TeamOverviewComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.defaultAssigneeId()).toBe('u-2');

    fixture.componentInstance.selectMember('u-1');
    expect(fixture.componentInstance.defaultAssigneeId()).toBe('u-1');
  });

  it('closes assign form on addCourse success and keeps it open with error toast on failure', () => {
    const fixture = TestBed.createComponent(TeamOverviewComponent);
    fixture.detectChanges();

    const payload = {
      userId: 'u-2',
      title: 'Assigned Course',
      category: 'Frontend',
      skillIds: [],
      chapters: [{ title: 'Intro' }],
      dueDate: '2099-12-31',
    };

    fixture.componentInstance.showAssignForm.set(true);
    courseServiceMock.addCourse.mockReturnValueOnce(
      throwError(() => new ApiError('Assign failed', 400)),
    );

    fixture.componentInstance.onAssignCourse(payload);
    expect(fixture.componentInstance.isAssigning()).toBe(false);
    expect(fixture.componentInstance.showAssignForm()).toBe(true);
    expect(notificationsMock.showError).toHaveBeenCalledWith('Assign failed');

    courseServiceMock.addCourse.mockReturnValueOnce(of(teamCourses[0]));
    fixture.componentInstance.onAssignCourse(payload);
    expect(fixture.componentInstance.isAssigning()).toBe(false);
    expect(fixture.componentInstance.showAssignForm()).toBe(false);
  });

  it('shows success or error toast when saving a course template', () => {
    const fixture = TestBed.createComponent(TeamOverviewComponent);
    fixture.detectChanges();

    const tplPayload = {
      title: 'Catalog Template',
      category: 'Frontend',
      skillIds: [],
      chapters: [{ title: 'Intro' }],
    };

    fixture.componentInstance.onSaveTemplate(tplPayload);
    expect(notificationsMock.showSuccess).toHaveBeenCalledWith('Course saved to catalog.');

    courseServiceMock.saveTemplate.mockReturnValueOnce(
      throwError(() => new ApiError('Template error', 500)),
    );
    fixture.componentInstance.onSaveTemplate(tplPayload);
    expect(notificationsMock.showError).toHaveBeenCalledWith('Template error');
  });
});
