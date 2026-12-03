import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { MemberSkill, RoleSkillPreset, SkillDefinition } from '../../core/models/skill.model';
import { User } from '../../core/models/user.model';
import { AuthService } from '../../core/services/auth.service';
import { CourseService } from '../../core/services/course.service';
import { SkillsService } from '../../core/services/skills.service';
import { TeamService } from '../../core/services/team.service';
import { SkillsMatrixComponent } from './skills-matrix.component';

describe('SkillsMatrixComponent', () => {
  const managerUser: User = {
    id: 'u-1',
    name: 'Alex',
    email: 'alex@company.dev',
    role: 'manager',
    title: 'Lead',
  };
  const memberUser: User = {
    id: 'u-2',
    name: 'Samira',
    email: 'samira@company.dev',
    role: 'member',
    title: 'Backend',
  };
  const members: User[] = [managerUser, memberUser];

  const definitions: SkillDefinition[] = [
    { id: 's-angular', name: 'Angular', categories: ['Frontend'] },
    { id: 's-java', name: 'Java', categories: ['Backend'] },
  ];

  const memberSkills: MemberSkill[] = [
    { userId: 'u-1', skillId: 's-angular', level: 9 },
    { userId: 'u-1', skillId: 's-java', level: 5 },
    { userId: 'u-2', skillId: 's-angular', level: 2 },
    { userId: 'u-2', skillId: 's-java', level: 10 },
  ];

  const presets: RoleSkillPreset[] = [
    {
      id: 'rp-be',
      name: 'Backend Engineer',
      requirements: [{ skillId: 's-java', targetLevel: 8 }],
    },
  ];

  const currentUserSignal = signal<User>(managerUser);
  const mockAuthService = {
    currentUser: currentUserSignal.asReadonly(),
    isManager: () => currentUserSignal().role === 'manager',
  };

  const mockTeamService = {
    members: signal(members),
    loadMembers: () => of(members),
  };

  const mockSkillsService = {
    definitions: signal(definitions),
    memberSkills: signal(memberSkills),
    presets: signal(presets),
    customHeatmapPresets: signal([]),
    loadSkills: () => of({ definitions, memberSkills, presets }),
    loadHeatmapPresets: () => of([]),
    getLevel: (userId: string, skillId: string) =>
      memberSkills.find((s) => s.userId === userId && s.skillId === skillId)?.level ?? 0,
  };

  const mockCourseService = {
    myCourses: signal([]),
    teamCourses: signal([]),
    loadMyCourses: () => of([]),
    loadTeamCourses: () => of([]),
  };

  beforeEach(async () => {
    currentUserSignal.set(managerUser);
    await TestBed.configureTestingModule({
      imports: [SkillsMatrixComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: mockAuthService },
        { provide: TeamService, useValue: mockTeamService },
        { provide: SkillsService, useValue: mockSkillsService },
        { provide: CourseService, useValue: mockCourseService },
      ],
    }).compileComponents();
  });

  it('filters skills when clicking a category tag', () => {
    const fixture = TestBed.createComponent(SkillsMatrixComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.visibleSkills().length).toBe(2);

    component.toggleCategoryTag('Backend');
    expect(component.visibleSkills().map((s) => s.id)).toEqual(['s-java']);

    component.toggleCategoryTag('Backend');
    expect(component.visibleSkills().length).toBe(2);
  });

  it('sorts members by skill column descending then ascending', () => {
    const fixture = TestBed.createComponent(SkillsMatrixComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.toggleSkillSort('s-java');
    expect(component.rankedMembers().map((r) => r.member.id)).toEqual(['u-2', 'u-1']);

    component.toggleSkillSort('s-java');
    expect(component.rankedMembers().map((r) => r.member.id)).toEqual(['u-1', 'u-2']);
  });

  it('shows only the logged-in member row when user is not a manager', () => {
    currentUserSignal.set(memberUser);
    const fixture = TestBed.createComponent(SkillsMatrixComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.rankedMembers().map((r) => r.member.id)).toEqual(['u-2']);
  });
});
