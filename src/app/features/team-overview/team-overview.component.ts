import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { forkJoin } from 'rxjs';
import { getErrorMessage } from '../../core/models/api-error';
import { CourseStatus, CourseTemplate, CreateCourseRequest } from '../../core/models/course.model';
import { CourseService } from '../../core/services/course.service';
import { NotificationService } from '../../core/services/notification.service';
import { SkillsService } from '../../core/services/skills.service';
import { TeamService } from '../../core/services/team.service';
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';
import { CourseCardComponent } from '../../shared/components/course-card/course-card.component';
import { CourseFormComponent } from '../../shared/components/course-form/course-form.component';
import { SearchInputComponent } from '../../shared/components/search-input/search-input.component';

@Component({
  selector: 'app-team-overview',
  imports: [CourseCardComponent, CourseFormComponent, AvatarComponent, SearchInputComponent],
  templateUrl: './team-overview.component.html',
  styleUrl: './team-overview.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TeamOverviewComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  protected readonly teamService = inject(TeamService);
  protected readonly courseService = inject(CourseService);
  protected readonly skillsService = inject(SkillsService);
  private readonly notifications = inject(NotificationService);

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly showAssignForm = signal(false);
  readonly isAssigning = signal(false);

  readonly selectedMemberId = signal<string | null>(null);
  readonly selectedStatus = signal<'all' | CourseStatus>('all');
  readonly memberSearchTerm = signal('');

  readonly defaultAssigneeId = computed(() => {
    const selected = this.selectedMemberId();
    if (selected) {
      return selected;
    }
    const members = this.teamService.members();
    return (members.find((m) => m.role === 'member') ?? members[0])?.id ?? '';
  });

  readonly filteredMembers = computed(() => {
    const query = this.memberSearchTerm().trim().toLowerCase();
    const members = this.teamService.members();
    if (!query) {
      return members;
    }
    return members.filter(
      (m) => m.name.toLowerCase().includes(query) || m.title.toLowerCase().includes(query),
    );
  });

  readonly selectedMember = computed(() => {
    const id = this.selectedMemberId();
    if (!id) {
      return null;
    }
    return this.teamService.members().find((m) => m.id === id) ?? null;
  });

  readonly filteredCourses = computed(() => {
    const memberId = this.selectedMemberId();
    if (!memberId) {
      return [];
    }
    const status = this.selectedStatus();
    return this.courseService.teamCourses().filter((course) => {
      const matchesMember = course.userId === memberId;
      const matchesStatus = status === 'all' || course.status === status;
      return matchesMember && matchesStatus;
    });
  });

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const memberId = params.get('memberId');
      if (memberId) {
        this.selectedMemberId.set(memberId);
      }
    });
  }

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loading.set(true);
    this.error.set(null);

    forkJoin([
      this.teamService.loadMembers(),
      this.courseService.loadTeamCourses(),
      this.courseService.loadTemplates(),
      this.skillsService.loadSkills(),
    ]).subscribe({
      next: () => this.loading.set(false),
      error: (err: unknown) => {
        this.loading.set(false);
        this.error.set(getErrorMessage(err, 'Could not load team data.'));
      },
    });
  }

  completedCourseCount(userId: string): number {
    return this.courseService
      .teamCourses()
      .filter((c) => c.userId === userId && c.status === 'completed').length;
  }

  selectMember(memberId: string): void {
    const next = this.selectedMemberId() === memberId ? null : memberId;
    this.selectedMemberId.set(next);
    this.selectedStatus.set('all');
  }

  onStatusFilterChange(event: Event): void {
    const status = (event.target as HTMLSelectElement).value as 'all' | CourseStatus;
    this.selectedStatus.set(status);
  }

  onSaveTemplate(payload: Omit<CourseTemplate, 'id'>): void {
    this.courseService.saveTemplate(payload).subscribe({
      next: () => this.notifications.showSuccess('Course saved to catalog.'),
      error: (err: unknown) =>
        this.notifications.showError(getErrorMessage(err, 'Could not save course to catalog.')),
    });
  }

  onAssignCourse(payload: CreateCourseRequest): void {
    if (this.isAssigning()) {
      return;
    }
    this.isAssigning.set(true);
    this.courseService.addCourse(payload, 'team').subscribe({
      next: () => {
        this.isAssigning.set(false);
        this.showAssignForm.set(false);
      },
      error: (err: unknown) => {
        this.isAssigning.set(false);
        this.notifications.showError(getErrorMessage(err, 'Could not assign course.'));
      },
    });
  }
}
